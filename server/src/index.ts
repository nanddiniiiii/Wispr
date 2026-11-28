import { config as loadEnv } from "dotenv";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { Server } from "socket.io";
import { hospitalById, type ClientToServer, type ServerToClient, type SwarmRequest } from "@swarm/shared";
import { Swarm } from "./calls/swarm";
import { rulesClassifier } from "./classify";
import { DeskRegistry } from "./desk";
import { understandRules } from "./nlu/extract";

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

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.get("/api/config", (_req, res) =>
  res.json({
    llm: Boolean(process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY),
    sarvam: Boolean(process.env.SARVAM_API_KEY),
    desks: desks.online(),
  }),
);

/** Understand one user utterance: bed type, area, corrections, commands, emergencies. */
app.post("/api/understand", (req, res) => {
  const text = String(req.body?.text ?? "").slice(0, 500);
  const confidence = Number(req.body?.confidence ?? 0.9);
  res.json(understandRules(text, confidence));
});

io.on("connection", (socket) => {
  socket.emit("desks:online", { hospitalIds: desks.online() });

  socket.on("swarm:start", async (req: SwarmRequest) => {
    if (!req?.areaId || !req?.bedType) return;
    const testMode = req.seed !== undefined;
    const swarm = new Swarm(
      req,
      rulesClassifier,
      { speed: 1, retryWaitMs: testMode ? 8_000 : 30_000 },
      {
        onUpdate: (call) => socket.emit("call:update", { swarmId: swarm.id, call }),
        onFirstBed: (hospitalId) => socket.emit("swarm:firstBed", { swarmId: swarm.id, hospitalId }),
        onDone: (summary) => socket.emit("swarm:done", summary),
      },
      (hospital, _request, _rng, swarmId) => desks.receptionistFor(hospital, swarmId),
    );
    swarms.set(swarm.id, swarm);
    socket.emit("swarm:started", { swarmId: swarm.id, request: req, calls: swarm.calls });
    await swarm.run();
    // keep it around for the hold-the-bed call, then forget it
    setTimeout(() => swarms.delete(swarm.id), 30 * 60_000);
  });

  socket.on("swarm:stop", ({ swarmId }) => swarms.get(swarmId)?.stop());

  socket.on("hold:request", async ({ swarmId, hospitalId }) => {
    const session = swarms.get(swarmId)?.session(hospitalId);
    if (!session || !hospitalById(hospitalId)) {
      // e.g. the server restarted: say we couldn't confirm instead of leaving the app waiting
      socket.emit("hold:result", { swarmId, hospitalId, kept: null, transcript: [] });
      return;
    }
    const res = await session.holdBed();
    socket.emit("hold:result", { swarmId, hospitalId, kept: res.kept, transcript: res.transcript });
  });

  socket.on("desk:join", ({ hospitalId }) => hospitalById(hospitalId) && desks.join(hospitalId, socket.id));
  socket.on("desk:leave", ({ hospitalId }) => desks.leave(socket.id, hospitalId));
  socket.on("desk:reply", ({ swarmId, hospitalId, text, confidence }) => desks.reply(swarmId, hospitalId, String(text ?? "").slice(0, 400), confidence));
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
  console.log(`Mode: ${process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY ? "LLM available" : "keyless (rules + simulator)"}`);
});
