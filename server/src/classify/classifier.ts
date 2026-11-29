import type { NeedKind } from "@swarm/shared";
import { toLatin } from "../nlu/translit";

/**
 * Reads ONE hospital reply (as speech-to-text would give it) and decides what it means.
 * It never sees the simulator's hidden truth: only the words and the recogniser's confidence.
 */
export type ReplyIntent =
  | "AVAILABLE"
  | "MAYBE"
  | "FULL"
  | "DIFFERENT_BED"
  | "HOLD"
  | "TRANSFER"
  | "QUESTION"
  | "GREETING"
  | "CONTACT"
  | "UNCLEAR";

export type Expect = "MAIN" | "CONTACT" | "YESNO" | "HOLD_BED";

export interface Classification {
  intent: ReplyIntent;
  contact?: string;
  hours?: number;
  question?: "age" | "insurance" | "what";
  note?: string;
  /** How sure the classifier is (0..1). */
  certainty: number;
  source: "rules" | "llm";
}

const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ek: 1, do: 2, teen: 3, char: 4, ondu: 1, eradu: 2, mooru: 3, naalku: 4 };

const NEG_PHRASES =
  /\b(not available|unavailable|no beds?|no icu|no nicu|no vacancy|no space|packed|nothing free|not free|fully occupied|occupied|all full|completely full|is full|are full|full aagide|full hai|nahi hai|nahin hai|khaali nahi|jagah nahi|illa|bed illa|not right now|not now|not yet|no, full|full|got taken|taken|given to another|chala gaya|de diya|hogide|not possible|no longer|not anymore|is gone|it s gone|already gone|still no|don t have|dont have|do not have|nothing)\b/g;
/** Small words that undo a "yes": "Available? No, sorry." */
const WEAK_NEG = /\b(no|nope|not|sorry|nahi|nahin|but)\b/;
/** Clear signs it is available (a bare "yes" is not enough unless we asked a yes/no question). */
const POS =
  /\b(available|free|vacant|khaali hai|khali hai|ide|we have (one|a|an|exactly one|1)|there is one|one .{0,25}(bed|icu).{0,12}(hai|ide|free|available|vacant)|we ve got|we have got|got (one|a) .{0,20}bed|bed open|send the patient|send him|send her|come quickly|bring the patient|aa jaiye|banni|reserved|hold it|hold the bed|hold the bed for|we ll hold|we will hold|keep the bed|keep it|we will keep|we ll keep|in stock|stock mein hai|stock ide|available hai|is there|it s there|collect it|le jaiye|tagondu|rakh rahe|hold kar diya|hold maadtivi|reserve maadidivi)\b/;
const YES_WORD = /^(yes|yeah|haan|haa|haudu|ji haan)\b/;
const TIME = /\b(\d+|one|two|three|four|five|six|ek|do|teen|char|ondu|eradu|mooru|naalku)\s*(hours?|hrs?|ghante|ghanta|gante)\b/;
const LATER = /\b(later|tonight|evening|by evening|call back|discharge|discharged|might|may free|baad|aamele|nodona|sanje|shaam|try again)\b/;
/** Vague: neither yes nor no ("the in-charge is on rounds, I can't say"). */
const UNSURE = /\b(not sure|can t say|cannot say|can not say|don t know|dont know|no idea|maybe maybe not|pakka nahi|pata nahi|gottilla|heloke aagalla|cannot confirm|can t confirm)\b/;
const OTHER_BED = /\b(different one|different bed|hdu|general ward|ward bed|adult icu|without ventilator|no ventilator|ventilator nahi|ventilator illa|ventilator khaali nahi|only a normal icu|normal icu|sirf icu|icu maatra|maatra ide|sirf hdu|doosra bed|bere bed|concentrator|portable cylinder|only platelets|different group|doosra group|bere group|substitute|different strength|observation bed|bere maatra|sirf doosra)\b/;
const HOLD = /\b(hold|one minute|ek minute|1 minute|ondu nimisha|wait|line pe rahiye|let me check|check maadteeni|check karti)\b/;
const TRANSFER = /\b(transfer|put you through|connecting you|right desk|sahi desk|sari desk|connect karti|connect maadteeni|desk ge|desk pe)\b/;
const QUESTION_AGE = /\b(age|how old|umar|eshtu)\b/;
const QUESTION_INS = /\b(insurance|cash|payment)\b/;
const GREETING = /\b(hello|haan|yes|tell me|boliye|heli|go ahead|icu desk here|icu here|in charge here|maatadtidini|bol rahe)\b/;

/** Does the reply contain a "no" (used to veto an LLM "available"). */
export function hasNegation(spoken: string): boolean {
  const t = toLatin(spoken).toLowerCase().replace(/[^\p{L}\p{N}\s?.]/gu, " ").replace(/\s+/g, " ");
  NEG_PHRASES.lastIndex = 0;
  const hit = NEG_PHRASES.test(t);
  NEG_PHRASES.lastIndex = 0;
  return hit || /\b(no|not|nahi|nahin|illa)\b/.test(t);
}

export function findContact(raw: string): string | undefined {
  const m = raw.match(/\b(Dr\.?|Doctor|Sister)\s+([A-Z][a-z]+)/);
  if (m) return `${m[1] === "Sister" ? "Sister" : "Dr."} ${m[2]}`;
  const desk = raw.match(/\b([A-Z][a-z]+) at (the )?(front desk|reception|desk)\b/);
  if (desk) return `${desk[1]} at ${desk[2] ?? ""}${desk[3]}`;
  return undefined;
}

function hoursOf(t: string): number | undefined {
  const m = t.match(TIME);
  if (!m) return undefined;
  return Number(m[1]) || NUM[m[1]];
}

