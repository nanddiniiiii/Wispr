import type { Server } from "socket.io";
import type { ClientToServer, Hospital, ServerToClient } from "@swarm/shared";
import type { Receptionist, Reply } from "./sim/receptionist";

/**
 * Human desk mode: a person opens /desk/<hospital> on any phone and answers the AI's call by voice.
 * The call engine treats them exactly like a simulated receptionist: their spoken reply goes
 * through the same classifier.
 */
export class DeskRegistry {
  /** hospitalId -> socket id */
  private desks = new Map<string, string>();
  /** `${swarmId}:${hospitalId}` -> resolver waiting for the human */
  private waiting = new Map<string, (r: Reply | null) => void>();

  constructor(private io: Server<ClientToServer, ServerToClient>) {}

  join(hospitalId: string, socketId: string) {
    this.desks.set(hospitalId, socketId);
    this.broadcast();
  }

  leave(socketId: string, hospitalId?: string) {
    for (const [h, s] of this.desks) if (s === socketId && (!hospitalId || h === hospitalId)) this.desks.delete(h);
    this.broadcast();
  }

  online() {
    return [...this.desks.keys()];
  }

  broadcast() {
    this.io.emit("desks:online", { hospitalIds: this.online() });
  }

  /** A reply from the desk page. An empty text means "picked up the call". */
  reply(swarmId: string, hospitalId: string, text: string, confidence = 0.85) {
    const key = `${swarmId}:${hospitalId}`;
    const resolve = this.waiting.get(key);
    if (resolve) {
      this.waiting.delete(key);
      resolve({ text, confidence });
    }
  }

  receptionistFor(hospital: Hospital, swarmId: string): Receptionist | null {
    const socketId = this.desks.get(hospital.id);
    if (!socketId) return null;
    const io = this.io;
    const key = `${swarmId}:${hospital.id}`;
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
      io.to(socketId).emit("desk:ring", { swarmId, hospitalId: hospital.id, question: "" });
      const pick = await waitFor(25_000);
      onCall = Boolean(pick);
      if (!pick) io.to(socketId).emit("desk:hangup", { swarmId, hospitalId: hospital.id });
      return onCall;
    };

    return {
      async connect() {
        return (await ring()) ? "ANSWERED" : "NO_ANSWER";
      },
      async respond(_act, agentText) {
        // The hold-the-bed call comes later, after the first call ended: ring again.
        if (!onCall && !(await ring())) return { text: "…", confidence: 0.2 };
        if (agentText) io.to(socketId).emit("desk:say", { swarmId, hospitalId: hospital.id, text: agentText });
        const r = await waitFor(30_000);
        if (!r) {
          onCall = false;
          io.to(socketId).emit("desk:hangup", { swarmId, hospitalId: hospital.id });
          return { text: "…", confidence: 0.2 };
        }
        return r;
      },
      end() {
        if (onCall) io.to(socketId).emit("desk:hangup", { swarmId, hospitalId: hospital.id });
        onCall = false;
      },
    };
  }
}
