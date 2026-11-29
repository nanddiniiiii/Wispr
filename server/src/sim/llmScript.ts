import { needText, type Place, type SwarmRequest } from "@swarm/shared";
import { geminiJson } from "../llm/gemini";
import { SLOTS, type CallPlan, type ReplyBook } from "./receptionist";

/**
 * The LLM receptionist. ONE Gemini request writes every hospital's side of its call for this search:
 * the answer to "is a bed free?", any "please hold" / transfer / question back, the reply to the
 * yes-or-no re-ask, the contact name, and the reply to "please keep the bed". Each hospital gets its
 * own hidden outcome, language style, mood and events, so replies are phrased differently every time.
 * The calling agent never sees the outcome; a separate classification step reads only the words.
 */

const OUTCOME: Record<string, (p: CallPlan) => string> = {
  AVAILABLE: () => "HAS the requested bed free right now. The main answer must clearly say yes, one is free now.",
  LATER: (p) => `has NO free bed now, but one may free up in about ${p.truth.hours} hour${p.truth.hours > 1 ? "s" : ""} (say the time).`,
  DIFFERENT_BED: () => "does NOT have the requested bed type, but offers a specific different bed (for example an HDU bed, a general ward bed, an ICU bed without ventilator, or an adult ICU bed instead of NICU). Name what is offered.",
  UNSURE: () => "is vague and cannot confirm either way (for example the in-charge is on rounds). Never a clear yes or no.",
  FULL: () => "is FULL: no bed of that type. The main answer is a clear no.",
};

const STYLE: Record<string, string> = {
  en: "Indian English, as spoken at a Bangalore hospital front desk.",
  "mix-hi": "Hinglish: mix Hindi and English inside sentences, written in Latin letters.",
  "mix-kn": "Kannada mixed with English inside sentences, written in Latin letters.",
  hi: "ONLY Hindi (romanised, Latin letters). No English sentences; English medical words like ICU, bed, ventilator are fine.",
  kn: "ONLY Kannada (romanised, Latin letters). No English sentences; English medical words like ICU, bed, ventilator are fine.",
};

const SYSTEM = `You write dialogue for SIMULATED hospital front-desk receptionists in Bangalore, for a hackathon demo of an emergency ICU-bed finder. The hospitals are fictional. An AI assistant phones each desk on behalf of a patient's family.
For every hospital you get its hidden outcome, language style, mood and the events on this call. Write that receptionist's lines so they are true to the outcome.
Rules:
- Short, natural phone speech: 3 to 22 words per line. No stage directions, no quotes, no emojis.
- Every hospital must sound different: vary wording, sentence shape, greetings and fillers. Never reuse a sentence across hospitals.
- Follow the language style exactly. Romanised Hindi/Kannada must be readable Latin text.
- "main": the answer to "Do you have <bed> available right now?" It may start with a short greeting. If mentionContactInMain is true and a contact is given, also say to ask for that contact by name.
- "hold": asks the caller to hold or wait while they check. "transfer": says they are transferring to the right desk or the in-charge. "afterTransfer": the new person picks up and greets, with no answer yet.
- "question": asks the caller ONE question back, about: QUESTION_TOPIC. End with a question mark.
- "yesno": reply to "Is <bed> free now, yes or no?", consistent with the outcome, very short.
- "contact": reply to "Who should the family ask for?". If a contact is given, use that exact name (for example "Dr. Shah"); otherwise say to just come to the front desk without naming anyone.
- "holdBed": reply to "A patient is on the way, please keep the bed." HOLD_BED_RULE
- Lines for events that do not happen on this call can be an empty string.`;

const holdRule = (p: CallPlan) =>
  p.truth.kind === "AVAILABLE"
    ? p.truth.stillThereLater
      ? "Agree to keep the bed for them."
      : "Say the bed was just given to another patient."
    : "Say there is still no free bed, so it cannot be kept.";

interface ScriptAnswer {
  hospitals: ({ id: string } & Record<(typeof SLOTS)[number], string>)[];
}

const lineProps = Object.fromEntries(SLOTS.map((s) => [s, { type: "STRING" }]));
const SCHEMA = {
  type: "OBJECT",
  properties: {
    hospitals: {
      type: "ARRAY",
      items: { type: "OBJECT", properties: { id: { type: "STRING" }, ...lineProps }, required: ["id", ...SLOTS] },
    },
  },
  required: ["hospitals"],
};

export async function writeScripts(
  request: SwarmRequest,
  calls: { place: Place; plan: CallPlan }[],
): Promise<Map<string, ReplyBook> | null> {
  const bed = needText(request.need, "en");
  const items = calls.map(({ place, plan }) => ({
    id: place.id,
    hospital: place.name,
    outcome: plan.truth.kind === "BUSY" || plan.truth.kind === "NO_ANSWER" ? OUTCOME.FULL(plan) : OUTCOME[plan.truth.kind](plan),
    languageStyle: STYLE[plan.style],
    mood: plan.mood,
    events: plan.events.length ? plan.events.join(", ") : "none",
    questionTopic: plan.question === "age" ? "the patient's age" : plan.question === "insurance" ? "insurance or payment" : "what happened to the patient",
    contact: plan.truth.contact ?? null,
    mentionContactInMain: plan.contactInMain,
    holdBed: holdRule(plan),
  }));
  const prompt = `Requested bed: ${bed}. Patient: ${request.condition ?? "critical patient"}${request.patientAge ? `, ${request.patientAge} years old` : ""}.
Write lines for each of these ${items.length} hospitals (QUESTION_TOPIC = its questionTopic, HOLD_BED_RULE = its holdBed):
${JSON.stringify(items, null, 1)}`;
  const answer = await geminiJson<ScriptAnswer>(SYSTEM, prompt, {
    schema: SCHEMA,
    temperature: 1.0,
    timeoutMs: 25_000,
    seed: request.seed,
  });
  if (!answer?.hospitals?.length) return null;
  const out = new Map<string, ReplyBook>();
  for (const h of answer.hospitals) {
    if (!h?.id || !h.main?.trim()) continue;
    const book = {} as ReplyBook;
    for (const s of SLOTS) book[s] = String(h[s] ?? "").replace(/\s+/g, " ").trim();
    out.set(h.id, book);
  }
  return out.size ? out : null;
}
