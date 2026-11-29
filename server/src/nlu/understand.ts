import { NEED_KINDS, type Lang, type NeedKind } from "@swarm/shared";
import { geminiJson } from "../llm/gemini";
import { understandRules, type Command, type Understanding } from "./extract";

/**
 * Understanding one thing the family said. The rules always run first (and are all there is without a
 * key). Gemini is asked only when the rules miss the need or the place in a real sentence, and its
 * answer only FILLS what the rules left empty. The rules keep the last word on safety:
 *  - below 0.6 speech confidence nothing is guessed (that flag comes from the recogniser),
 *  - an emergency heard by either side counts,
 *  - commands, corrections and the medicine / blood group the rules found are never overridden.
 */

const SYSTEM = `You read what a stressed family member said to an emergency finder in Bangalore that phones hospitals, pharmacies and blood banks. Speech may be Indian English, Hindi or Kannada, often mixed in one sentence, in Latin or native script, with mis-heard words.
Return JSON only. Fields:
- need: "ICU", "ICU_VENTILATOR" (ICU with ventilator / breathing support), "NICU" (newborn / baby ICU), "ER" (emergency room bed), "OXYGEN" (oxygen cylinder or concentrator), "BLOOD", "MEDICINE", or null if they did not say what they need.
- detail: for BLOOD the group like "O-", "AB+"; for MEDICINE the medicine name in English (e.g. "insulin", "antivenom", "Remdesivir"); else null.
- place: the area, street or landmark in Bangalore they named, in Latin letters as a map search would need it (e.g. "Malleshwaram", "Manyata Tech Park"), or null. If they correct themselves, the new one.
- nearMe: true if they mean their current location ("near me", "mere paas", "nanna hattira").
- condition: 2-4 English words for the patient that fit "A ___ is on the way", e.g. "heart patient", "stroke patient", "accident patient", "newborn baby"; or null.
- patientAge: number or null (0 for a baby under one year).
- emergency: true ONLY if the patient is not breathing, unconscious, has no pulse, or collapsed.
- govtOnly: true if they want a government hospital or free treatment, or mention an Ayushman Bharat card.
- language: the language they mostly used: "en", "hi" or "kn".`;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    need: { type: "STRING", enum: NEED_KINDS, nullable: true },
    detail: { type: "STRING", nullable: true },
    place: { type: "STRING", nullable: true },
    nearMe: { type: "BOOLEAN" },
    condition: { type: "STRING", nullable: true },
    patientAge: { type: "INTEGER", nullable: true },
    emergency: { type: "BOOLEAN" },
    govtOnly: { type: "BOOLEAN" },
    language: { type: "STRING", enum: ["en", "hi", "kn"] },
  },
  required: ["need", "place", "nearMe", "emergency", "language"],
};

interface LlmUnderstanding {
  need: NeedKind | null;
  detail?: string | null;
  place: string | null;
  nearMe: boolean;
  condition?: string | null;
  patientAge?: number | null;
  emergency: boolean;
  govtOnly?: boolean;
  language: Lang;
}

/** Only pay for Gemini when the rules can't settle it (free-tier keys allow few requests). */
function worthAsking(text: string, rules: Understanding): boolean {
  const words = text.trim().split(/\s+/).length;
  if (words < 4) return false; // "Whitefield", "yes", "call the first one"
  if (rules.command && rules.command !== "CARD") return false;
  const hasPlace = Boolean(rules.areaId || rules.placeText || rules.nearMe);
  return !rules.need || !hasPlace || (rules.need === "MEDICINE" && !rules.needDetail);
}

const BLOOD = /^(A|B|AB|O)[+-]$/;
const oneLine = (s?: string | null, max = 60) => (s ?? "").replace(/\s+/g, " ").trim().slice(0, max) || undefined;

export async function understand(text: string, confidence: number, expect?: "area" | "medicine" | "need"): Promise<Understanding> {
  const rules = understandRules(text, confidence, expect);
  if (rules.lowConfidence || !worthAsking(text, rules)) return rules;
  const llm = await geminiJson<LlmUnderstanding>(SYSTEM, `They said: ${JSON.stringify(text)}`, { schema: SCHEMA, temperature: 0, timeoutMs: 9000 });
  if (!llm) return rules;

  const need = rules.need ?? (llm.need && NEED_KINDS.includes(llm.need) ? llm.need : undefined);
  let needDetail = rules.needDetail;
  if (!needDetail && need === llm.need) {
    const d = oneLine(llm.detail, 40);
    if (need === "BLOOD" && d && BLOOD.test(d.toUpperCase())) needDetail = d.toUpperCase();
    if (need === "MEDICINE" && d) needDetail = d.toLowerCase();
  }
  const hasPlace = Boolean(rules.areaId || rules.placeText);
  const placeText = hasPlace ? rules.placeText : oneLine(llm.place);
  return {
    ...rules,
    need: rules.patientAge === 0 && (need === "ICU" || need === "ICU_VENTILATOR") ? "NICU" : need,
    needDetail,
    placeText,
    nearMe: !hasPlace && !placeText && (rules.nearMe || llm.nearMe),
    condition: rules.condition ?? oneLine(llm.condition, 40)?.toLowerCase().replace(/^(a|an)\s+/, ""),
    patientAge: rules.patientAge ?? (llm.patientAge != null && llm.patientAge >= 0 && llm.patientAge < 120 ? llm.patientAge : undefined),
    emergency: rules.emergency || llm.emergency,
    govtOnly: rules.govtOnly || Boolean(llm.govtOnly),
    lang: rules.lang !== "en" ? rules.lang : (llm.language ?? rules.lang),
    source: "llm",
  };
}

export type { Command };
