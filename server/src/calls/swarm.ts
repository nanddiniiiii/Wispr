import { randomUUID } from "node:crypto";
import type { CallState, Place, RankedOption, SwarmRequest, SwarmSummary } from "@swarm/shared";
import type { PlannedCall } from "../geo/places";
import { childRng, makeRng, type Rng } from "../lib/rng";
import { SimReceptionist, drawTruth, type Receptionist } from "../sim/receptionist";
import { CallSession, type Classifier, type Timing } from "./callSession";
import { SKIP_IF_FULL_WITHIN_MIN, recall } from "../memory";

export interface SwarmHooks {
  onUpdate(call: CallState): void;
  onFirstBed(placeId: string): void;
  onDone(summary: SwarmSummary): void;
}

/** Lets a human desk page take over a place's side of the call. */
export type ReceptionistFactory = (place: Place, request: SwarmRequest, rng: Rng, swarmId: string) => Receptionist | null;

export function rank(calls: CallState[]): RankedOption[] {
  const score = (c: CallState) => {
    if (c.status === "AVAILABLE") return 0;
    if (c.status === "MAYBE") {
      const h = Number(c.timeHint?.match(/\d+/)?.[0] ?? 3);
      // "Something similar" answers rank after "later" answers; unclear ones last.
      return 1 + h * 0.1 + (c.note && !c.note.startsWith("May have") && !c.note.startsWith("Unclear") ? 0.5 : 0) + (c.note?.startsWith("Unclear") ? 0.8 : 0);
    }
    return 99;
  };
  return calls
    .filter((c) => c.status === "AVAILABLE" || c.status === "MAYBE")
    .sort((a, b) => score(a) - score(b) || a.etaMin - b.etaMin)
    .slice(0, 3)
    .map(({ placeId, place, status, distanceKm, etaMin, contact, note, timeHint }) => ({ placeId, place, status, distanceKm, etaMin, contact, note, timeHint }));
}

export class Swarm {
  readonly id = randomUUID();
  readonly startedAt = Date.now();
  /** Where the places came from, and the final summary once done (for live-share viewers who join late). */
  source: "osm" | "demo" = "osm";
  summary?: SwarmSummary;
  readonly sessions: CallSession[] = [];
  private firstBedSent = false;
  private done = false;
  private timer?: NodeJS.Timeout;

  constructor(
    readonly request: SwarmRequest,
    planned: PlannedCall[],
    private classifier: Classifier,
    private timing: Timing,
    private hooks: SwarmHooks,
    customReceptionist?: ReceptionistFactory,
    /** Use the shared availability memory (off for the offline eval). */
    useMemory = false,
  ) {
    const rng = makeRng(request.seed);
    for (const { place, distanceKm, etaMin, byRoad } of planned) {
      const callRng = childRng(rng);
      const memo = useMemory ? recall(place.id, request.need) : undefined;
      const skip = memo?.status === "FULL" && memo.minutesAgo <= SKIP_IF_FULL_WITHIN_MIN;
      const human = skip ? null : (customReceptionist?.(place, request, callRng, this.id) ?? null);
      const receptionist = human ?? new SimReceptionist(callRng, place, request, drawTruth(callRng, place, request));
      const session = new CallSession(place, request, receptionist, classifier, timing, (s) => this.update(s), childRng(rng), {
        distanceKm,
        etaMin,
        byRoad,
        human: Boolean(human),
        recent: memo ? { status: memo.status, minutesAgo: memo.minutesAgo, source: memo.source, skipped: skip } : undefined,
      });
      if (skip) session.skipWith("FULL", `Said full ${memo!.minutesAgo === 0 ? "just now" : `${memo!.minutesAgo} min ago`} to another search. Not called again.`);
      this.sessions.push(session);
    }
  }

  get calls(): CallState[] {
    return this.sessions.map((s) => s.state);
  }

  private update(s: CallState) {
    if (this.done) return;
    this.hooks.onUpdate(s);
    if (s.status === "AVAILABLE" && !this.firstBedSent) {
      this.firstBedSent = true;
      this.hooks.onFirstBed(s.placeId);
    }
  }

  async run(limitMs = 3 * 60_000): Promise<SwarmSummary> {
    if (this.timing.speed > 0) this.timer = setTimeout(() => this.stop(), limitMs);
    await Promise.all(this.sessions.map((s) => s.run()));
    return this.finish();
  }

  stop() {
    for (const s of this.sessions) s.cancel();
  }

  private finish(): SwarmSummary {
    clearTimeout(this.timer);
    const calls = this.calls;
    const replied = calls.filter((c) => ["AVAILABLE", "MAYBE", "FULL"].includes(c.status)).length;
    const summary: SwarmSummary = { swarmId: this.id, options: rank(calls), replied, total: calls.length };
    this.summary = summary;
    if (!this.done) {
      this.done = true;
      this.hooks.onDone(summary);
    }
    return summary;
  }

  session(placeId: string) {
    return this.sessions.find((s) => s.hospital.id === placeId);
  }
}
