import { needText, type NeedKind } from "@swarm/shared";
import { geminiJson } from "../llm/gemini";
import type { Classification, Expect } from "./classifier";

/**
 * The calling agent's "ear" when Gemini is on: it reads front-desk replies and says what each one
 * meant. It is never told the simulator's hidden outcome: only the words, the speech confidence,
 * what was requested and what the agent had just asked. Replies arriving within a short window are
 * read together in ONE request, so a 12-call search costs a handful of requests, not dozens.
 */

const SYSTEM = `You are the listening half of an AI assistant that phones hospital, pharmacy and blood-bank front desks in Bangalore for a patient's family. Replies may be Indian English, Hinglish, Kannada-English, Hindi or Kannada (romanised or native script). "…" marks words lost on a bad line; low confidence means the line was hard to hear.
For each line decide what the front desk meant, given what was requested ("requested") and what the assistant had just asked ("asked"):
- AVAILABLE: clearly confirms the REQUESTED thing (bed, blood group, medicine, oxygen) is there right now. Be strict: only a clear, complete yes. Never for a garbled or low-confidence line, never if it also says no, taken, full, out of stock, or later.
- MAYBE_LATER: not now, but maybe later; give "hours" if a number of hours is said.
- DIFFERENT_BED: not exactly what was requested, but offers something similar (another bed type, another blood component or group, another brand or strength); "note" says what, max 8 words.
- UNSURE: vague, cannot confirm either way.
- FULL: none / not available / full / out of stock / already taken / cannot keep it.
- HOLD: asks to wait or hold while checking. TRANSFER: transferring the call. GREETING: only a greeting, no answer yet.
- QUESTION: asks the caller something; "question" is age, insurance or what (what happened / other).
- CONTACT: names a person to ask for; "contact" is that name exactly as said (e.g. "Dr. Shah", "Sister Mary"), else null.
- UNCLEAR: cannot tell (too many words missing, or mixed signals).
When asked is CONTACT, use CONTACT or UNCLEAR. When asked is HOLD_BED ("please keep it for us"), use AVAILABLE only if they agree to keep it; FULL if it is gone; else UNCLEAR. When asked is YESNO, a plain "yes" counts as AVAILABLE and a plain "no" as FULL.`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          n: { type: "INTEGER" },
          intent: { type: "STRING", enum: ["AVAILABLE", "MAYBE_LATER", "DIFFERENT_BED", "UNSURE", "FULL", "HOLD", "TRANSFER", "GREETING", "QUESTION", "CONTACT", "UNCLEAR"] },
          hours: { type: "INTEGER", nullable: true },
          note: { type: "STRING", nullable: true },
          question: { type: "STRING", enum: ["age", "insurance", "what"], nullable: true },
          contact: { type: "STRING", nullable: true },
        },
        required: ["n", "intent"],
      },
    },
  },
  required: ["results"],
};

interface LlmResult {
  n: number;
  intent: string;
  hours?: number | null;
  note?: string | null;
  question?: "age" | "insurance" | "what" | null;
  contact?: string | null;
}

export interface LineToRead {
  text: string;
  confidence: number;
  expect: Expect;
  need: NeedKind;
  needDetail?: string;
}

function toClassification(r: LlmResult, line: LineToRead): Classification {
  const hours = r.hours && r.hours > 0 && r.hours < 48 ? r.hours : undefined;
  // Only keep a contact name that is really in the words (no invented names).
  const surname = r.contact?.trim().split(/\s+/).pop()?.toLowerCase();
  const contact = r.contact && surname && line.text.toLowerCase().includes(surname) ? r.contact.trim() : undefined;
  const base = { certainty: 0.85, source: "llm" as const, contact };
  switch (r.intent) {
    case "AVAILABLE":
      return { ...base, intent: "AVAILABLE" };
    case "MAYBE_LATER":
      return { ...base, intent: "MAYBE", hours, note: hours ? `May have it in about ${hours} hour${hours > 1 ? "s" : ""}` : "May have it later" };
    case "DIFFERENT_BED":
      return { ...base, intent: "DIFFERENT_BED", note: r.note?.trim() || "Has something similar, not exactly this" };
    case "UNSURE":
      return { ...base, intent: "UNCLEAR", certainty: 0.4, note: "Not sure, call to confirm" };
    case "FULL":
    case "HOLD":
    case "TRANSFER":
    case "GREETING":
      return { ...base, intent: r.intent };
    case "QUESTION":
      return { ...base, intent: "QUESTION", question: r.question ?? "what" };
    case "CONTACT":
      return contact ? { ...base, intent: "CONTACT" } : { ...base, intent: "UNCLEAR", note: "No contact name given" };
    default:
      return { ...base, intent: "UNCLEAR", certainty: 0.3, note: "Couldn't make out the reply" };
  }
}

/** Read many lines in one request. Missing entries mean "use the rules". */
export async function classifyBatch(lines: LineToRead[]): Promise<(Classification | null)[]> {
  if (!lines.length) return [];
  const prompt = lines
    .map((l, i) => JSON.stringify({ n: i, requested: needText(l.need, "en", l.needDetail), asked: l.expect, confidence: l.confidence, line: l.text }))
    .join("\n");
  const answer = await geminiJson<{ results: LlmResult[] }>(SYSTEM, `Classify each line:\n${prompt}`, { schema: SCHEMA, temperature: 0, timeoutMs: 12_000 });
  const out: (Classification | null)[] = lines.map(() => null);
  for (const r of answer?.results ?? []) if (lines[r.n]) out[r.n] = toClassification(r, lines[r.n]);
  return out;
}

/** Collects lines for a short window and reads them together. */
export class LineBatcher {
  private queue: { line: LineToRead; done: (c: Classification | null) => void }[] = [];
  private timer?: NodeJS.Timeout;
  constructor(private windowMs = 700) {}

  read(line: LineToRead): Promise<Classification | null> {
    if (!line.text.replace(/…/g, "").trim()) return Promise.resolve(null);
    return new Promise((done) => {
      this.queue.push({ line, done });
      this.timer ??= setTimeout(() => void this.flush(), this.windowMs);
    });
  }

  private async flush() {
    this.timer = undefined;
    const batch = this.queue.splice(0, 30);
    if (this.queue.length) this.timer = setTimeout(() => void this.flush(), this.windowMs);
    const results = await classifyBatch(batch.map((b) => b.line)).catch(() => []);
    batch.forEach((b, i) => b.done(results[i] ?? null));
  }
}
