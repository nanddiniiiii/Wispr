import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { CallState, Place, RankedOption, SwarmEngine, SwarmRequest, SwarmSummary } from "@swarm/shared";
import type { PlannedCall } from "../geo/places";
import { childRng, makeRng, type Rng } from "../lib/rng";
import { geminiEnabled, geminiModel } from "../llm/gemini";
import { classifyBatch, lineKey, type LineToRead } from "../classify/llm";
import type { Classification } from "../classify/classifier";
import { SwarmClassifier } from "../classify";
import { writeScripts } from "../sim/llmScript";
import { SimReceptionist, deliver, generatorBook, makePlan, SLOTS, type CallPlan, type DeliveredBook, type Receptionist, type ReplyBook, type Slot } from "../sim/receptionist";
import { CallSession, type Classifier, type Timing } from "./callSession";

export interface SwarmHooks {
  onUpdate(call: CallState): void;
  onFirstBed(placeId: string): void;
  onDone(summary: SwarmSummary): void;
}

/** Lets a human desk page take over a place's side of the call. */
export type ReceptionistFactory = (place: Place, request: SwarmRequest, swarmId: string) => Receptionist | null;

/** Availability first (Available, then Maybe), then distance. At most three. */
export function rank(calls: CallState[]): RankedOption[] {
  const score = (c: CallState) => (c.status === "AVAILABLE" ? 0 : c.status === "MAYBE" ? 1 : 99);
  return calls
    .filter((c) => c.status === "AVAILABLE" || c.status === "MAYBE")
    .sort((a, b) => score(a) - score(b) || a.distanceKm - b.distanceKm)
    .slice(0, 3)
    .map(({ placeId, place, status, distanceKm, etaMin, contact, note, timeHint, proof }) => ({ placeId, place, status, distanceKm, etaMin, contact, note, timeHint, proof }));
}

const EXPECT: Record<Slot, LineToRead["expect"]> = {
  main: "MAIN",
  hold: "MAIN",
  transfer: "MAIN",
  afterTransfer: "MAIN",
  question: "MAIN",
  yesno: "YESNO",
  contact: "CONTACT",
  holdBed: "HOLD_BED",
};

const withTimeout = <T>(p: Promise<T>, ms: number, fallback: T) =>
  Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);

// Test Mode: the LLM's lines and readings are saved by seed, so the same seed replays the same run.
const here = dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = resolve(here, "../../.cache/test-mode");
type Saved = { books: Record<string, ReplyBook>; readings: [string, Classification][]; model?: string };
function cacheKey(req: SwarmRequest, ids: string[]) {
  return createHash("sha1").update(JSON.stringify([req.seed, req.need, req.condition, req.patientAge, ids])).digest("hex").slice(0, 16);
}
function loadSaved(key: string): Saved | null {
  try {
    const f = resolve(CACHE_DIR, `${key}.json`);
    return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as Saved) : null;
  } catch {
    return null;
  }
}
function save(key: string, s: Saved) {
  try {
    mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(resolve(CACHE_DIR, `${key}.json`), JSON.stringify(s));
  } catch {
    /* read-only disk: Test Mode just won't replay the LLM text */
  }
}

export interface SwarmOptions {
  /** Use Gemini for the receptionists and the reading (default: when a key is set). */
  llm?: boolean;
}

export class Swarm {
  readonly id = randomUUID();
  readonly sessions: CallSession[] = [];
  readonly engine: SwarmEngine;
  private firstBedSent = false;
  private done = false;
  private timedOut = false;
  private timer?: NodeJS.Timeout;

  constructor(
    readonly request: SwarmRequest,
    planned: PlannedCall[],
    timing: Timing,
    private hooks: SwarmHooks,
    customReceptionist?: ReceptionistFactory,
    opts: SwarmOptions = {},
    classifierOverride?: Classifier,
  ) {
    const rng = makeRng(request.seed);
    const useLlm = (opts.llm ?? geminiEnabled()) && !classifierOverride;
    const sims: { place: Place; plan: CallPlan; rng: Rng; resolve: (b: DeliveredBook) => void }[] = [];
    const receptionists = planned.map(({ place }) => {
      const callRng = childRng(rng);
      const human = customReceptionist?.(place, request, this.id) ?? null;
      if (human) return { human: true, r: human };
      const plan = makePlan(callRng, place);
      let resolveBook!: (b: DeliveredBook) => void;
      const book = new Promise<DeliveredBook>((r) => (resolveBook = r));
      sims.push({ place, plan, rng: callRng, resolve: resolveBook });
      return { human: false, r: new SimReceptionist(plan, book) };
    });

    // Write every simulated receptionist's lines: one Gemini request for the whole search, else the generator.
    let batch: Promise<Map<string, Classification>> | null = null;
    this.engine = { receptionist: useLlm && sims.length ? "gemini" : "generator", classifier: useLlm ? "gemini+rules" : "rules" };
    if (sims.length) {
      const key = request.seed !== undefined ? cacheKey(request, sims.map((s) => s.place.id)) : undefined;
      const saved = key && useLlm ? loadSaved(key) : null;
      const scripts: Promise<Map<string, ReplyBook> | null> =
        saved ? Promise.resolve(new Map(Object.entries(saved.books))) : useLlm ? withTimeout(writeScripts(request, sims), 30_000, null) : Promise.resolve(null);
      const delivered = scripts.then((llmBooks) => {
        if (useLlm && !saved && !llmBooks) this.engine.receptionist = "generator";
        return sims.map((s) => {
          const fallback = generatorBook(s.rng, s.plan, s.place, request);
          const written = llmBooks?.get(s.place.id);
          // Any line the LLM left empty is filled from the generator, so every event can be played.
          const book = Object.fromEntries(SLOTS.map((slot) => [slot, written?.[slot]?.trim() || fallback[slot]])) as ReplyBook;
          const d = deliver(s.rng, s.plan, book);
          s.resolve(d);
          return { s, book, d };
        });
      });
      if (useLlm) {
        batch = delivered.then(async (all) => {
          if (saved) return new Map(saved.readings);
          const lines: LineToRead[] = all.flatMap(({ d }) => SLOTS.map((slot) => ({ text: d[slot].text, confidence: d[slot].confidence, expect: EXPECT[slot], need: request.need })));
          const readings = await classifyBatch(lines, request.seed);
          if (!readings.size) this.engine.classifier = "rules";
          if (key && this.engine.receptionist === "gemini") {
            save(key, { books: Object.fromEntries(all.map(({ s, book }) => [s.place.id, book])), readings: [...readings.entries()], model: this.engine.model });
          }
          return readings;
        });
      }
      void geminiModel().then((m) => (this.engine.model = useLlm ? m : undefined));
    }

    const classifier = classifierOverride ?? new SwarmClassifier(batch, useLlm);
    planned.forEach(({ place, distanceKm, etaMin }, i) => {
      const { r, human } = receptionists[i];
      this.sessions.push(
        new CallSession(place, request, r, classifier, timing, (s) => this.update(s), childRng(rng), { distanceKm, etaMin, human }),
      );
    });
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

  /** All calls in parallel; after 3 minutes, whatever is still going is cut off. */
  async run(limitMs = 3 * 60_000): Promise<SwarmSummary> {
    if (limitMs > 0) {
      this.timer = setTimeout(() => {
        this.timedOut = true;
        this.stop();
      }, limitMs);
    }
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
    const summary: SwarmSummary = { swarmId: this.id, options: rank(calls), replied, total: calls.length, timedOut: this.timedOut };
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

export { lineKey };
