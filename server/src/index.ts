import { config as loadEnv } from "dotenv";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express, { type Request } from "express";
import { Server } from "socket.io";
import { AREAS, areaById, haversineKm, type ClientToServer, type Lang, type Origin, type ServerConfig, type ServerToClient, type SwarmRequest, NEEDS } from "@swarm/shared";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
loadEnv({ path: resolve(root, ".env") });

// Imported after the .env is loaded, so the keys are visible to them.
const { Swarm } = await import("./calls/swarm");
const { DeskRegistry } = await import("./desk");
const { roadRoute } = await import("./geo/osm");
const { planCalls } = await import("./geo/places");
const { understand } = await import("./nlu/understand");
const { geminiEnabled, geminiModel } = await import("./llm/gemini");
const { sarvamEnabled, synthesize, transcribe } = await import("./speech/sarvam");

const PORT = Number(process.env.PORT ?? 3001);
const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "100kb" }));

const http = createServer(app);
const io = new Server<ClientToServer, ServerToClient>(http, { cors: { origin: true }, maxHttpBufferSize: 1e5 });
const desks = new DeskRegistry(io);
const swarms = new Map<string, InstanceType<typeof Swarm>>();

// ---- Per-visitor limits: the live link must not burn through the Gemini / Sarvam quota. ----
const hits = new Map<string, number[]>();
function allow(who: string, bucket: string, max: number, perMs = 10 * 60_000) {
  const k = `${bucket}:${who}`;
  const now = Date.now();
  const list = (hits.get(k) ?? []).filter((t) => now - t < perMs);
  if (list.length >= max) return false;
  list.push(now);
  hits.set(k, list);
  if (hits.size > 5000) hits.clear();
  return true;
}
const ipOf = (req: Request) => req.ip ?? "unknown";

const num = (v: unknown) => (typeof v === "number" || typeof v === "string" ? Number(v) : NaN);
const isLang = (l: unknown): l is Lang => l === "en" || l === "hi" || l === "kn";

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.get("/api/config", async (_req, res) => {
  const cfg: ServerConfig = { sarvam: sarvamEnabled(), gemini: geminiEnabled(), model: await geminiModel() };
  res.json(cfg);
});

/** Understand one utterance: bed type, area, corrections, commands, emergencies. */
app.post("/api/understand", async (req, res) => {
  const text = String(req.body?.text ?? "").slice(0, 500);
  const confidence = Math.min(1, Math.max(0, Number(req.body?.confidence ?? 0.9)));
  const ctx = String(req.body?.ctx ?? "request");
  const llmAllowed = allow(ipOf(req), "understand", 60);
  res.json(llmAllowed ? await understand(text, confidence, ctx) : await understand(text, confidence, "swarm"));
});

/** Where to search: one of the eight areas, or the phone's GPS position. */
app.post("/api/locate", (req, res) => {
  const body = req.body ?? {};
  const lat = num(body.lat);
  const lng = num(body.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    const nearest = AREAS.map((a) => ({ a, d: haversineKm(lat, lng, a.lat, a.lng) })).sort((x, y) => x.d - y.d)[0];
    const origin: Origin = { lat, lng, label: nearest.d < 3 ? `your location, ${nearest.a.name}` : "your location", areaId: nearest.d < 3 ? nearest.a.id : undefined };
    return res.json({ origin });
  }
  const area = body.areaId ? areaById(String(body.areaId)) : undefined;
  if (area) return res.json({ origin: { lat: area.lat, lng: area.lng, label: area.name, areaId: area.id } satisfies Origin });
  res.json({ origin: null });
});

/** Speech-to-text (Sarvam). The browser sends the recorded utterance (noise suppression and echo cancellation on). */
app.post("/api/stt", express.raw({ type: ["audio/*", "application/octet-stream"], limit: "3mb" }), async (req, res) => {
  if (!sarvamEnabled()) return res.status(503).json({ error: "no-sarvam" });
  if (!allow(ipOf(req), "stt", 80)) return res.status(429).json({ error: "slow-down" });
  const audio = req.body as Buffer;
  if (!Buffer.isBuffer(audio) || audio.length < 800) return res.json({ text: "", lang: "en", confidence: null });
  res.json((await transcribe(audio, String(req.headers["content-type"] ?? "audio/webm"))) ?? { error: "stt-failed" });
});

