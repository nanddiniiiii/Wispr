import { AREAS, type Area, type BedType, type Lang } from "@swarm/shared";
import { guessAreas, similarity } from "./fuzzy";
import { toLatin } from "./translit";

export type Command = "STOP" | "CALL_FIRST" | "CALL_NUMBER" | "DIRECTIONS" | "WIDER" | "SHARE" | "YES" | "NO" | "REPEAT";

export interface Understanding {
  bedType?: BedType;
  areaId?: string;
  /** Area mentioned but negated, e.g. "not Whitefield, Marathahalli" */
  rejectedAreaId?: string;
  condition?: string;
  patientAge?: number;
  emergency: boolean;
  command?: Command;
  /** For "call the second one" */
  optionIndex?: number;
  lang: Lang;
  /** True if the speech recogniser was unsure and nothing solid was found. */
  lowConfidence: boolean;
  areaGuesses: { id: string; name: string }[];
  source: "rules" | "llm";
}

const HINDI_WORDS = ["hai", "nahi", "chahiye", "mujhe", "mere", "pitaji", "papa", "jaldi", "abhi", "haan", "kahan", "aur", "ke", "ka", "ki", "paas", "ruko", "pehla", "saal", "behosh", "saans", "bhai", "maa", "bachcha"];
const KANNADA_WORDS = ["beku", "nanna", "appa", "amma", "illa", "ide", "haudu", "hattira", "bega", "eega", "beda", "modalane", "varsha", "maguvige", "usiru", "prajne", "nillisi", "daari", "doora", "aagide", "maadi", "swalpa"];

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s?]/gu, " ").replace(/\s+/g, " ").trim();
const has = (t: string, re: RegExp) => re.test(t);

export function detectLang(text: string): Lang {
  const words = norm(text).split(" ");
  const hi = words.filter((w) => HINDI_WORDS.includes(w)).length + (/[ऀ-ॿ]/.test(text) ? 3 : 0);
  const kn = words.filter((w) => KANNADA_WORDS.includes(w)).length + (/[ಀ-೿]/.test(text) ? 3 : 0);
  if (kn >= 2 && kn >= hi) return "kn";
  if (hi >= 2) return "hi";
  return "en";
}

interface Mention {
  area: Area;
  score: number;
  index: number;
}

/** Area mentions with their word position, best match per area. */
function findMentions(text: string): Mention[] {
  const words = norm(text).replace(/\?/g, "").split(" ").filter(Boolean);
  const best = new Map<string, Mention>();
  for (let size = 1; size <= 3; size++) {
    for (let i = 0; i + size <= words.length; i++) {
      const chunk = words.slice(i, i + size).join(" ");
      const glued = chunk.replace(/ /g, "");
      if (glued.length < 3) continue;
      for (const area of AREAS) {
        for (const c of [area.name.toLowerCase(), ...area.aliases]) {
          const cg = c.replace(/ /g, "");
          const s = Math.max(similarity(chunk, c), similarity(glued, cg));
          const needed = cg.length <= 4 ? 0.99 : 0.72;
          const prev = best.get(area.id);
          if (s >= needed && (!prev || s > prev.score)) best.set(area.id, { area, score: s, index: i });
        }
      }
    }
  }
  return [...best.values()].sort((a, b) => a.index - b.index);
}

function bedTypeOf(t: string): BedType | undefined {
  if (has(t, /\b(nicu|n i c u|newborn|new born|neonatal|premature|baby|infant|navjaat|maguvige|kandamma)\b/)) return "NICU";
  if (has(t, /\b(ventilator|venti|vent|breathing machine|life support|oxygen support)\b/)) return "ICU_VENTILATOR";
  if (has(t, /\b(icu|i c u|intensive|critical care|ccu|iccu)\b/)) return "ICU";
  return undefined;
}

function conditionOf(t: string): string | undefined {
  const map: [RegExp, string][] = [
    [/heart attack|cardiac|chest pain|dil ka daura|heart/, "heart patient"],
    [/stroke|paralysis|lakwa/, "stroke patient"],
    [/accident|injur|fracture|head injury|bleeding/, "accident patient"],
    [/dengue|platelet/, "dengue patient"],
    [/breath|asthma|saans|usiru/, "patient with breathing trouble"],
    [/burn/, "burns patient"],
    [/premature|newborn|baby|infant|maguvige/, "newborn baby"],
    [/covid|corona/, "COVID patient"],
    [/fever|bukhar|jwara/, "patient with high fever"],
    [/delivery|pregnan/, "pregnant patient"],
  ];
  for (const [re, label] of map) if (re.test(t)) return label;
  return undefined;
}

