import type { NeedKind } from "@swarm/shared";
import type { Classifier } from "../calls/callSession";
import { geminiEnabled } from "../llm/gemini";
import { classifyRules, hasNegation, type Classification, type Expect } from "./classifier";
import { LineBatcher, classifyBatch, type LineToRead } from "./llm";
import type { Script, Slot } from "../sim/llmScript";

/** Keyless classifier: rules only. */
export const rulesClassifier: Classifier = {
  async classify(text, confidence, ctx) {
    return classifyRules(text, confidence, ctx);
  },
};

const withTimeout = <T>(p: Promise<T>, ms: number, fallback: T) => Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);

/**
 * Gemini's reading, with the rules as a safety check. The rule that matters most:
 * nothing becomes AVAILABLE unless the line was heard clearly AND the rules see no "no" in it.
 */
export function combine(llm: Classification | null | undefined, text: string, confidence: number, ctx: { expect: Expect; need: NeedKind }): Classification {
  const rules = classifyRules(text, confidence, ctx);
  if (!llm) return rules;
  const shaky = confidence < 0.6 || text.includes("…");
  const contact = llm.contact ?? rules.contact;
  if (llm.intent === "AVAILABLE") {
    if (shaky) return { intent: "UNCLEAR", certainty: 0.45, note: "Sounded positive, but the line was bad", source: "llm" };
    if (rules.intent === "FULL" || (rules.intent !== "AVAILABLE" && hasNegation(text))) return { intent: "UNCLEAR", certainty: 0.4, note: "Mixed signals in the reply", source: "llm" };
    return { ...llm, contact };
  }
  // A shaky "no" may have lost words like "later": ask again, as the rules do.
  if (llm.intent === "FULL" && shaky && ctx.expect !== "HOLD_BED") return { intent: "UNCLEAR", certainty: 0.4, note: "Sounded negative, but the line was bad", source: "llm" };
  // A contact question answered without a name the rules can see stays as the rules read it.
  if (ctx.expect === "CONTACT" && llm.intent === "CONTACT" && !contact) return rules;
  return { ...llm, contact };
}

const SLOT_EXPECT: Record<Slot, Expect> = { main: "MAIN", hold: "MAIN", transfer: "MAIN", afterTransfer: "MAIN", question: "MAIN", yesno: "YESNO", contact: "CONTACT", holdBed: "HOLD_BED" };
const key = (expect: Expect, text: string) => `${expect}|${text}`;

export interface SwarmClassifier extends Classifier {
  /** Read every Gemini-written line of a search in ONE request (shuffled, no outcomes), before the desks say them. */
  prime(scripts: Map<string, Script>, need: NeedKind, needDetail?: string): void;
}

/**
 * Classifier for one search: Gemini with the rules' veto, or the rules alone without a key.
 * Lines Gemini wrote are read up front in one request; anything else (a garbled line, a human desk)
 * is read live in small batches. Free-tier keys allow few requests a minute, so this keeps a search
 * to about three requests.
 */
export function makeClassifier(): SwarmClassifier {
  if (!geminiEnabled()) return { ...rulesClassifier, prime: () => {} };
  const batcher = new LineBatcher();
  let primed: Promise<Map<string, Classification>> | null = null;
  return {
    prime(scripts, need, needDetail) {
      const lines: LineToRead[] = [];
      for (const script of scripts.values())
        for (const [slot, text] of Object.entries(script) as [Slot, string][]) if (text) lines.push({ text, confidence: 0.9, expect: SLOT_EXPECT[slot], need, needDetail });
      // Shuffle so no desk's lines sit together (the reader judges each line on its own).
      for (let i = lines.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [lines[i], lines[j]] = [lines[j], lines[i]];
      }
      primed = classifyBatch(lines)
        .then((res) => new Map(lines.flatMap((l, i) => (res[i] ? [[key(l.expect, l.text), res[i]!] as const] : []))))
        .catch(() => new Map());
    },
    async classify(text, confidence, ctx) {
      let llm: Classification | null | undefined;
      if (primed) llm = (await withTimeout(primed, 15_000, new Map<string, Classification>())).get(key(ctx.expect, text));
      if (!llm) llm = await withTimeout(batcher.read({ text, confidence, ...ctx }), 14_000, null);
      // The words are the same, but how well they were heard is this call's: combine() applies its confidence.
      return combine(llm, text, confidence, ctx);
    },
  };
}
