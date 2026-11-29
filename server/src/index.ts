import { config as loadEnv } from "dotenv";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { Server } from "socket.io";
import { AREAS, NEED_KINDS, areaById, type ClientToServer, type LocateResult, type NeedKind, type ServerToClient, type SwarmRequest } from "@swarm/shared";
import { Swarm } from "./calls/swarm";
import { makeClassifier } from "./classify";
import { geminiEnabled, geminiModel, lastError as geminiLastError } from "./llm/gemini";
import { understand } from "./nlu/understand";
import { sarvamEnabled, sarvamLastError, synthesize, transcribe } from "./speech/sarvam";
import { DeskRegistry } from "./desk";
import { BLR_VIEWBOX, geocode, reverseGeocode, roadRoute } from "./geo/osm";
import { planCalls } from "./geo/places";
import { understandRules } from "./nlu/extract";
import { classifyRules } from "./classify/classifier";
import { remember } from "./memory";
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
app.post("/api/understand", async (req, res) => {
  const text = String(req.body?.text ?? "").slice(0, 500);
  const confidence = Number(req.body?.confidence ?? 0.9);
  const expect = ["area", "medicine", "need"].includes(req.body?.expect) ? req.body.expect : undefined;
  const conf = Number.isFinite(confidence) ? confidence : 0.9;
  try {
    res.json(await understand(text, conf, expect));
  } catch {
    res.json(understandRules(text, conf, expect));
  }
});

/** Which optional AI layers are on (keys live only in the server's environment). */
app.get("/api/config", async (_req, res) => {
  const err = (e: { message: string; at: number }) => (e.at ? { error: e.message.slice(0, 300), minutesAgo: Math.round((Date.now() - e.at) / 60000) } : undefined);
  res.json({ gemini: geminiEnabled(), sarvam: sarvamEnabled(), model: await geminiModel(), lastErrors: { gemini: err(geminiLastError), sarvam: err(sarvamLastError) }, events: clientEvents.slice(-25).map((x) => `${Math.round((Date.now() - x.at) / 1000)}s ago: ${x.e}`), lastSpeech: lastStt ? { ...lastStt, minutesAgo: Math.round((Date.now() - lastStt.at) / 60000) } : undefined });
});

/** Speech-to-text (Sarvam, optional): Indian accents and mixed English / Hindi / Kannada. */
/** Recent voice-flow events from phones (step names and counts only; never what the user said). */
const clientEvents: { at: number; e: string }[] = [];
app.post("/api/diag", express.text({ type: () => true, limit: "4kb" }), (req, res) => {
  const e = String(req.body ?? "").slice(0, 300);
  if (e) clientEvents.push({ at: Date.now(), e });
  while (clientEvents.length > 40) clientEvents.shift();
  res.status(204).end();
});
let lastStt: { at: number; bytes: number; ok: boolean; words: number; diag: unknown } | null = null;
app.post("/api/stt", express.raw({ type: () => true, limit: "4mb" }), async (req, res) => {
  if (!sarvamEnabled()) return res.status(503).json({ error: "no-sarvam" });
  const body = req.body as Buffer;
  if (!Buffer.isBuffer(body) || body.length < 500) return res.status(400).json({ error: "no-audio" });
  const hint = String(req.headers["x-lang"] ?? "");
  const r = await transcribe(body, String(req.headers["content-type"] ?? "audio/webm"), hint === "en" || hint === "hi" || hint === "kn" ? hint : undefined);
  // Diagnostics for phones (mic readings and sizes only; never the audio or the words).
  let diag: unknown;
  try {
    diag = JSON.parse(String(req.headers["x-diag"] ?? "null"));
  } catch {
    diag = null;
  }
  lastStt = { at: Date.now(), bytes: body.length, ok: Boolean(r), words: r?.text ? r.text.split(/\s+/).length : 0, diag };
  if (!r) return res.status(502).json({ error: "stt-failed" });
  res.json(r);
});

