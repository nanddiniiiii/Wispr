import type { Place, SwarmRequest } from "@swarm/shared";
import { between, chance, intBetween, pick, type Rng } from "../lib/rng";
import * as P from "./phrases";
import type { Style } from "./phrases";

/**
 * What the hospital really has on this call, drawn BEFORE the call. The calling agent never sees it;
 * it only hears the receptionist's words. Mix from the brief: available 25%, maybe later 15%
 * (later with a time, a different bed type, or unsure), full 45%, busy or no answer 15%.
 */
export type TruthKind = "AVAILABLE" | "LATER" | "DIFFERENT_BED" | "UNSURE" | "FULL" | "BUSY" | "NO_ANSWER";

export interface Truth {
  kind: TruthKind;
  hours: number;
  contact?: string;
  /** For the later "keep the bed" call: is it still there? */
  stillThereLater: boolean;
}

/** How this receptionist speaks on this call. */
export type LangStyle = "en" | "mix-hi" | "mix-kn" | "hi" | "kn";

export type Slot = "main" | "hold" | "transfer" | "afterTransfer" | "question" | "yesno" | "contact" | "holdBed";
export const SLOTS: Slot[] = ["main", "hold", "transfer", "afterTransfer", "question", "yesno", "contact", "holdBed"];
export type ReplyBook = Record<Slot, string>;

export interface Reply {
  text: string;
  /** Speech-to-text confidence the agent would get for this utterance. */
  confidence: number;
}
export type DeliveredBook = Record<Slot, Reply>;

export type Event = "HOLD" | "TRANSFER" | "QUESTION";

/** Everything random about one call, decided up front from the call's own seeded stream. */
export interface CallPlan {
  truth: Truth;
  style: LangStyle;
  events: Event[];
  question: "age" | "insurance" | "what";
  /** The "yes" sometimes comes with the contact name straight away. */
  contactInMain: boolean;
  mood: string;
  /** Which lines arrive garbled (about 1 in 8 replies). */
  garbled: Set<Slot>;
}

const MOODS = ["rushed", "polite and calm", "tired at the end of a night shift", "chatty", "brisk and to the point", "kind but distracted", "formal"];

export function drawTruth(rng: Rng, place: Place): Truth {
  const r = rng();
  const kind: TruthKind =
    r < 0.25 ? "AVAILABLE" : r < 0.4 ? (rng() < 0.6 ? "LATER" : rng() < 0.6 ? "DIFFERENT_BED" : "UNSURE") : r < 0.85 ? "FULL" : rng() < 0.5 ? "BUSY" : "NO_ANSWER";
  return {
    kind,
    hours: intBetween(rng, 1, 4),
    contact: chance(rng, 0.85) ? pick(rng, place.contacts) : undefined,
    stillThereLater: chance(rng, 0.8),
  };
}

export function makePlan(rng: Rng, place: Place): CallPlan {
  const truth = drawTruth(rng, place);
  const s = rng();
  const style: LangStyle = s < 0.6 ? "en" : s < 0.74 ? "mix-hi" : s < 0.88 ? "mix-kn" : s < 0.94 ? "hi" : "kn";
  const events: Event[] = [];
  if (chance(rng, 1 / 6)) events.push("HOLD");
  if (chance(rng, 1 / 10)) events.push("TRANSFER");
  if (chance(rng, 1 / 8)) events.push("QUESTION");
  events.sort(() => rng() - 0.5);
  const garbled = new Set<Slot>();
  for (const slot of SLOTS) {
    const rate = slot === "yesno" ? 1 / 24 : slot === "holdBed" ? 0 : 1 / 8;
    if (chance(rng, rate)) garbled.add(slot);
  }
  return {
    truth,
    style,
    events,
    question: pick(rng, ["age", "insurance", "what"] as const),
    contactInMain: chance(rng, 0.3),
    mood: pick(rng, MOODS),
    garbled,
  };
}

const bankStyle = (s: LangStyle): Style => (s === "en" ? "en" : s.endsWith("hi") ? "hi" : "kn");

