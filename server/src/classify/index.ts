import type { Classifier } from "../calls/callSession";
import { classifyRules } from "./classifier";

/** Keyless classifier: rules only. An LLM classifier can wrap this later (with rules as a safety check). */
export const rulesClassifier: Classifier = {
  async classify(text, confidence, ctx) {
    return classifyRules(text, confidence, ctx);
  },
};