/** Text-to-speech (Sarvam, optional): Indian English, Hindi and Kannada voices. */
app.post("/api/tts", async (req, res) => {
  if (!sarvamEnabled()) return res.status(503).end();
  const text = String(req.body?.text ?? "").slice(0, 600);
  const lang = ["en", "hi", "kn"].includes(req.body?.lang) ? req.body.lang : "en";
  const role = ["app", "agent", "desk"].includes(req.body?.role) ? req.body.role : "app";
  const pace = Number(req.body?.pace ?? 1);
  const wav = await synthesize(text, lang, role, Number.isFinite(pace) ? pace : 1);
  if (!wav) return res.status(502).end();
  res.setHeader("content-type", "audio/wav");
  res.setHeader("cache-control", "private, max-age=3600");
  res.end(wav);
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
      // Long spoken phrases ("the big lake in Ulsoor", "near Manipal hospital Old Airport Road"): try shorter pieces.
      for (const part of placePieces(text)) {
        if (out.origin) break;
        out.origin = (await geocode(`${part}, Bengaluru`)) ?? undefined;
      }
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
  const r = await roadRoute({ lat: fLat, lng: fLng }, { lat: tLat, lng: tLng });
  res.json({ points: r?.points ?? null, steps: r?.steps ?? [] });
});