export function classifyRules(spoken: string, confidence: number, ctx: { expect: Expect; need: NeedKind }): Classification {
  // A real front desk answering in Hindi/Kannada script (desk mode) becomes Latin first.
  const raw = toLatin(spoken);
  const text = raw.replace(/…/g, " ").toLowerCase().replace(/[^\p{L}\p{N}\s?.]/gu, " ").replace(/\s+/g, " ").trim();
  const contact = findContact(raw);
  const words = text.split(" ").filter((w) => w.length > 0);
  const shaky = confidence < 0.6 || raw.includes("…");

  if (ctx.expect === "CONTACT") {
    if (contact) return { intent: "CONTACT", contact, certainty: shaky ? 0.6 : 0.95, source: "rules" };
    return { intent: "UNCLEAR", certainty: 0.5, note: "No contact name given", source: "rules" };
  }

  // Pull out negative phrases first so "not available" doesn't count as "available".
  const negHits = text.match(NEG_PHRASES) ?? [];
  const textNoNeg = text.replace(NEG_PHRASES, " ");
  const pos = POS.test(textNoNeg) || (ctx.expect === "YESNO" && YES_WORD.test(textNoNeg));
  // Weak negatives only count against an otherwise positive reply (not in "no ventilator" style answers).
  const neg = negHits.length > 0 || (pos && WEAK_NEG.test(textNoNeg));
  const time = TIME.test(text) || LATER.test(text);
  const otherBed = OTHER_BED.test(text) || (ctx.need === "ICU_VENTILATOR" && /\bventilator\b/.test(text) && neg && /\bicu\b/.test(text));
  const isQuestion = raw.trim().endsWith("?") || /\b(kya|eshtu|ideya|enaaytu)\b/.test(text) && raw.includes("?");

  if (ctx.expect === "HOLD_BED") {
    if (pos && !neg && !shaky) return { intent: "AVAILABLE", certainty: 0.9, source: "rules" };
    if (neg || /\b(taken|given to another|chala gaya|de diya|kisi aur|hogide|kottbittvi)\b/.test(text)) return { intent: "FULL", certainty: 0.85, source: "rules" };
    return { intent: "UNCLEAR", certainty: 0.4, source: "rules" };
  }

  if (isQuestion) {
    const question = QUESTION_AGE.test(text) ? "age" : QUESTION_INS.test(text) ? "insurance" : "what";
    return { intent: "QUESTION", question, certainty: 0.85, source: "rules" };
  }

  // A wait/transfer with no answer content yet.
  if (!pos && !neg && !time && !otherBed) {
    if (TRANSFER.test(text)) return { intent: "TRANSFER", certainty: 0.85, source: "rules" };
    if (HOLD.test(text)) return { intent: "HOLD", certainty: 0.85, source: "rules" };
    if (GREETING.test(text) && words.length <= 7 && !shaky) return { intent: "GREETING", certainty: 0.6, source: "rules" };
    return { intent: "UNCLEAR", certainty: 0.3, note: "Couldn't make out the reply", source: "rules" };
  }

  if (UNSURE.test(text) && !pos) {
    return { intent: "UNCLEAR", certainty: 0.5, note: "Not sure, call to confirm", source: "rules" };
  }

  if (otherBed && !time) {
    return { intent: "DIFFERENT_BED", note: describeOtherBed(text), certainty: shaky ? 0.5 : 0.8, contact, source: "rules" };
  }

  if (time) {
    const hours = hoursOf(text);
    return {
      intent: "MAYBE",
      hours,
      note: hours ? `May have it in about ${hours} hour${hours > 1 ? "s" : ""}` : "May have it later",
      certainty: shaky ? 0.5 : 0.8,
      source: "rules",
    };
  }

  if (pos && !neg) {
    // Never call a bed available on a shaky line: ask again instead.
    if (shaky) return { intent: "UNCLEAR", certainty: 0.45, note: "Sounded positive, but the line was bad", source: "rules" };
    return { intent: "AVAILABLE", contact, certainty: 0.9, source: "rules" };
  }

  if (neg && !pos) {
    // On a bad line, words like "later" may have been lost, so a shaky "no" is asked again too.
    if (shaky && ctx.expect !== "YESNO") return { intent: "UNCLEAR", certainty: 0.4, note: "Sounded negative, but the line was bad", source: "rules" };
    if (confidence < 0.4) return { intent: "UNCLEAR", certainty: 0.4, note: "Sounded negative, but the line was bad", source: "rules" };
    return { intent: "FULL", certainty: shaky ? 0.6 : 0.9, source: "rules" };
  }

  return { intent: "UNCLEAR", certainty: 0.35, note: "Mixed signals in the reply", source: "rules" };
}

function describeOtherBed(t: string): string {
  if (/hdu/.test(t)) return "Only an HDU bed free";
  if (/general ward|ward bed/.test(t)) return "Only a general ward bed free";
  if (/adult icu/.test(t)) return "Only an adult ICU bed free";
  if (/ventilator/.test(t)) return "ICU bed free, but no ventilator";
  if (/observation/.test(t)) return "Only an observation bed free";
  if (/concentrator/.test(t)) return "Only an oxygen concentrator, no cylinder";
  if (/portable/.test(t)) return "Only a small portable cylinder";
  if (/platelet/.test(t)) return "Only platelets, no whole blood";
  if (/group/.test(t)) return "Has a different blood group";
  if (/substitute|brand/.test(t)) return "Has a substitute brand";
  if (/strength/.test(t)) return "Has a different strength";
  return "Has something similar, not exactly this";
}