/** Text-to-speech (Sarvam): Indian English, Hindi and Kannada voices. */
app.post("/api/tts", async (req, res) => {
  if (!sarvamEnabled()) return res.status(503).end();
  if (!allow(ipOf(req), "tts", 300)) return res.status(429).end();
  const text = String(req.body?.text ?? "").slice(0, 1500);
  const lang = isLang(req.body?.lang) ? req.body.lang : "en";
  const role = ["app", "agent", "desk"].includes(req.body?.role) ? req.body.role : "app";
  const pace = Number(req.body?.pace ?? 1) || 1;
  const wav = await synthesize(text, lang, role, pace);
  if (!wav) return res.status(502).end();
  res.setHeader("content-type", "audio/wav");
  res.setHeader("cache-control", "private, max-age=3600");
  res.send(wav);
});

/** Road route shape for the directions map. */
app.get("/api/route", async (req, res) => {
  const [fLat, fLng, tLat, tLng] = ["fromLat", "fromLng", "toLat", "toLng"].map((k) => num(req.query[k]));
  if (![fLat, fLng, tLat, tLng].every(Number.isFinite)) return res.status(400).json({ error: "bad coordinates" });
  res.json({ points: await roadRoute({ lat: fLat, lng: fLng }, { lat: tLat, lng: tLng }) });
});

io.on("connection", (socket) => {
  socket.emit("desks:online", { count: desks.count() });
  const who = socket.handshake.address ?? socket.id;

  socket.on("swarm:start", async (req: SwarmRequest) => {
    if (!req?.need || !NEEDS.includes(req.need) || !req?.origin || !Number.isFinite(req.origin.lat) || !Number.isFinite(req.origin.lng)) return;
    if (!allow(who, "swarm", 15)) return socket.emit("swarm:failed", { reason: "busy" });
    const request: SwarmRequest = {
      need: req.need,
      origin: { lat: req.origin.lat, lng: req.origin.lng, label: String(req.origin.label ?? "").slice(0, 60), areaId: req.origin.areaId },
      condition: req.condition ? String(req.condition).slice(0, 40) : undefined,
      patientAge: Number.isFinite(req.patientAge) ? req.patientAge : undefined,
      lang: isLang(req.lang) ? req.lang : "en",
      wide: Boolean(req.wide),
      seed: Number.isFinite(req.seed) ? req.seed : undefined,
    };
    const planned = planCalls(request.origin, request.wide);
    if (!planned.length) return socket.emit("swarm:failed", { reason: "no-places" });
    const swarm = new Swarm(
      request,
      planned,
      { speed: 1, retryWaitMs: 30_000 },
      {
        onUpdate: (call) => socket.emit("call:update", { swarmId: swarm.id, call }),
        onFirstBed: (placeId) => socket.emit("swarm:firstBed", { swarmId: swarm.id, placeId }),
        onDone: (summary) => socket.emit("swarm:done", summary),
      },
      (place, r, swarmId) => desks.receptionistFor(place, r, swarmId),
    );
    swarms.set(swarm.id, swarm);
    socket.emit("swarm:started", { swarmId: swarm.id, request, calls: swarm.calls, engine: swarm.engine });
    await swarm.run();
    // keep it around for the "keep the bed" call, then forget it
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
    socket.emit("hold:result", { swarmId, placeId, kept: res.kept, note: res.note, transcript: res.transcript });
  });

  socket.on("desk:join", () => desks.join(socket.id));
  socket.on("desk:leave", () => desks.leave(socket.id));
  socket.on("desk:reply", ({ swarmId, placeId, text, confidence }) =>
    desks.reply(socket.id, String(swarmId), String(placeId), String(text ?? "").slice(0, 400), Number.isFinite(confidence) ? confidence : undefined),
  );
  socket.on("disconnect", () => desks.leave(socket.id));
});

// In production, serve the built client from the same origin.
const clientDist = resolve(root, "client/dist");
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => res.sendFile(resolve(clientDist, "index.html")));
}

http.listen(PORT, async () => {
  console.log(`Swarm Caller server on http://localhost:${PORT}`);
  console.log(`Gemini: ${geminiEnabled() ? `on (${await geminiModel()})` : "off (offline phrase generator + rules)"} · Sarvam speech: ${sarvamEnabled() ? "on" : "off (browser speech)"}`);
});
