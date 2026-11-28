import { config as loadEnv } from "dotenv";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { Server } from "socket.io";
import { AREAS, areaById, type ClientToServer, type LocateResult, type ServerToClient, type SwarmRequest } from "@swarm/shared";
import { Swarm } from "./calls/swarm";
import { rulesClassifier } from "./classify";
import { DeskRegistry } from "./desk";
import { BLR_VIEWBOX, geocode, reverseGeocode, roadRoute } from "./geo/osm";
import { planCalls } from "./geo/places";
import { understandRules } from "./nlu/extract";
import { guessAreas } from "./nlu/fuzzy";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
loadEnv({ path: resolve(root, ".env") });

const PORT = Number(process.env.PORT ?? 3001);
const app = express();
app.use(express.json({ limit: "100kb" }));

const http = createServer(app);
const io = new Server<ClientToServer, ServerToClient>(http, { cors: { origin: true } });
const desks = new DeskRegistry(io);
const swarms = new Map<string, Swarm>();

const num = (v: unknown) => (typeof v === "number" || typeof v === "string" ? Number(v) : NaN);
const inBangalore = (lat: number, lng: number) => {
  const [l, t, r, b] = BLR_VIEWBOX;
  return lng >= l && lng <= r && lat <= t && lat >= b;
};

app.get("/api/health", (_req, res) => res.json({ ok: true }));

/** Understand one user utterance: need, place, corrections, commands, emergencies. */
app.post("/api/understand", (req, res) => {
  const text = String(req.body?.text ?? "").slice(0, 500);
  const confidence = Number(req.body?.confidence ?? 0.9);
  res.json(understandRules(text, confidence));
});

/**
 * Where to search: a known area id, any place name in Bangalore (looked up on OpenStreetMap),
 * or the phone's GPS position.
 */
app.post("/api/locate", async (req, res) => {
  const body = req.body ?? {};
  const out: LocateResult = { suggestions: [] };
  try {
    const lat = num(body.lat);
    const lng = num(body.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      out.origin = { lat, lng, label: inBangalore(lat, lng) ? await reverseGeocode(lat, lng) : "your location" };
      return res.json(out);
    }
    const area = body.areaId ? areaById(String(body.areaId)) : undefined;
    if (area) {
      out.origin = { lat: area.lat, lng: area.lng, label: area.name };
      return res.json(out);
    }
    const text = String(body.text ?? "").slice(0, 120).trim();
    if (text) {
      out.origin = (await geocode(`${text}, Bengaluru`)) ?? (await geocode(text)) ?? undefined;
      if (!out.origin) out.suggestions = guessAreas(text, 3).map((a) => ({ id: a.id, name: a.name }));
    }
  } catch (e) {
    console.warn("locate failed:", (e as Error).message);
    const text = String(body.text ?? "");
    out.suggestions = (text ? guessAreas(text, 3) : AREAS.slice(0, 3)).map((a) => ({ id: a.id, name: a.name }));
  }
  res.json(out);
});

/** Road route shape for the map. */
app.get("/api/route", async (req, res) => {
  const [fLat, fLng, tLat, tLng] = ["fromLat", "fromLng", "toLat", "toLng"].map((k) => num(req.query[k]));
  if (![fLat, fLng, tLat, tLng].every(Number.isFinite)) return res.status(400).json({ error: "bad coordinates" });
  res.json({ points: await roadRoute({ lat: fLat, lng: fLng }, { lat: tLat, lng: tLng }) });
});

io.on("connection", (socket) => {
  socket.emit("desks:online", { count: desks.count() });

  socket.on("swarm:start", async (req: SwarmRequest) => {
    if (!req?.need || !req?.origin || !Number.isFinite(req.origin.lat) || !Number.isFinite(req.origin.lng)) return;
    const testMode = req.seed !== undefined;
    const { calls: planned, source } = await planCalls(req.need, req.origin, req.wide);
    if (!planned.length) return socket.emit("swarm:failed", { reason: "no-places" });
    const swarm = new Swarm(
      req,
      planned,
      rulesClassifier,
      { speed: 1, retryWaitMs: testMode ? 8_000 : 30_000 },
      {
        onUpdate: (call) => socket.emit("call:update", { swarmId: swarm.id, call }),
        onFirstBed: (placeId) => socket.emit("swarm:firstBed", { swarmId: swarm.id, placeId }),
        onDone: (summary) => socket.emit("swarm:done", summary),
      },
      (place, request, _rng, swarmId) => desks.receptionistFor(place, request, swarmId),
    );
    swarms.set(swarm.id, swarm);
    socket.emit("swarm:started", { swarmId: swarm.id, request: req, calls: swarm.calls, source });
    await swarm.run();
    // keep it around for the "hold it" call, then forget it
    setTimeout(() => swarms.delete(swarm.id), 30 * 60_000);
  });

  socket.on("swarm:stop", ({ swarmId }) => swarms.get(swarmId)?.stop());

  socket.on("hold:request", async ({ swarmId, placeId }) => {
    const session = swarms.get(swarmId)?.session(placeId);
    if (!session) {
      // e.g. the server restarted: say we couldn't confirm instead of leaving the app waiting
      socket.emit("hold:result", { swarmId, placeId, kept: null, transcript: [] });
      return;
    }
    const res = await session.holdBed();
    socket.emit("hold:result", { swarmId, placeId, kept: res.kept, transcript: res.transcript });
  });

  socket.on("desk:join", () => desks.join(socket.id));
  socket.on("desk:leave", () => desks.leave(socket.id));
  socket.on("desk:reply", ({ swarmId, placeId, text, confidence }) => desks.reply(swarmId, placeId, String(text ?? "").slice(0, 400), confidence));
  socket.on("disconnect", () => desks.leave(socket.id));
});

// In production, serve the built client from the same origin.
const clientDist = resolve(root, "client/dist");
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => res.sendFile(resolve(clientDist, "index.html")));
}

http.listen(PORT, () => {
  console.log(`Swarm Caller server on http://localhost:${PORT}`);
  console.log("Keyless mode: rules + call simulator (no API keys needed)");
});
