import type { Server } from "socket.io";
import { needText, type ClientToServer, type Place, type ServerToClient, type SwarmRequest } from "@swarm/shared";
import type { Receptionist, Reply } from "./sim/receptionist";

/**
 * Human desk mode: anyone opens /desk on a phone and becomes a front desk. When a search starts,
 * the nearest place's call rings the first free desk, the next nearest rings the next desk, and so on.
 * Their spoken reply goes through the same classifier as the simulated front desks.
 */
export class DeskRegistry {
  /** Desk sockets in the order they joined. */
  private desks: string[] = [];
  /** socket id -> `${swarmId}:${placeId}` it is currently handling */
  private busy = new Map<string, string>();
  /** `${swarmId}:${placeId}` -> resolver waiting for the human */
  private waiting = new Map<string, (r: Reply | null) => void>();

  constructor(private io: Server<ClientToServer, ServerToClient>) {}

  join(socketId: string) {
    if (!this.desks.includes(socketId)) this.desks.push(socketId);
    this.broadcast();
  }

  leave(socketId: string) {
    this.desks = this.desks.filter((d) => d !== socketId);
    this.busy.delete(socketId);
    this.broadcast();
  }

  count() {
    return this.desks.length;
  }

  broadcast() {
    this.io.emit("desks:online", { count: this.desks.length });
  }

  /** A reply from a desk page. Empty text means "picked up the call". Only the desk ringing for that call may answer it. */
  reply(fromSocket: string, swarmId: string, placeId: string, text: string, confidence = 0.85) {
    const key = `${swarmId}:${placeId}`;
    if (this.busy.get(fromSocket) !== key) return;
    const resolve = this.waiting.get(key);
    if (resolve) {
      this.waiting.delete(key);
      resolve({ text, confidence });
    }
  }

  /** A human receptionist for this place if a desk is free, else null (the simulator answers). */
  receptionistFor(place: Place, request: SwarmRequest, swarmId: string): Receptionist | null {
    const socketId = this.desks.find((d) => !this.busy.has(d));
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
      if (!this.desks.includes(socketId)) return false;
      this.busy.set(socketId, key); // the "keep the bed" call rings the same desk again
      io.to(socketId).emit("desk:ring", { swarmId, placeId: place.id, placeName: place.name, needText: needText(request.need, "en") });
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
        // The "hold it" call comes later, after the first call ended: ring again.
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
