import { config as loadEnv } from "dotenv";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { Server } from "socket.io";
import { AREAS, NEED_KINDS, areaById, type ClientToServer, type LocateResult, type NeedKind, type ServerToClient, type SwarmRequest } from "@swarm/shared";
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
  const expect = ["area", "medicine", "need"].includes(req.body?.expect) ? req.body.expect : undefined;
  res.json(understandRules(text, Number.isFinite(confidence) ? confidence : 0.9, expect));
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
    const native = String(body.native ?? "").slice(0, 120).trim();
    if (text) {
      // Latin form first; then the original Hindi/Kannada script (OpenStreetMap has many Kannada names).
      out.origin = (await geocode(`${text}, Bengaluru`)) ?? (await geocode(text)) ?? (native ? await geocode(native) : null) ?? undefined;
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

/** Accept only well-formed search requests; anything else is ignored (never crashes the server). */
function cleanRequest(r: unknown): SwarmRequest | null {
  if (!r || typeof r !== "object") return null;
  const q = r as Record<string, unknown>;
  const o = q.origin as Record<string, unknown> | undefined;
  const lat = num(o?.lat);
  const lng = num(o?.lng);
  if (!NEED_KINDS.includes(q.need as NeedKind) || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const str = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
  const age = num(q.patientAge);
  return {
    need: q.need as NeedKind,
    needDetail: str(q.needDetail, 60),
    origin: { lat, lng, label: str(o?.label, 80) ?? "your location" },
    condition: str(q.condition, 60),
    patientAge: Number.isFinite(age) && age >= 0 && age < 130 ? Math.floor(age) : undefined,
    lang: q.lang === "hi" || q.lang === "kn" ? q.lang : "en",
    wide: q.wide === true,
    seed: Number.isFinite(num(q.seed)) ? Math.floor(num(q.seed)) : undefined,
    deskCode: str(q.deskCode, 8)?.toUpperCase(),
    demo: q.demo === true,
  };
}

/** Wrap a socket handler so an unexpected error is logged instead of crashing the process. */
const safe =
  <A extends unknown[]>(fn: (...args: A) => unknown) =>
  (...args: A) => {
    Promise.resolve()
      .then(() => fn(...args))
      .catch((e) => console.error("socket handler failed:", e));
  };

io.on("connection", (socket) => {
  let activeSwarm: Swarm | undefined;
  const recentStarts: number[] = [];

  socket.on("caller:hello", safe(({ deskCode }: { deskCode: string }) => desks.hello(socket, String(deskCode ?? "").toUpperCase())));

  socket.on(
    "swarm:start",
    safe(async (raw: unknown) => {
      const req = cleanRequest(raw);
      if (!req) return;
      // One active search per user, and at most 6 new searches a minute (protects the free map services).
      const now = Date.now();
      while (recentStarts.length && now - recentStarts[0] > 60_000) recentStarts.shift();
      if (recentStarts.length >= 6) return socket.emit("swarm:failed", { reason: "too-many" });
      recentStarts.push(now);
      activeSwarm?.stop();

      const testMode = req.seed !== undefined;
      const { calls: planned, source } = await planCalls(req.need, req.origin, req.wide);
      if (!planned.length) return socket.emit("swarm:failed", { reason: "no-places" });
      const swarm = new Swarm(
        req,
        planned,
        rulesClassifier,
        // The guided demo runs a little faster so it fits in about a minute.
        { speed: req.demo ? 0.65 : 1, retryWaitMs: req.demo ? 4_000 : testMode ? 8_000 : 30_000 },
        {
          onUpdate: (call) => socket.emit("call:update", { swarmId: swarm.id, call }),
          onFirstBed: (placeId) => socket.emit("swarm:firstBed", { swarmId: swarm.id, placeId }),
          onDone: (summary) => socket.emit("swarm:done", summary),
        },
        (place, request, _rng, swarmId) => desks.receptionistFor(place, request, swarmId),
      );
      activeSwarm = swarm;
      swarms.set(swarm.id, swarm);
      socket.emit("swarm:started", { swarmId: swarm.id, request: req, calls: swarm.calls, source });
      await swarm.run();
      // keep it around for "reserve it" / "call again", then forget it
      setTimeout(() => swarms.delete(swarm.id), 30 * 60_000);
    }),
  );

  socket.on("swarm:stop", safe(({ swarmId }: { swarmId: string }) => swarms.get(swarmId)?.stop()));

  socket.on(
    "hold:request",
    safe(async ({ swarmId, placeId }: { swarmId: string; placeId: string }) => {
      const session = swarms.get(swarmId)?.session(placeId);
      if (!session) {
        // e.g. the server restarted: say we couldn't confirm instead of leaving the app waiting
        socket.emit("hold:result", { swarmId, placeId, kept: null, transcript: [] });
        return;
      }
      const res = await session.holdBed();
      socket.emit("hold:result", { swarmId, placeId, kept: res.kept, transcript: res.transcript });
    }),
  );

  socket.on(
    "recheck:request",
    safe(async ({ swarmId, placeId }: { swarmId: string; placeId: string }) => {
      const session = swarms.get(swarmId)?.session(placeId);
      socket.emit("recheck:result", { swarmId, placeId, call: session ? await session.recheck() : null });
    }),
  );

  socket.on("desk:join", safe(({ code }: { code: string }) => desks.join(socket.id, String(code ?? "").toUpperCase())));
  socket.on("desk:leave", safe(() => desks.leave(socket.id)));
  socket.on(
    "desk:reply",
    safe(({ swarmId, placeId, text, confidence }: { swarmId: string; placeId: string; text: string; confidence?: number }) =>
      desks.reply(String(swarmId), String(placeId), String(text ?? "").slice(0, 400), Number(confidence ?? 0.85)),
    ),
  );
  socket.on("disconnect", () => {
    activeSwarm?.stop();
    desks.leave(socket.id);
  });
});

// Last line of defence: log, never exit, so one bad request can't take the app down for everyone.
process.on("unhandledRejection", (e) => console.error("unhandled rejection:", e));
process.on("uncaughtException", (e) => console.error("uncaught exception:", e));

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
