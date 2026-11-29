import { isBedNeed, type Place, type SwarmRequest } from "@swarm/shared";
import { chance, intBetween, pick, between, type Rng } from "../lib/rng";
import * as P from "./phrases";
import type { Style } from "./phrases";
import type { Script, ScriptPlan, Slot } from "./llmScript";

/** What the place really has on this call. The agent never sees this. */
export type TruthKind = "AVAILABLE" | "MAYBE" | "FULL" | "DIFFERENT_BED" | "BUSY" | "NO_ANSWER";

export interface Truth {
  kind: TruthKind;
  hours: number;
  contact?: string;
  /** For the later "hold it" call: is it still there? */
  stillThereLater: boolean;
}

/** What the calling agent just did, so the receptionist can respond. */
export type AgentAct =
  | { type: "ASK_AVAILABILITY" }
  | { type: "AFTER_HOLD" }
  | { type: "ANSWERED_QUESTION" }
  | { type: "ASK_CONTACT" }
  | { type: "ASK_YESNO" }
  | { type: "HOLD_BED" }
  | { type: "RECHECK" };

export interface Reply {
  text: string;
  /** Speech-to-text confidence the agent would get for this utterance. */
  confidence: number;
}

export interface Receptionist {
  /** Does someone pick up? Called once per dial attempt. */
  connect(attempt: number): Promise<"ANSWERED" | "BUSY" | "NO_ANSWER">;
  /** agentText is exactly what the calling agent just said (a human desk hears it). */
  respond(act: AgentAct, agentText?: string): Promise<Reply>;
  /** Called when the call ends, so a human desk can hang up. */
  end?(): void;
}

/** Draw a hidden outcome. Busier places are full more often, but nothing is fixed. */
export function drawTruth(rng: Rng, hospital: Place, request: SwarmRequest): Truth {
  const hasType = hospital.offers.includes(request.need);
  const b = hospital.busyness;
  const weights: [TruthKind, number][] = [
    ["AVAILABLE", hasType ? 0.25 + (0.5 - b) * 0.3 : 0],
    ["MAYBE", 0.15],
    ["FULL", 0.3 + b * 0.25 + (hasType ? 0 : 0.2)],
    ["DIFFERENT_BED", hasType ? 0.06 : 0.14],
    ["BUSY", 0.08],
    ["NO_ANSWER", 0.06],
  ];
  const total = weights.reduce((s, [, w]) => s + w, 0);
  let r = rng() * total;
  let kind: TruthKind = "FULL";
  for (const [k, w] of weights) {
    if ((r -= w) <= 0) {
      kind = k;
      break;
    }
  }
  return {
    kind,
    hours: intBetween(rng, 1, 4),
    contact: chance(rng, 0.8) ? pick(rng, hospital.contacts) : undefined,
    stillThereLater: chance(rng, 0.8),
  };
}

function styleFor(rng: Rng, hospital: Place): Style {
  if (hospital.persona === "hindi") return chance(rng, 0.75) ? "hi" : "en";
  if (hospital.persona === "kannada") return chance(rng, 0.75) ? "kn" : "en";
  return chance(rng, 0.12) ? pick(rng, ["hi", "kn"] as const) : "en";
}

/** Drop 35-50% of words to imitate a bad phone line. */
function garble(rng: Rng, text: string): string {
  const words = text.split(" ");
  const out: string[] = [];
  const dropRate = between(rng, 0.35, 0.5);
  for (const w of words) {
    if (chance(rng, dropRate)) {
      if (out[out.length - 1] !== "…") out.push("…");
    } else out.push(w);
  }
  return out.join(" ");
}

export class SimReceptionist implements Receptionist {
  private events: ("HOLD" | "TRANSFER" | "QUESTION" | "AFTER_TRANSFER")[] = [];
  private question: "age" | "insurance" | "what";
  private style: Style;
  /** Lines Gemini wrote for this desk (when on), and the outcome they were written for. */
  private script?: Promise<Script | undefined>;
  private scriptedKind?: TruthKind;

  constructor(
    private rng: Rng,
    private hospital: Place,
    private request: SwarmRequest,
    readonly truth: Truth,
    private garbleRate = 1 / 8,
  ) {
    this.style = styleFor(rng, hospital);
    if (chance(rng, 1 / 6)) this.events.push("HOLD");
    if (chance(rng, 1 / 10)) this.events.push("TRANSFER");
    if (chance(rng, 1 / 8)) this.events.push("QUESTION");
    // shuffle event order
    this.events.sort(() => rng() - 0.5);
    this.question = pick(rng, ["age", "insurance", "what"] as const);
  }

  /** What the script writer needs to know (the hidden outcome stays on the server). */
  plan(): ScriptPlan {
    const mood = this.hospital.persona === "chatty" ? "chatty and warm" : this.hospital.persona === "brisk" ? "brisk and busy" : "patient and polite";
    return { place: this.hospital, kind: this.truth.kind, hours: this.truth.hours, contact: this.truth.contact, stillThereLater: this.truth.stillThereLater, style: this.style, mood, events: [...this.events], question: this.question };
  }

  useScript(script: Promise<Script | undefined>) {
    this.script = script;
    this.scriptedKind = this.truth.kind;
  }

  /** A Gemini-written line for this slot, if there is one and the outcome hasn't changed since. */
  private async scripted(slot: Slot): Promise<string | undefined> {
    if (!this.script || this.truth.kind !== this.scriptedKind) return undefined;
    return (await this.script)?.[slot];
  }

