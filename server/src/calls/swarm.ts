import { randomUUID } from "node:crypto";
import {
  HOSPITALS,
  areaById,
  etaMinutes,
  roadKm,
  type CallState,
  type Hospital,
  type RankedOption,
  type SwarmRequest,
  type SwarmSummary,
} from "@swarm/shared";
import { childRng, makeRng, type Rng } from "../lib/rng";
import { SimReceptionist, drawTruth, type Receptionist } from "../sim/receptionist";
import { CallSession, type Classifier, type Timing } from "./callSession";

export const NEAREST_COUNT = 12;

export interface SwarmHooks {
  onUpdate(call: CallState): void;
  onFirstBed(hospitalId: string): void;
  onDone(summary: SwarmSummary): void;
}

/** Lets a human desk page take over a hospital's side of the call. */
export type ReceptionistFactory = (hospital: Hospital, request: SwarmRequest, rng: Rng, swarmId: string) => Receptionist | null;

export function pickHospitals(request: SwarmRequest) {
  const area = areaById(request.areaId);
  if (!area) throw new Error(`Unknown area: ${request.areaId}`);
  const withDist = HOSPITALS.map((h) => {
    const distanceKm = roadKm(area.lat, area.lng, h.lat, h.lng);
    return { hospital: h, distanceKm, etaMin: etaMinutes(distanceKm) };
  }).sort((a, b) => a.distanceKm - b.distanceKm);
  if (request.wide) return withDist;
  const matching = withDist.filter((x) => x.hospital.beds.includes(request.bedType));
  const others = withDist.filter((x) => !x.hospital.beds.includes(request.bedType));
  return [...matching, ...others].slice(0, NEAREST_COUNT).sort((a, b) => a.distanceKm - b.distanceKm);
}

export function rank(calls: CallState[]): RankedOption[] {
  const score = (c: CallState) => {
    if (c.status === "AVAILABLE") return 0;
    if (c.status === "MAYBE") {
      const h = Number(c.timeHint?.match(/\d+/)?.[0] ?? 3);
      // ICU-without-ventilator style answers rank after "bed later" answers.
      return 1 + h * 0.1 + (c.note?.startsWith("Only") || c.note?.includes("no ventilator") ? 0.5 : 0) + (c.note?.startsWith("Unclear") ? 0.8 : 0);
    }
    return 99;
  };
  return calls
    .filter((c) => c.status === "AVAILABLE" || c.status === "MAYBE")
    .sort((a, b) => score(a) - score(b) || a.distanceKm - b.distanceKm)
    .slice(0, 3)
    .map(({ hospitalId, status, distanceKm, etaMin, contact, note, timeHint }) => ({ hospitalId, status, distanceKm, etaMin, contact, note, timeHint }));
}

export class Swarm {
  readonly id = randomUUID();
  readonly sessions: CallSession[] = [];
  private firstBedSent = false;
  private done = false;
  private timer?: NodeJS.Timeout;

  constructor(
    readonly request: SwarmRequest,
    private classifier: Classifier,
    private timing: Timing,
    private hooks: SwarmHooks,
    customReceptionist?: ReceptionistFactory,
  ) {
    const rng = makeRng(request.seed);
    for (const { hospital, distanceKm, etaMin } of pickHospitals(request)) {
      const callRng = childRng(rng);
      const human = customReceptionist?.(hospital, request, callRng, this.id) ?? null;
      const receptionist = human ?? new SimReceptionist(callRng, hospital, request, drawTruth(callRng, hospital, request));
      this.sessions.push(
        new CallSession(hospital, request, receptionist, classifier, timing, (s) => this.update(s), childRng(rng), {
          distanceKm,
          etaMin,
          human: Boolean(human),
        }),
      );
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
      this.hooks.onFirstBed(s.hospitalId);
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
    if (!this.done) {
      this.done = true;
      this.hooks.onDone(summary);
    }
    return summary;
  }

  session(hospitalId: string) {
    return this.sessions.find((s) => s.hospital.id === hospitalId);
  }
}
