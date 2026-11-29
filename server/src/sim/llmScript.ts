import { needText, type Place, type SwarmRequest } from "@swarm/shared";
import { geminiJson } from "../llm/gemini";
import type { Style } from "./phrases";
import type { TruthKind } from "./receptionist";

/**
 * The Gemini front desk (only when GEMINI_API_KEY is set). ONE request writes every simulated desk's
 * side of its call for a search: the main answer, a "please hold", a transfer, a question back, the
 * yes-or-no reply, the contact name and the reply to "please keep it". Each desk gets its own hidden
 * outcome, language and mood, so no two searches sound alike. The calling agent never sees the
 * outcome: a separate request reads the words back (see classify/llm.ts).
 * Without a key, or if Gemini is slow, the offline phrase bank in phrases.ts writes the lines instead.
 */

export const SLOTS = ["main", "hold", "transfer", "afterTransfer", "question", "yesno", "contact", "holdBed"] as const;
export type Slot = (typeof SLOTS)[number];
export type Script = Partial<Record<Slot, string>>;

export interface ScriptPlan {
  place: Place;
  kind: TruthKind;
  hours: number;
  contact?: string;
  stillThereLater: boolean;
  style: Style;
  mood: string;
  events: string[];
  question: "age" | "insurance" | "what";
}

const OUTCOME: Record<string, (p: ScriptPlan, item: string) => string> = {
  AVAILABLE: (_p, item) => `HAS ${item} right now. The main answer clearly says yes, it is there now.`,
  MAYBE: (p) => `has none now, but may have in about ${p.hours} hour${p.hours > 1 ? "s" : ""} (say the time).`,
  DIFFERENT_BED: () => "does NOT have exactly what was asked, but offers something specific and similar (for example an HDU or general ward bed instead of ICU, an ICU without ventilator, platelets instead of whole blood, a different brand or strength). Name what is offered.",
  FULL: () => "has NONE: full / out of stock. The main answer is a clear no.",
};

const STYLE: Record<Style, string> = {
  en: "Indian English, as spoken at a Bangalore front desk.",
  hi: "Hinglish: Hindi mixed with English inside sentences, written in Latin letters.",
  kn: "Kannada mixed with English inside sentences, written in Latin letters.",
};

const SYSTEM = `You write dialogue for SIMULATED front desks (hospitals, pharmacies, blood banks) in Bangalore, for a demo of an emergency finder. No real place is being called. An AI assistant phones each desk for a patient's family.
For every desk you get its hidden outcome, language style, mood and the events on this call. Write that desk's lines so they are true to the outcome.
Rules:
- Short, natural phone speech: 3 to 22 words per line. No stage directions, quotes or emojis.
- Every desk must sound different: vary wording, sentence shape, greetings and fillers. Never reuse a sentence across desks.
- Follow the language style exactly. Romanised Hindi/Kannada must be readable Latin text.
- "main": the answer to "Do you have <item> available right now?". It may start with a short greeting.
- "hold": asks the caller to hold while they check. "transfer": says they are transferring to the right desk. "afterTransfer": the new person picks up and greets, with no answer yet.
- "question": ONE question back to the caller, about the topic given. End with a question mark.
- "yesno": reply to "Is it there now, yes or no?", consistent with the outcome, very short.
- "contact": reply to "Who should the family ask for?". If a contact is given, use that exact name; otherwise say to just come to the front desk without naming anyone.
- "holdBed": reply to "A patient is on the way, please keep it for us.", following the holdBed rule.
- Lines for events that do not happen on this call are an empty string.`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    desks: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { id: { type: "STRING" }, ...Object.fromEntries(SLOTS.map((s) => [s, { type: "STRING" }])) }, required: ["id", ...SLOTS] },
    },
  },
  required: ["desks"],
};

export async function writeScripts(request: SwarmRequest, plans: ScriptPlan[]): Promise<Map<string, Script> | null> {
  if (!plans.length) return null;
  const item = needText(request.need, "en", request.needDetail);
  const desks = plans.map((p) => ({
    id: p.place.id,
    desk: `${p.place.name} (${p.place.kind.replace("_", " ")})`,
    outcome: (OUTCOME[p.kind] ?? OUTCOME.FULL)(p, item),
    languageStyle: STYLE[p.style],
    mood: p.mood,
    events: p.events.length ? p.events.join(", ") : "none",
    questionTopic: p.question === "age" ? "the patient's age" : p.question === "insurance" ? "insurance or payment" : "what happened to the patient",
    contact: p.contact ?? null,
    holdBed: p.kind === "AVAILABLE" ? (p.stillThereLater ? "Agree to keep it for them." : "Say it was just given to someone else.") : "Say there is none, so it cannot be kept.",
  }));
  const prompt = `Requested: ${item}. Patient: ${request.condition ?? "critical patient"}${request.patientAge ? `, ${request.patientAge} years old` : ""}.
Write lines for each of these ${desks.length} desks:
${JSON.stringify(desks)}`;
  const answer = await geminiJson<{ desks: ({ id: string } & Record<Slot, string>)[] }>(SYSTEM, prompt, { schema: SCHEMA, temperature: 1, timeoutMs: 20_000, seed: request.seed });
  if (!answer?.desks?.length) return null;
  const out = new Map<string, Script>();
  for (const d of answer.desks) {
    if (!d?.id || !d.main?.trim()) continue;
    const script: Script = {};
    for (const s of SLOTS) {
      const line = String(d[s] ?? "").replace(/\s+/g, " ").trim();
      if (line) script[s] = line.slice(0, 220);
    }
    out.set(d.id, script);
  }
  return out.size ? out : null;
}