/** Offline fallback: build this call's lines from the phrase pieces. */
export function generatorBook(rng: Rng, plan: CallPlan, place: Place, request: SwarmRequest): ReplyBook {
  const style = bankStyle(plan.style);
  const words = P.itemWords(request.need, style);
  const t = plan.truth;
  const fill = (s: string) =>
    s
      .replace("{hospital}", place.name)
      .replace(/\{item\}/g, () => pick(rng, words))
      .replace("{hours} hours", t.hours === 1 ? "an hour" : `${t.hours} hours`)
      .replace("{hours}", String(t.hours))
      .replace("{contact}", t.contact ?? "the duty doctor");
  const say = (bank: Record<Style, string[]>) => fill(pick(rng, bank[style]));
  const mainBank =
    t.kind === "AVAILABLE" ? P.BED_AVAILABLE : t.kind === "LATER" ? P.BED_LATER : t.kind === "DIFFERENT_BED" ? P.DIFFERENT[request.need] : t.kind === "UNSURE" ? P.BED_UNSURE : P.BED_FULL;
  let main = say(mainBank);
  if (chance(rng, 0.35)) main = `${say(P.OPENERS)} ${main}`;
  if (t.kind === "AVAILABLE" && t.contact && plan.contactInMain) main = `${main} ${say(P.CONTACT)}`;
  const yesKind = t.kind === "BUSY" || t.kind === "NO_ANSWER" ? "FULL" : t.kind;
  return {
    main,
    hold: say(P.HOLD),
    transfer: say(P.TRANSFER),
    afterTransfer: say(P.AFTER_TRANSFER),
    question: say(P.QUESTIONS[plan.question]),
    yesno: say(P.YESNO[yesKind]),
    contact: t.contact ? say(P.CONTACT) : say(P.NO_CONTACT),
    holdBed: t.kind === "AVAILABLE" ? say(t.stillThereLater ? P.HOLD_KEEP : P.HOLD_GONE) : say(P.HOLD_NOT_YET),
  };
}

/** Drop 35-50% of words to imitate a bad phone line. */
export function garble(rng: Rng, text: string): string {
  const words = text.split(" ");
  const out: string[] = [];
  const dropRate = between(rng, 0.35, 0.5);
  for (const w of words) {
    if (chance(rng, dropRate)) {
      if (out[out.length - 1] !== "…") out.push("…");
    } else out.push(w);
  }
  if (!out.some((w) => w !== "…")) out.unshift(words[0]);
  return out.join(" ");
}

/** Turn written lines into what the agent "hears": some lines garbled, each with a recogniser confidence. */
export function deliver(rng: Rng, plan: CallPlan, book: ReplyBook): DeliveredBook {
  const out = {} as DeliveredBook;
  for (const slot of SLOTS) {
    let text = (book[slot] ?? "").trim() || "…";
    let confidence = plan.style === "en" ? between(rng, 0.75, 0.97) : between(rng, 0.66, 0.9);
    if (plan.garbled.has(slot)) {
      text = garble(rng, text);
      confidence = between(rng, 0.28, 0.55);
    }
    out[slot] = { text, confidence: Math.round(confidence * 100) / 100 };
  }
  return out;
}

/** What the calling agent just did, so the receptionist can respond. */
export type AgentAct = "ASK_AVAILABILITY" | "AFTER_HOLD" | "ANSWERED_QUESTION" | "ASK_CONTACT" | "ASK_YESNO" | "HOLD_BED";

export interface Receptionist {
  /** Does someone pick up? Called once per dial attempt. */
  connect(attempt: number): Promise<"ANSWERED" | "BUSY" | "NO_ANSWER">;
  /** agentText is exactly what the calling agent just said (a human desk hears it). */
  respond(act: AgentAct, agentText?: string): Promise<Reply>;
  /** Called when the call ends, so a human desk can hang up. */
  end?(): void;
}

/** A simulated front desk. Its lines come from the LLM (or the offline generator), decided per call. */
export class SimReceptionist implements Receptionist {
  private events: (Event | "AFTER_TRANSFER")[];

  constructor(
    readonly plan: CallPlan,
    private book: Promise<DeliveredBook>,
  ) {
    this.events = [...plan.events];
  }

  get truth() {
    return this.plan.truth;
  }

  async connect() {
    const k = this.plan.truth.kind;
    // Busy or no answer stays that way on the retry: the brief marks it NO ANSWER after one retry.
    return k === "BUSY" || k === "NO_ANSWER" ? k : ("ANSWERED" as const);
  }

  async respond(act: AgentAct): Promise<Reply> {
    const b = await this.book;
    switch (act) {
      case "ASK_AVAILABILITY":
      case "AFTER_HOLD":
      case "ANSWERED_QUESTION": {
        const next = this.events.shift();
        if (next === "HOLD") return b.hold;
        if (next === "TRANSFER") {
          this.events.unshift("AFTER_TRANSFER");
          return b.transfer;
        }
        if (next === "AFTER_TRANSFER") return b.afterTransfer;
        if (next === "QUESTION") return b.question;
        return b.main;
      }
      case "ASK_CONTACT":
        return b.contact;
      case "ASK_YESNO":
        return b.yesno;
      case "HOLD_BED":
        return b.holdBed;
    }
  }
}
