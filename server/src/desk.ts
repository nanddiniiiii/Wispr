import type { Server } from "socket.io";
import { needText, type ClientToServer, type Place, type ServerToClient, type SwarmRequest } from "@swarm/shared";
import type { Receptionist, Reply } from "./sim/receptionist";

/**
 * Human desk mode: a teammate opens /desk/<code> on a phone and becomes a front desk.
 * Desks are PAIRED with one caller by a private code, so a desk left open on the public site
 * never rings for strangers' searches. When that caller searches, the nearest place's call rings
 * the first free paired desk, the next nearest rings the next desk, and so on.
 * Their spoken reply goes through the same classifier as the simulated front desks.
 */
const validCode = (c: unknown): c is string => typeof c === "string" && /^[A-Z0-9]{4,8}$/.test(c);
const room = (code: string) => `caller:${code}`;

export class DeskRegistry {
  /** code -> desk sockets in the order they joined */
  private desks = new Map<string, string[]>();
  /** socket id -> `${swarmId}:${placeId}` it is currently handling */
  private busy = new Map<string, string>();
  /** `${swarmId}:${placeId}` -> resolver waiting for the human */
  private waiting = new Map<string, (r: Reply | null) => void>();

  constructor(private io: Server<ClientToServer, ServerToClient>) {}

  join(socketId: string, code: unknown) {
    if (!validCode(code)) return;
    this.leave(socketId);
    const list = this.desks.get(code) ?? [];
    list.push(socketId);
    this.desks.set(code, list);
    this.announce(code);
  }

  leave(socketId: string) {
    for (const [code, list] of this.desks) {
      if (list.includes(socketId)) {
        const rest = list.filter((d) => d !== socketId);
        if (rest.length) this.desks.set(code, rest);
        else this.desks.delete(code);
        this.announce(code);
      }
    }
    this.busy.delete(socketId);
  }

  /** A caller tab says hello with its code: put it in its room and tell it how many desks are paired. */
  hello(socket: { id: string; join(room: string): void; emit: (ev: "desks:online", p: { count: number }) => void }, code: unknown) {
    if (!validCode(code)) return;
    socket.join(room(code));
    socket.emit("desks:online", { count: this.desks.get(code)?.length ?? 0 });
  }

  private announce(code: string) {
    this.io.to(room(code)).emit("desks:online", { count: this.desks.get(code)?.length ?? 0 });
  }

  /** A reply from a desk page. Empty text means "picked up the call". */
  reply(swarmId: string, placeId: string, text: string, confidence = 0.85) {
    const key = `${swarmId}:${placeId}`;
    const resolve = this.waiting.get(key);
    if (resolve) {
      this.waiting.delete(key);
      resolve({ text, confidence: Number.isFinite(confidence) ? Math.min(1, Math.max(0, confidence)) : 0.85 });
    }
  }

  /** A human receptionist for this place if one of the caller's paired desks is free, else null (the simulator answers). */
  receptionistFor(place: Place, request: SwarmRequest, swarmId: string): Receptionist | null {
    if (!validCode(request.deskCode)) return null;
    const socketId = (this.desks.get(request.deskCode) ?? []).find((d) => !this.busy.has(d));
    if (!socketId) return null;
    const key = `${swarmId}:${place.id}`;
    this.busy.set(socketId, key);
    const io = this.io;
    const release = () => this.busy.get(socketId) === key && this.busy.delete(socketId);
    const waitFor = (ms: number) =>
      new Promise<Reply | null>((resolve) => {
        this.waiting.set(key, resolve);
        setTimeout(() => {
          if (this.waiting.get(key) === resolve) {
            this.waiting.delete(key);
            resolve(null);
          }
        }, ms);
      });

    let onCall = false;
    const ring = async () => {
      io.to(socketId).emit("desk:ring", { swarmId, placeId: place.id, placeName: place.name, needText: needText(request.need, "en", request.needDetail), need: request.need });
      const pick = await waitFor(25_000);
      onCall = Boolean(pick);
      if (!pick) io.to(socketId).emit("desk:hangup", { swarmId, placeId: place.id });
      return onCall;
    };

    return {
      async connect() {
        const ok = await ring();
        if (!ok) release();
        return ok ? "ANSWERED" : "NO_ANSWER";
      },
      async respond(_act, agentText) {
        // A later call (reserve / re-check) comes after the first call ended: ring again.
        if (!onCall && !(await ring())) return { text: "…", confidence: 0.2 };
        if (agentText) io.to(socketId).emit("desk:say", { swarmId, placeId: place.id, text: agentText });
        const r = await waitFor(30_000);
        if (!r) {
          onCall = false;
          io.to(socketId).emit("desk:hangup", { swarmId, placeId: place.id });
          return { text: "…", confidence: 0.2 };
        }
        return r;
      },
      end() {
        if (onCall) io.to(socketId).emit("desk:hangup", { swarmId, placeId: place.id });
        onCall = false;
        release();
      },
    };
  }
}