  private async line(slot: Slot, make: () => Reply, opts: { garble?: boolean } = {}): Promise<Reply> {
    const text = await this.scripted(slot);
    if (!text) return make();
    const mixed = this.style !== "en";
    let confidence = mixed ? between(this.rng, 0.66, 0.9) : between(this.rng, 0.75, 0.97);
    let out = text;
    if (opts.garble !== false && chance(this.rng, this.garbleRate)) {
      out = garble(this.rng, text);
      confidence = between(this.rng, 0.28, 0.55);
    }
    return { text: out, confidence: Math.round(confidence * 100) / 100 };
  }

  async connect(attempt: number) {
    const k = this.truth.kind;
    if (k === "BUSY" || k === "NO_ANSWER") {
      // A retry sometimes gets through; then the hospital has a real answer.
      if (attempt > 0 && chance(this.rng, 0.45)) {
        this.truth.kind = pick(this.rng, ["FULL", "FULL", "MAYBE", "AVAILABLE"] as const);
        if (this.truth.kind === "AVAILABLE" && !this.hospital.offers.includes(this.request.need)) this.truth.kind = "FULL";
        return "ANSWERED" as const;
      }
      return k;
    }
    return "ANSWERED" as const;
  }

  private fill(t: string): string {
    const words = P.itemWords(this.request.need, this.request.needDetail, this.style);
    return t
      .replace("{hospital}", this.hospital.name)
      .replace(/\{item\}/g, () => pick(this.rng, words))
      .replace("{hours} hours", this.truth.hours === 1 ? "an hour" : `${this.truth.hours} hours`)
      .replace("{hours}", String(this.truth.hours))
      .replace("{contact}", this.truth.contact ?? "the duty doctor");
  }

  private say(bank: Record<Style, string[]>, opts: { garble?: boolean; filler?: boolean } = {}): Reply {
    let text = this.fill(pick(this.rng, bank[this.style]));
    if (opts.filler && this.hospital.persona === "chatty" && chance(this.rng, 0.5)) {
      text = `${this.fill(pick(this.rng, P.CHATTY_FILLERS[this.style]))} ${text}`;
    }
    const mixed = this.style !== "en";
    let confidence = mixed ? between(this.rng, 0.66, 0.9) : between(this.rng, 0.75, 0.97);
    if (opts.garble !== false && chance(this.rng, this.garbleRate)) {
      text = garble(this.rng, text);
      confidence = between(this.rng, 0.28, 0.55);
    }
    return { text, confidence: Math.round(confidence * 100) / 100 };
  }

  private mainAnswer(withOpener: boolean): Reply {
    const k = this.truth.kind;
    const bed = isBedNeed(this.request.need);
    const bank =
      k === "AVAILABLE"
        ? bed ? P.BED_AVAILABLE : P.STOCK_AVAILABLE
        : k === "MAYBE"
          ? bed ? P.BED_MAYBE : P.STOCK_MAYBE
          : k === "DIFFERENT_BED"
            ? P.DIFFERENT[this.request.need]
            : bed ? P.BED_FULL : P.STOCK_FULL;
    const r = this.say(bank, { filler: true });
    if (withOpener && chance(this.rng, 0.35)) {
      r.text = `${this.fill(pick(this.rng, P.OPENERS[this.style]))} ${r.text}`;
    }
    // Sometimes the contact comes with the "yes" straight away.
    if (k === "AVAILABLE" && this.truth.contact && chance(this.rng, 0.3) && r.confidence > 0.6) {
      r.text = `${r.text} ${this.fill(pick(this.rng, P.CONTACT[this.style]))}`;
    }
    return r;
  }

  async respond(act: AgentAct): Promise<Reply> {
    switch (act.type) {
      case "ASK_AVAILABILITY":
      case "AFTER_HOLD":
      case "ANSWERED_QUESTION": {
        const next = this.events.shift();
        if (next === "HOLD") return this.line("hold", () => this.say(P.HOLD, { garble: false }), { garble: false });
        if (next === "TRANSFER") {
          // The new person at the right desk greets, and the agent asks again.
          this.events.unshift("AFTER_TRANSFER");
          return this.line("transfer", () => this.say(P.TRANSFER, { garble: false }), { garble: false });
        }
        if (next === "AFTER_TRANSFER") return this.line("afterTransfer", () => this.say(P.AFTER_TRANSFER, { garble: false }), { garble: false });
        if (next === "QUESTION") return this.line("question", () => this.say(P.QUESTIONS[this.question], { garble: false }), { garble: false });
        return this.line("main", () => this.mainAnswer(act.type === "ASK_AVAILABILITY"));
      }
      case "ASK_CONTACT":
        return this.line("contact", () => (this.truth.contact ? this.say(P.CONTACT, { garble: true }) : this.say(P.NO_CONTACT)));
      case "ASK_YESNO": {
        const k = this.truth.kind === "BUSY" || this.truth.kind === "NO_ANSWER" ? "FULL" : this.truth.kind;
        // Simple answers are rarely garbled twice in a row.
        const saved = this.garbleRate;
        this.garbleRate = saved / 3;
        const r = await this.line("yesno", () => this.say(P.YESNO[k]));
        this.garbleRate = saved;
        return r;
      }
      case "RECHECK": {
        // Things change: a "maybe later" sometimes has become free by the time the family calls back.
        if (this.truth.kind === "MAYBE" && chance(this.rng, 0.35) && this.hospital.offers.includes(this.request.need)) this.truth.kind = "AVAILABLE";
        const k = this.truth.kind === "BUSY" || this.truth.kind === "NO_ANSWER" ? "FULL" : this.truth.kind;
        return this.say(P.YESNO[k], { garble: false });
      }
      case "HOLD_BED":
        return this.line("holdBed", () => this.say(this.truth.stillThereLater ? P.HOLD_KEEP : P.HOLD_GONE, { garble: false }), { garble: false });
    }
  }
}
