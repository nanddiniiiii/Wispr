import { needText, type NeedKind } from "@swarm/shared";
import { geminiJson } from "../llm/gemini";
import type { Classification, Expect, ReplyIntent } from "./classifier";

/**
 * The calling agent's "ear": Gemini reads hospital lines and returns what each one means, as JSON.
 * It is a SEPARATE request from the one that wrote the lines and is never told the hidden outcome:
 * it only sees the words, the recogniser confidence, and what the agent had just asked.
 */

const SYSTEM = `You are the listening half of an AI assistant that phones hospital front desks in Bangalore to find a bed for a patient's family. Lines may be Indian English, Hinglish, Kannada-English, Hindi or Kannada (romanised or native script). Some lines are garbled: "…" marks words lost on a bad phone line, and low confidence means the line was hard to hear.
For each line, decide what the receptionist meant, given what the assistant had just asked ("asked"):
- AVAILABLE: clearly confirms the REQUESTED bed type is free right now. Be strict: only a clear, complete yes. Never for a garbled or low-confidence line, never if it also says no, taken, full, or later.
- MAYBE_LATER: not now, but maybe later; give "hours" if a number of hours is said.
- DIFFERENT_BED: no requested bed, but offers a different bed type; "note" says what (max 8 words).
- UNSURE: vague, cannot confirm either way.
- FULL: no bed / not available / full / already taken / cannot keep it.
- HOLD: asks to wait or hold while checking. TRANSFER: transferring the call. GREETING: only a greeting, no answer yet.
- QUESTION: asks the caller something; "question" is age, insurance or what (what happened / other).
- CONTACT: names a person to ask for; "contact" is that name exactly as said (e.g. "Dr. Shah", "Sister Mary"), else null.
- UNCLEAR: cannot tell (too many words missing, or mixed signals).
When asked is CONTACT, use CONTACT or UNCLEAR. When asked is HOLD_BED ("please keep the bed"), use AVAILABLE only if they agree to keep or reserve it; FULL if it is gone or there is none; else UNCLEAR.
Always fill "contact" if any line names a person to ask for.`;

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
}

export const lineKey = (l: Pick<LineToRead, "text" | "expect">) => `${l.expect}|${l.text}`;

function toClassification(r: LlmResult, line: LineToRead): Classification {
  const hours = r.hours && r.hours > 0 && r.hours < 48 ? r.hours : undefined;
  // Only keep a contact name that is really in the words (no invented names).
  const surname = r.contact?.trim().split(/\s+/).pop()?.toLowerCase();
  const contact = r.contact && surname && line.text.toLowerCase().includes(surname) ? r.contact.trim() : undefined;
  const base = { certainty: 0.85, source: "llm" as const, contact };
  const map: Record<string, () => Classification> = {
    AVAILABLE: () => ({ ...base, intent: "AVAILABLE" }),
    MAYBE_LATER: () => ({ ...base, intent: "MAYBE", hours, note: hours ? `May have it in about ${hours} hour${hours > 1 ? "s" : ""}` : "May have it later" }),
    DIFFERENT_BED: () => ({ ...base, intent: "DIFFERENT_BED", note: r.note?.trim() || "Has something similar, not exactly this" }),
    UNSURE: () => ({ ...base, intent: "UNCLEAR", note: "Not sure, call to confirm" }),
    FULL: () => ({ ...base, intent: "FULL" }),
    HOLD: () => ({ ...base, intent: "HOLD" }),
    TRANSFER: () => ({ ...base, intent: "TRANSFER" }),
    GREETING: () => ({ ...base, intent: "GREETING" }),
    QUESTION: () => ({ ...base, intent: "QUESTION", question: r.question ?? "what" }),
    CONTACT: () => (contact ? { ...base, intent: "CONTACT" } : { ...base, intent: "UNCLEAR", note: "No contact name given" }),
    UNCLEAR: () => ({ ...base, intent: "UNCLEAR", certainty: 0.3, note: "Couldn't make out the reply" }),
  };
  return (map[r.intent] ?? map.UNCLEAR)();
}

/** Read many lines in ONE request. Returns a map from lineKey to classification (missing = use rules). */
export async function classifyBatch(lines: LineToRead[], seed?: number): Promise<Map<string, Classification>> {
  const out = new Map<string, Classification>();
  const unique = [...new Map(lines.map((l) => [lineKey(l), l])).values()].filter((l) => l.text.replace(/…/g, "").trim());
  if (!unique.length) return out;
  const prompt = unique
    .map((l, i) => JSON.stringify({ n: i, requestedBed: needText(l.need, "en"), asked: l.expect, confidence: l.confidence, line: l.text }))
    .join("\n");
  const answer = await geminiJson<{ results: LlmResult[] }>(SYSTEM, `Classify each line:\n${prompt}`, { schema: SCHEMA, temperature: 0, timeoutMs: 25_000, seed });
  for (const r of answer?.results ?? []) {
    const line = unique[r.n];
    if (line) out.set(lineKey(line), toClassification(r, line));
  }
  return out;
}

/** Read one line (a human at a desk page). */
export async function classifyOne(line: LineToRead): Promise<Classification | null> {
  const m = await classifyBatch([line]);
  return m.get(lineKey(line)) ?? null;
}

export type { ReplyIntent };
