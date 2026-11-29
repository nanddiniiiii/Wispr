import type { NeedKind } from "@swarm/shared";
import type { Classifier } from "../calls/callSession";
import { geminiEnabled } from "../llm/gemini";
import { classifyRules, hasNegation, type Classification, type Expect } from "./classifier";
import { LineBatcher } from "./llm";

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

/** Classifier for one search: Gemini (batched) with the rules' veto, or the rules alone without a key. */
export function makeClassifier(): Classifier {
  if (!geminiEnabled()) return rulesClassifier;
  const batcher = new LineBatcher();
  return {
    async classify(text, confidence, ctx) {
      const llm = await withTimeout(batcher.read({ text, confidence, ...ctx }), 14_000, null);
      return combine(llm, text, confidence, ctx);
    },
  };
}
