import { AREAS, type Area, type Lang, type NeedKind } from "@swarm/shared";
import { guessAreas, similarity } from "./fuzzy";
import { toLatin } from "./translit";

export type Command = "STOP" | "CALL_FIRST" | "CALL_NUMBER" | "DIRECTIONS" | "WIDER" | "YES" | "NO" | "REPEAT";

export interface Understanding {
  need?: NeedKind;
  /** One of the eight areas, matched by fuzzy spelling ("Vaitfield" -> Whitefield). */
  areaId?: string;
  /** A place was named but it is not one of the eight areas (e.g. "Malleshwaram"). */
  unknownPlace?: string;
  /** "near me", "mere paas", "nanna hattira": use the phone's location. */
  nearMe: boolean;
  /** Area mentioned but negated, e.g. "not Whitefield, Marathahalli". */
  rejectedAreaId?: string;
  condition?: string;
  patientAge?: number;
  emergency: boolean;
  command?: Command;
  /** For "call the second one" */
  optionIndex?: number;
  lang: Lang;
  /** Speech-to-text confidence was below 0.6: never guess. */
  lowConfidence: boolean;
  /** Top area guesses, for tap buttons. */
  areaGuesses: { id: string; name: string }[];
  source: "rules" | "llm+rules";
}

const HINDI_WORDS = ["hai", "nahi", "chahiye", "mujhe", "mere", "pitaji", "papa", "jaldi", "abhi", "haan", "kahan", "aur", "ke", "ka", "ki", "paas", "ruko", "pehla", "saal", "behosh", "saans", "bhai", "maa", "bachcha", "kijiye", "boliye", "rakh", "hoon", "raha", "wala", "liye", "kya", "ji"];
const KANNADA_WORDS = ["beku", "nanna", "appa", "amma", "illa", "ide", "haudu", "hattira", "bega", "eega", "beda", "modalane", "varsha", "maguvige", "usiru", "prajne", "nillisi", "daari", "doora", "aagide", "maadi", "swalpa", "banni", "heli", "sari", "ideya", "maadteeni", "idaare", "avarannu"];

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
export function findMentions(text: string): Mention[] {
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

/** Bed type from the words. Only the brief's three: NICU, ICU with ventilator, ICU. */
export function needOf(t: string): NeedKind | undefined {
  if (has(t, /\b(nicu|n i c u|newborn|new born|neonatal|premature|navjaat|maguvige|kandamma|baby icu)\b/)) return "NICU";
  if (has(t, /\b(ventilator|venti|vent|breathing machine|life support)\b/)) return "ICU_VENTILATOR";
  if (has(t, /\b(icu|i c u|intensive|critical care|ccu|iccu)\b/)) return "ICU";
  return undefined;
}

const NEAR_ME = /\b(near me|nearby|near by|around me|my location|current location|where i am|mere paas|mere pass|mere aas paas|aas paas|yahan|nanna hattira|illi hattira|hattiradalli|nearest)\b/;

const STOP_WORDS = new Set(
  "a an the my our me i we us please urgent urgently now right asap quickly fast immediately need needs want looking for find get bed beds icu nicu ventilator hospital hospitals area place mujhe hume humein chahiye chahie jaldi abhi koi ek bed beku nanage bega eega yaava any some is are be there here road with".split(" "),
);

function cleanPlace(p: string): string | undefined {
  const words = p.replace(/[^\p{L}\p{N}\s.'&-]/gu, " ").split(/\s+/).filter(Boolean);
  while (words.length && STOP_WORDS.has(words[0].toLowerCase())) words.shift();
  while (words.length && STOP_WORDS.has(words[words.length - 1].toLowerCase())) words.pop();
  const out = words.join(" ").trim();
  return out.length >= 3 && !/^\d+$/.test(out) ? out : undefined;
}

/** A place the user named (used only to say "I don't have that area"). */
function placePhraseOf(text: string): string | undefined {
  const t = text.replace(/\s+/g, " ");
  const en = t.match(/\b(?:near|in|at|around|close to|next to|from)\s+(.{3,40}?)(?=[,.;!?]|\s+(?:my|for|please|urgently|right now|now|asap|and|he|she|we|i|it|because|with)\b|$)/i);
  if (en) return cleanPlace(en[1]);
  const local = t.match(/((?:\S+\s+){0,2}?\S+)\s+(?:ke paas|ke pas|ke najdik|ke nazdik|mein|hattira|hattiradalli|alli|nalli)\b/i);
  if (local) return cleanPlace(local[1]);
  return undefined;
}

/** Short English phrase the calling agent can say ("A heart patient is on the way"). */
export function conditionOf(t: string): string | undefined {
  const map: [RegExp, string][] = [
    [/heart attack|cardiac|chest pain|dil ka daura|heart|hrudaya/, "heart patient"],
    [/stroke|paralysis|lakwa/, "stroke patient"],
    [/snake|saanp|haavu/, "snake bite patient"],
    [/accident|injur|fracture|head injury|bleeding/, "accident patient"],
    [/dengue|platelet/, "dengue patient"],
    [/breath|asthma|saans|usiru|covid|corona|pneumonia/, "patient with breathing trouble"],
    [/burn/, "burns patient"],
    [/premature|newborn|new born|baby|infant|maguvige|navjaat/, "newborn baby"],
    [/fever|bukhar|jwara/, "patient with high fever"],
    [/delivery|pregnan/, "pregnant patient"],
  ];
  for (const [re, label] of map) if (re.test(t)) return label;
  return undefined;
}

function commandOf(t: string): { command?: Command; optionIndex?: number } {
  if (has(t, /^(stop|cancel|ruko|roko|ruk jao|band karo|bas karo|nillisi|nillisu|beda|wait stop)\b|\b(stop|cancel) (it|calls|calling|everything|search)\b|^stop$/)) return { command: "STOP" };
  const ord: [RegExp, number][] = [
    [/\b(first|1st|top|number one|pehla|pehle|pahala|pahla|pahale|pahle|modalane\w*|modala\w*)\b/, 0],
    [/\b(second|2nd|number two|doosra|dusra|dusara|dusare|eradane\w*)\b/, 1],
    [/\b(third|3rd|number three|teesra|tisara|tisare|moorane\w*|murane\w*)\b/, 2],
  ];
  if (has(t, /\b(call|book|phone|contact|reserve|hold|keep|go with|choose|select|lagao|karo|kijie|maadi|kare)\b/)) {
    for (const [re, i] of ord) if (re.test(t)) return { command: i === 0 ? "CALL_FIRST" : "CALL_NUMBER", optionIndex: i };
  }
  if (has(t, /\b(direction|directions|route|map|navigate|how to go|rasta|raasta|rasta dikhao|daari)\b/)) return { command: "DIRECTIONS" };
  if (has(t, /\b(bigger|wider|more hospitals|further|farther|far away|expand|all hospitals|zyada|aur door|doora|whole city|bare ilake|bade ilake|bada ilaka|dodda|doddadu)\b/)) return { command: "WIDER" };
  if (has(t, /\b(repeat|say that again|phir se|fir se|matte heli|what did you say)\b/)) return { command: "REPEAT" };
  if (has(t, /^(yes|yeah|yep|yup|haan|han|ha|haudu|ok|okay|sure|go ahead|do it|correct|right|theek hai|thik hai|ji haan|sari)\b/)) return { command: "YES" };
  if (has(t, /^(no|nope|nahi|nahin|illa|beda|wrong|galat|not that)\b/)) return { command: "NO" };
  return {};
}

function guessList(text: string, areaId?: string) {
  const guesses = guessAreas(text, 3);
  const first = areaId ? AREAS.find((a) => a.id === areaId) : undefined;
  return (first ? [first, ...guesses.filter((g) => g.id !== areaId)] : guesses).slice(0, 3).map((a) => ({ id: a.id, name: a.name }));
}

export function understandRules(rawText: string, sttConfidence = 1): Understanding {
  const lang = detectLang(rawText);
  // Hindi / Kannada speech can arrive in native script: convert to Latin for the rules.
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
    const m = mentions[0];
    const words = t.split(" ");
    const before = words.slice(Math.max(0, m.index - 2), m.index).join(" ");
    const after = words.slice(m.index + 1, m.index + 3).join(" ");
    // "not Whitefield" alone: rejected, no new area yet
    if (/\b(not|no|wrong|galat)\b/.test(before) || /^(nahi|nahin|illa|alla|beda)\b/.test(after)) rejectedAreaId = m.area.id;
    else areaId = m.area.id;
  }

  const ageMatch = t.match(/\b(\d{1,3})\s*(years?|yrs?|year old|saal|varsha|age)\b/) ?? t.match(/\bage\s*(\d{1,3})\b/);
  const emergency = has(t, /not breathing|stopped breathing|no pulse|unconscious|not responding|collapsed|fainted|saans nahi|saans nahin|behosh|usiru illa|prajne illa|heartbeat stopped|no heartbeat/);
  const { command, optionIndex } = commandOf(t);
  const nearMe = NEAR_ME.test(t) && !areaId;
  const named = !areaId && !nearMe && !command ? placePhraseOf(text) : undefined;
  const unknownPlace = named && !findMentions(named).length ? named : undefined;
  const lowConfidence = sttConfidence > 0 && sttConfidence < 0.6 && command !== "STOP";

  return {
    need: needOf(t),
    areaId,
    unknownPlace,
    nearMe,
    rejectedAreaId,
    condition: conditionOf(t),
    patientAge: ageMatch ? Number(ageMatch[1]) : undefined,
    emergency,
    command,
    optionIndex,
    lang,
    lowConfidence,
    areaGuesses: guessList(text, areaId),
    source: "rules",
  };
}

/** Best rules match score for an area in the text (1 = the exact name). */
export function areaScore(text: string, areaId: string): number {
  return findMentions(toLatin(text)).find((m) => m.area.id === areaId)?.score ?? 0;
}
