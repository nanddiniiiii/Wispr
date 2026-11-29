import { AREAS, NEEDS, type Lang, type NeedKind } from "@swarm/shared";
import { geminiJson } from "../llm/gemini";
import { areaScore, understandRules, type Command, type Understanding } from "./extract";

/**
 * Understanding one thing the family said: Gemini returns JSON (bed type, area, condition, commands,
 * emergency), checked against the rules. The rules keep the last word on safety:
 *  - below 0.6 speech confidence nothing is guessed (lowConfidence comes from the recogniser, not the LLM),
 *  - an emergency heard by either side counts,
 *  - areas must be one of the eight in the list.
 */

const SYSTEM = `You read what a stressed family member said to an emergency ICU-bed finder in Bangalore. Speech may be Indian English, Hindi or Kannada, often mixed in one sentence, in Latin or native script, with mis-heard words.
Return JSON only. Fields:
- bedType: "ICU", "ICU_VENTILATOR" (ICU with a ventilator / breathing support), "NICU" (newborn / baby ICU), or null if no bed type is said.
- areaId: one of ${AREAS.map((a) => `"${a.id}" (${a.name})`).join(", ")}, matching spoken or mis-spelt names ("Vaitfield" is whitefield, "e city" is ecity), or null. If they correct themselves ("not Whitefield, Marathahalli"), areaId is the new one.
- rejectedAreaId: the area they said is wrong, or null.
- mentionedPlace: a place they named that is NOT one of those areas, or null.
- nearMe: true if they mean their current location ("near me", "mere paas", "nanna hattira").
- condition: 2-4 English words for the patient that fit "A ___ is on the way", e.g. "heart patient", "stroke patient", "accident patient", "newborn baby"; or null.
- patientAge: number or null.
- emergency: true ONLY if the patient is not breathing, unconscious, has no pulse, or collapsed.
- command: "STOP" (stop/cancel), "CALL_FIRST", "CALL_NUMBER" (call the second/third), "DIRECTIONS", "WIDER" (search a bigger area), "YES", "NO", "REPEAT", or null.
- optionIndex: 0, 1 or 2 for call the first/second/third one, else null.
- language: the language they mostly used: "en", "hi" or "kn".`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    bedType: { type: "STRING", enum: NEEDS, nullable: true },
    areaId: { type: "STRING", enum: AREAS.map((a) => a.id), nullable: true },
    rejectedAreaId: { type: "STRING", enum: AREAS.map((a) => a.id), nullable: true },
    mentionedPlace: { type: "STRING", nullable: true },
    nearMe: { type: "BOOLEAN" },
    condition: { type: "STRING", nullable: true },
    patientAge: { type: "INTEGER", nullable: true },
    emergency: { type: "BOOLEAN" },
    command: { type: "STRING", enum: ["STOP", "CALL_FIRST", "CALL_NUMBER", "DIRECTIONS", "WIDER", "YES", "NO", "REPEAT"], nullable: true },
    optionIndex: { type: "INTEGER", nullable: true },
    language: { type: "STRING", enum: ["en", "hi", "kn"] },
  },
  required: ["bedType", "areaId", "nearMe", "emergency", "command", "language"],
};

interface LlmUnderstanding {
  bedType: NeedKind | null;
  areaId: string | null;
  rejectedAreaId?: string | null;
  mentionedPlace?: string | null;
  nearMe: boolean;
  condition?: string | null;
  patientAge?: number | null;
  emergency: boolean;
  command: Command | null;
  optionIndex?: number | null;
  language: Lang;
}

const SPECIFIC: NeedKind[] = ["NICU", "ICU_VENTILATOR"];

/** Only pay for Gemini when the rules can't settle it (free-tier keys allow few requests). */
function worthAsking(text: string, rules: Understanding, ctx: string): boolean {
  if (ctx === "swarm") return Boolean(rules.areaId || rules.need); // listening for "stop" during calls
  const words = text.trim().split(/\s+/).length;
  if (rules.command && !rules.areaId && !rules.need && words <= 5) return false; // "call the first one", "yes", "stop"
  if (words <= 2 && (rules.areaId || rules.command)) return false; // "Whitefield", "no"
  return true;
}

export async function understand(text: string, confidence: number, ctx = "request"): Promise<Understanding> {
  const rules = understandRules(text, confidence);
  if (!worthAsking(text, rules, ctx)) return rules;
  const llm = await geminiJson<LlmUnderstanding>(SYSTEM, `They said (speech confidence ${confidence.toFixed(2)}): ${JSON.stringify(text)}`, {
    schema: SCHEMA,
    temperature: 0,
    timeoutMs: 6000,
  });
  if (!llm) return rules;
  const validArea = (id?: string | null) => (id && AREAS.some((a) => a.id === id) ? id : undefined);

  // Bed type: the more specific of the two readings ("ventilator" heard by the rules wins over a plain ICU).
  let need = (llm.bedType && NEEDS.includes(llm.bedType) ? llm.bedType : undefined) ?? rules.need;
  if (rules.need && SPECIFIC.includes(rules.need) && need === "ICU") need = rules.need;

  // Area: a clear match in the words wins; otherwise the LLM's reading of a mis-heard name.
  const llmArea = validArea(llm.areaId);
  const areaId = rules.areaId && areaScore(text, rules.areaId) >= 0.85 ? rules.areaId : (llmArea ?? rules.areaId);
  const rejectedAreaId = rules.rejectedAreaId ?? validArea(llm.rejectedAreaId);
  const command = rules.command ?? llm.command ?? undefined;
  const condition = llm.condition?.trim() ? llm.condition.trim().toLowerCase().replace(/^(a|an)\s+/, "").slice(0, 40) : rules.condition;

  return {
    ...rules,
    need,
    areaId: areaId === rejectedAreaId ? undefined : areaId,
    rejectedAreaId,
    unknownPlace: areaId ? undefined : (rules.unknownPlace ?? (llm.mentionedPlace?.trim() || undefined)),
    nearMe: !areaId && (rules.nearMe || llm.nearMe),
    condition,
    patientAge: rules.patientAge ?? (llm.patientAge && llm.patientAge > 0 && llm.patientAge < 120 ? llm.patientAge : undefined),
    emergency: rules.emergency || llm.emergency,
    command,
    optionIndex: rules.optionIndex ?? (llm.optionIndex ?? undefined),
    lang: llm.language ?? rules.lang,
    source: "llm+rules",
  };
}
