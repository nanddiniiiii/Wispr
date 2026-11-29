import type { Classifier } from "../calls/callSession";
import { classifyRules, hasNegation, type Classification, type Expect } from "./classifier";
import { classifyOne, lineKey } from "./llm";

/** Keyless classifier: rules only. */
export const rulesClassifier: Classifier = {
  async classify(text, confidence, ctx) {
    return classifyRules(text, confidence, ctx);
  },
};

const withTimeout = <T>(p: Promise<T>, ms: number, fallback: T) =>
  Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);

/**
 * The LLM's reading, with the rules as a safety check. The one rule that matters most:
 * nothing becomes AVAILABLE unless the line was heard clearly AND contains no "no".
 */
export function combine(llm: Classification | null | undefined, text: string, confidence: number, ctx: { expect: Expect; need: Parameters<typeof classifyRules>[2]["need"] }): Classification {
  const rules = classifyRules(text, confidence, ctx);
  if (!llm) return rules;
  const shaky = confidence < 0.6 || text.includes("…");
  const contact = llm.contact ?? rules.contact;
  if (llm.intent === "AVAILABLE") {
    if (shaky) return { intent: "UNCLEAR", certainty: 0.45, note: "Sounded positive, but the line was bad", source: "llm" };
    if (rules.intent === "FULL" || (rules.intent !== "AVAILABLE" && hasNegation(text))) {
      return { intent: "UNCLEAR", certainty: 0.4, note: "Mixed signals in the reply", source: "llm" };
    }
    return { ...llm, contact };
  }
  // A shaky "no" may have lost words like "later": ask again, as the rules do.
  if (llm.intent === "FULL" && shaky && ctx.expect === "MAIN") return { intent: "UNCLEAR", certainty: 0.4, note: "Sounded negative, but the line was bad", source: "llm" };
  return { ...llm, contact };
}

/**
 * Classifier for one search: Gemini read every receptionist line in one batch request (no hidden outcome);
 * a line it did not cover, or a human desk's reply, is read live, and the rules decide when Gemini is unavailable.
 */
export class SwarmClassifier implements Classifier {
  constructor(
    private batch: Promise<Map<string, Classification>> | null,
    private live: boolean,
  ) {}

  async classify(text: string, confidence: number, ctx: { expect: Expect; need: Parameters<typeof classifyRules>[2]["need"] }): Promise<Classification> {
    let llm: Classification | null | undefined;
    if (this.batch) llm = (await withTimeout(this.batch, 20_000, null))?.get(lineKey({ text, expect: ctx.expect }));
    if (!llm && this.live) llm = await withTimeout(classifyOne({ text, confidence, ...ctx }), 12_000, null);
    return combine(llm, text, confidence, ctx);
  }
}