/** Shorter pieces of a long place phrase, most specific first (at most 3, to stay polite to Nominatim). */
function placePieces(text: string): string[] {
  const t = text.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  const filler = /\b(the|a|an|big|small|old|new|main|near|close|to|by|next|opposite|behind|beside|around|we|are|is|at|in|on|of)\b/g;
  const words = (s: string) => s.replace(filler, " ").replace(/\s+/g, " ").trim();
  const out: string[] = [];
  const after = t.split(/\b(?:in|near|at|opposite|behind|beside)\b/).pop()?.trim();
  if (after && after !== t) out.push(words(after));
  const w = words(t).split(" ").filter(Boolean);
  if (w.length > 2) out.push(w.slice(-2).join(" "), w.slice(0, 2).join(" "));
  return [...new Set(out)].filter((p) => p.length >= 3 && p !== t).slice(0, 3);
}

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
    govtOnly: q.govtOnly === true,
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
      const { calls: planned, source } = await planCalls(req.need, req.origin, req.wide, false, req.govtOnly);
      if (!planned.length) return socket.emit("swarm:failed", { reason: "no-places" });
      // Everything about a search goes to its own room: the caller plus any family members watching live.
      const to = () => io.to(`watch:${swarm.id}`);
      const classifier = makeClassifier();
      const swarm = new Swarm(
        req,
        planned,
        classifier,
        // The guided demo runs a little faster so it fits in about a minute.
        { speed: req.demo ? 0.65 : 1, retryWaitMs: req.demo ? 4_000 : testMode ? 8_000 : 30_000 },
        {
          onUpdate: (call) => {
            to().emit("call:update", { swarmId: swarm.id, call });
            // Remember real answers (not ones that came from memory) for the next family.
            if ((call.status === "AVAILABLE" || call.status === "MAYBE" || call.status === "FULL") && !call.recent?.skipped && !call.note?.startsWith("Call failed")) {
              remember(call.placeId, req.need, { status: call.status, note: call.note, contact: call.contact, source: call.human ? "desk" : "call" });
            }
          },
          onFirstBed: (placeId) => to().emit("swarm:firstBed", { swarmId: swarm.id, placeId }),
          onDone: (summary) => to().emit("swarm:done", summary),
        },
        (place, request, _rng, swarmId) => desks.receptionistFor(place, request, swarmId),
        true,
      );
      swarm.source = source;
      if (geminiEnabled()) {
        swarm.engine = { receptionist: "generator", classifier: "gemini+rules", model: await geminiModel() };
        swarm.scriptWithGemini(12_000, (scripts) => classifier.prime(scripts, req.need, req.needDetail));
      }
      activeSwarm = swarm;
      swarms.set(swarm.id, swarm);
      void socket.join(`watch:${swarm.id}`);
      socket.emit("swarm:started", { swarmId: swarm.id, request: req, calls: swarm.calls, source, engine: swarm.engine });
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
      const need = swarms.get(swarmId)!.request.need;
      // Reserved for this family (or already gone): either way, not free for the next family.
      if (res.kept !== null) remember(placeId, need, { status: "FULL", note: res.kept ? "Reserved for another family" : undefined, source: "call" });
      io.to(`watch:${swarmId}`).emit("hold:result", { swarmId, placeId, kept: res.kept, transcript: res.transcript });
    }),
  );

  socket.on(
    "recheck:request",
    safe(async ({ swarmId, placeId }: { swarmId: string; placeId: string }) => {
      const session = swarms.get(swarmId)?.session(placeId);
      const call = session ? await session.recheck() : null;
      if (call && (call.status === "AVAILABLE" || call.status === "MAYBE" || call.status === "FULL")) {
        remember(placeId, swarms.get(swarmId)!.request.need, { status: call.status, note: call.note, contact: call.contact, source: "call" });
      }
      if (call) io.to(`watch:${swarmId}`).emit("recheck:result", { swarmId, placeId, call });
      else socket.emit("recheck:result", { swarmId, placeId, call: null });
    }),
  );

  // Family live-share: a read-only viewer joins a search by its (unguessable) id.
  socket.on(
    "watch:join",
    safe(({ swarmId }: { swarmId: string }) => {
      const swarm = typeof swarmId === "string" ? swarms.get(swarmId) : undefined;
      if (!swarm) return socket.emit("watch:snapshot", null);
      void socket.join(`watch:${swarm.id}`);
      socket.emit("watch:snapshot", { swarmId: swarm.id, request: swarm.request, calls: swarm.calls, source: swarm.source, engine: swarm.engine, summary: swarm.summary, startedAt: swarm.startedAt });
    }),
  );

  socket.on("desk:join", safe(({ code }: { code: string }) => desks.join(socket.id, String(code ?? "").toUpperCase())));
  // A desk posts an update by voice for the place it answered for: "two ICU beds free", "oxygen is finished".
  socket.on(
    "desk:update",
    safe(({ placeId, need, text }: { placeId: string; need: string; text: string }) => {
      const u = understandRules(String(text ?? "").slice(0, 300));
      const kind = u.need ?? (NEED_KINDS.includes(need as NeedKind) ? (need as NeedKind) : undefined);
      if (typeof placeId !== "string" || !placeId || !kind) return socket.emit("desk:updated", { placeId: String(placeId), status: null });
      const c = classifyRules(String(text), 0.9, { expect: "MAIN", need: kind });
      const status = c.intent === "AVAILABLE" ? "AVAILABLE" : c.intent === "FULL" ? "FULL" : c.intent === "MAYBE" || c.intent === "DIFFERENT_BED" ? "MAYBE" : null;
      if (status) remember(placeId, kind, { status, note: c.note, contact: c.contact, source: "desk" });
      socket.emit("desk:updated", { placeId, status });
    }),
  );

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
  // Android app (Trusted Web Activity) verification: lets the APK open full-screen without a URL bar.
  app.get("/.well-known/assetlinks.json", (_req, res) => res.type("application/json").sendFile(resolve(clientDist, ".well-known/assetlinks.json")));
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => res.sendFile(resolve(clientDist, "index.html")));
}

http.listen(PORT, () => {
  console.log(`Swarm Caller server on http://localhost:${PORT}`);
  console.log(geminiEnabled() ? "Gemini: on (desk lines, reply reading with rules veto, understanding)" : "Gemini: off (rules + phrase-bank simulator, no keys needed)");
  console.log(sarvamEnabled() ? "Sarvam speech: on" : "Sarvam speech: off (browser speech)");
});