function commandOf(t: string): { command?: Command; optionIndex?: number } {
  // Includes romanised Hindi/Kannada and the output of transliterated native script.
  if (has(t, /^(stop|cancel|ruko|roko|ruk jao|band karo|bas karo|nillisi|nillisu|beda|wait stop)\b|\b(stop|cancel) (it|calls|calling|everything|search)\b|^stop$/)) return { command: "STOP" };
  const ord: [RegExp, number][] = [
    [/\b(first|1st|top|number one|pehla|pehle|pahala|pahla|pahale|pahle|modalane\w*|modala\w*)\b/, 0],
    [/\b(second|2nd|number two|doosra|dusra|dusara|dusare|eradane\w*)\b/, 1],
    [/\b(third|3rd|number three|teesra|tisara|tisare|moorane\w*|murane\w*)\b/, 2],
  ];
  if (has(t, /\b(call|book|phone|contact|reserve|hold|go with|choose|select|lagao|karo|kijie|maadi|kare)\b/)) {
    for (const [re, i] of ord) if (re.test(t)) return { command: i === 0 ? "CALL_FIRST" : "CALL_NUMBER", optionIndex: i };
  }
  if (has(t, /\b(direction|directions|route|map|navigate|how to go|rasta|raasta|rasta dikhao|daari|location)\b/)) return { command: "DIRECTIONS" };
  if (has(t, /\b(bigger|wider|more hospitals|further|farther|far away|expand|all hospitals|zyada|aur door|doora|whole city|bare ilake|bade ilake|bada ilaka|dodda|doddadu)\b/)) return { command: "WIDER" };
  if (has(t, /\b(share|whatsapp|send it|send this|forward|bhejo|kalisi)\b/)) return { command: "SHARE" };
  if (has(t, /\b(repeat|again|say that again|phir se|fir se|matte heli|matte|what did you say)\b/)) return { command: "REPEAT" };
  if (has(t, /^(yes|yeah|yep|yup|haan|han|ha|haudu|ok|okay|sure|please|go ahead|do it|correct|right|theek hai|thik hai|ji haan|sari)\b/)) return { command: "YES" };
  if (has(t, /^(no|nope|nahi|nahin|illa|beda|wrong|galat|not that)\b/)) return { command: "NO" };
  return {};
}

function areaGuessList(text: string, areaId: string | undefined, solid: boolean) {
  const guesses = guessAreas(text, 3);
  if (areaId) {
    const matched = AREAS.find((a) => a.id === areaId)!;
    return [matched, ...guesses.filter((g) => g.id !== areaId)].slice(0, 3).map((a) => ({ id: a.id, name: a.name }));
  }
  return solid || text.trim() ? guesses.map((a) => ({ id: a.id, name: a.name })) : [];
}

export function understandRules(rawText: string, sttConfidence = 1): Understanding {
  const lang = detectLang(rawText);
  // Hindi / Kannada speech arrives in native script: convert to Latin for the rules.
  const text = toLatin(rawText);
  const t = norm(text);
  const mentions = findMentions(text);
  let areaId: string | undefined;
  let rejectedAreaId: string | undefined;

  if (mentions.length >= 2) {
    // "not Whitefield, Marathahalli" / "Whitefield nahi, Marathahalli": the negated one is rejected
    const words = t.split(" ");
    const first = mentions[0];
    const before = words.slice(Math.max(0, first.index - 2), first.index).join(" ");
    const after = words.slice(first.index + 1, first.index + 3).join(" ");
    if (/\b(not|no|wrong|galat)\b/.test(before) || /\b(nahi|nahin|illa|alla|not|beda)\b/.test(after)) {
      rejectedAreaId = first.area.id;
      areaId = mentions[mentions.length - 1].area.id;
    } else {
      areaId = mentions.reduce((a, b) => (b.score > a.score ? b : a)).area.id;
    }
  } else if (mentions.length === 1) {
    areaId = mentions[0].area.id;
  }

  const ageMatch = t.match(/\b(\d{1,3})\s*(years?|yrs?|year old|saal|varsha|age)\b/) ?? t.match(/\bage\s*(\d{1,3})\b/);
  const emergency = has(t, /not breathing|stopped breathing|no pulse|unconscious|not responding|collapsed|fainted|saans nahi|behosh|usiru illa|prajne illa|heartbeat stopped/);
  const { command, optionIndex } = commandOf(t);
  const bedType = bedTypeOf(t);

  const somethingSolid = Boolean(areaId || bedType || command || emergency);
  return {
    bedType,
    areaId,
    rejectedAreaId,
    condition: conditionOf(t),
    patientAge: ageMatch ? Number(ageMatch[1]) : undefined,
    emergency,
    command,
    optionIndex,
    lang,
    lowConfidence: sttConfidence > 0 && sttConfidence < 0.6 && !command,
    areaGuesses: areaGuessList(text, areaId, somethingSolid),
    source: "rules",
  };
}
