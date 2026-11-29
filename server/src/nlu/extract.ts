import { AREAS, type Area, type Lang, type NeedKind } from "@swarm/shared";
import { guessAreas, similarity } from "./fuzzy";
import { toLatin } from "./translit";

export type Command = "STOP" | "CALL_FIRST" | "CALL_NUMBER" | "DIRECTIONS" | "WIDER" | "SHARE" | "YES" | "NO" | "REPEAT" | "CARD";

export interface Understanding {
  need?: NeedKind;
  /** Blood group or medicine name. */
  needDetail?: string;
  /** A known area matched by fuzzy spelling ("Vaitfield" -> Whitefield). */
  areaId?: string;
  /** Free-text place to look up on the map ("Malleshwaram 8th cross", "Manyata Tech Park"). */
  placeText?: string;
  /** The place in its original Hindi/Kannada script, tried on the map if the Latin form isn't found. */
  placeNative?: string;
  /** "near me", "mere paas", "nanna hattira": use the phone's location. */
  nearMe: boolean;
  /** Asked for an ambulance: the app says "call 108" (it does not dispatch ambulances). */
  ambulance: boolean;
  /** "government hospital", "sarkari", "Ayushman card", "free treatment": only government / ESI places. */
  govtOnly: boolean;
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

const MEDICINES: [RegExp, string][] = [
  [/\b(epi ?pen|adrenaline|adrenalin|epinephrine)\b/, "adrenaline (EpiPen)"],
  [/\b(anti ?venom|antivenin|anti snake venom|asv)\b/, "snake antivenom"],
  [/\b(anti ?rabies|rabies vaccine|rabies injection)\b/, "rabies vaccine"],
  [/\b(insulin)\b/, "insulin"],
  [/\b(naloxone|narcan)\b/, "naloxone"],
  [/\b(atropine)\b/, "atropine"],
  [/\b(salbutamol|asthalin|inhaler|nebuli[sz]er)\b/, "salbutamol inhaler"],
  [/\b(remdesivir)\b/, "remdesivir"],
  [/\b(tetanus|tt injection)\b/, "tetanus injection"],
  [/\b(thrombolytic|tenecteplase|alteplase)\b/, "tenecteplase"],
  [/\b(glucagon)\b/, "glucagon"],
  [/\b(hydrocortisone|dexamethasone|steroid injection)\b/, "hydrocortisone injection"],
  [/\b(sorbitrate|nitroglycerin|ntg|isosorbide)\b/, "sorbitrate (nitroglycerin)"],
  [/\b(aspirin|ecosprin|disprin)\b/, "aspirin"],
  [/\b(clopidogrel|clopilet)\b/, "clopidogrel"],
  [/\b(heparin|enoxaparin|clexane)\b/, "heparin"],
  [/\b(paracetamol|crocin|dolo|calpol)\b/, "paracetamol"],
  [/\b(ors|electral)\b/, "ORS"],
  [/\b(oseltamivir|tamiflu)\b/, "oseltamivir (Tamiflu)"],
  [/\b(amoxicillin|augmentin|azithromycin|antibiotic|antibiotics)\b/, "antibiotics"],
  [/\b(ondansetron|emeset)\b/, "ondansetron"],
  [/\b(cetirizine|avil|antihistamine)\b/, "antihistamine"],
];

const BLOOD_GROUP = /\b(ab|a|b|o)\s*(\+|-|\bpositive\b|\bnegative\b|\bpos\b|\bneg\b|\bplus\b|\bminus\b)\s*(ve\b)?/i;

function bloodGroupOf(raw: string): string | undefined {
  const m = raw.toLowerCase().match(BLOOD_GROUP);
  if (!m) return undefined;
  const sign = /\+|pos|plus/.test(m[2]) ? "positive" : "negative";
  return `${m[1].toUpperCase()} ${sign}`;
}

/** What is needed: a bed type, oxygen, blood (with group) or a medicine (with name). */
function needOf(t: string, raw: string): { need?: NeedKind; detail?: string } {
  if (has(t, /\b(nicu|n i c u|newborn|new born|neonatal|premature|navjaat|maguvige|kandamma)\b/)) return { need: "NICU" };
  if (has(t, /\b(ventilator|venti|vent|breathing machine|life support)\b/)) return { need: "ICU_VENTILATOR" };
  if (has(t, /\b(icu|i c u|intensive|critical care|ccu|iccu)\b/)) return { need: "ICU" };
  for (const [re, name] of MEDICINES) if (re.test(t)) return { need: "MEDICINE", detail: name };
  if (has(t, /\b(blood|khoon|khun|rakt|rakta|platelets?|donor)\b/) || BLOOD_GROUP.test(raw.toLowerCase())) {
    if (has(t, /\b(blood|khoon|khun|rakt|rakta|platelets?|donor)\b/)) return { need: "BLOOD", detail: bloodGroupOf(raw) };
  }
  if (has(t, /\b(oxygen|o2|oksijan|cylinder|concentrator|silendar)\b/)) return { need: "OXYGEN" };
  if (has(t, /\b(medicine|medicines|tablet|tablets|injection|dawa|dawai|davai|aushadhi|aushadha|drug)\b/)) return { need: "MEDICINE" };
  if (has(t, /\b(emergency room|emergency bed|casualty|er bed|trauma|emergency ward|emarjensi|doctor|daktar|vaidya)\b/)) return { need: "ER" };
  // "a bed" / "admit him" without more detail: an emergency room bed is the safe first stop.
  // A bare "hospital" or "help" is NOT enough: the app asks what is needed.
  if (has(t, /\b(bed|admit|admission)\b/)) return { need: "ER" };
  return {};
}

const GOVT = /\b(government|govt|sarkari|sarkaari|sarakari|sarakaari|sarkar|ayushman|aayushman|pmjay|pm jay|abhay|arogya karnataka|free treatment|free hospital|muft|muft ilaaj|esi|esic|cghs|public hospital|cheap|affordable|no money|paisa nahi|duddu illa)\b/;

const AMBULANCE = /\b(ambulance|ambulence|embulens|aambulens|ambulans|108)\b/;

const NEAR_ME = /\b(near me|nearby|near by|around me|my location|current location|where i am|mere paas|mere pass|mere aas paas|aas paas|yahan|nanna hattira|illi hattira|hattiradalli|nearest)\b/;

const STOP_WORDS = new Set(
  "a an the my our me i we us please urgent urgently now right asap quickly fast immediately need needs want looking for find get bed beds icu nicu ventilator oxygen cylinder blood medicine hospital hospitals pharmacy area place mujhe hume humein chahiye chahie jaldi abhi koi ek bed beku nanage bega eega yaava any some is are be there here road help someone somebody anyone emergency madad sahayam sahaya sahaaya chaahie chahiye chahie bekagide can you sarkari sarkaari government govt ayushman free public card".split(" "),
);

function cleanPlace(p: string): string | undefined {
  const words = p
    .replace(/[^\p{L}\p{N}\s.'&-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
  while (words.length && STOP_WORDS.has(words[0].toLowerCase())) words.shift();
  while (words.length && STOP_WORDS.has(words[words.length - 1].toLowerCase())) words.pop();
  const out = words.join(" ").trim();
  if (out.length < 3 || /^\d+$/.test(out)) return undefined;
  // Times are not places: "in 2 hours", "at night", "by tomorrow"
  if (/^(\d+\s*)?(hours?|hrs?|minutes?|mins?|days?|weeks?)$|^(night|morning|evening|afternoon|today|tonight|tomorrow|the moment|once|time)$/i.test(out)) return undefined;
  return out;
}

/** Words that are never a place on their own (short replies like "thank you", "how far is it"). */
const NOT_A_PLACE = /^(yes|no|ok|okay|thanks?|thank you|what|why|how|where|who|when|which|sorry|hello|hi|hey|stop|wait|repeat|please|help|ambulance|doctor)\b/i;

/** The place the user mentioned, in their words, for the map lookup. `bare`: a reply that is just a place name is allowed (we asked "which area?"). */
function placePhraseOf(text: string, bare: boolean): string | undefined {
  const t = text.replace(/\s+/g, " ");
  // Corrections: "not Whitefield, Malleshwaram" / "no, Malleshwaram"
  const corr = t.match(/^(?:no|not|nahi|nahin|illa|wrong|galat)\b[^,]*,\s*(.+)$/i) ?? t.match(/^.+?\b(?:nahi|nahin|illa|alla|beda)\s*,\s*(.+)$/i);
  if (corr) return cleanPlace(corr[1]);
  // English: "near X", "in X", "at X", "around X"
  const en = t.match(/\b(?:near|in|at|around|close to|next to|opposite|beside|from)\s+(.{3,50}?)(?=[,.;!?]|\s+(?:my|for|please|urgently|right now|now|asap|and|he|she|we|i|it|because|with)\b|$)/i);
  if (en) {
    const c = cleanPlace(en[1]);
    if (c) return c;
  }
  // Hindi: "X ke paas", "X mein"; Kannada: "X hattira", "X alli"
  const local = t.match(/((?:\S+\s+){0,3}?\S+)\s+(?:ke paas|ke pas|ke najdik|ke nazdik|ke aas paas|mein|me|hattira|hattiradalli|alli|nalli|bali)\b/i);
  if (local) {
    const c = cleanPlace(local[1]);
    if (c) return c;
  }
  // A short reply that is just a place name ("Malleshwaram", "BTM Layout 2nd stage"), only when we asked for one.
  if (bare && t.split(" ").length <= 5 && !NOT_A_PLACE.test(t.trim())) return cleanPlace(t);
  return undefined;
}

/** The place phrase in its original script ("विल्सन गार्डन के पास" -> "विल्सन गार्डन"). */
function nativePlaceOf(raw: string, bare: boolean): string | undefined {
  if (!/[\u0900-\u097F\u0C80-\u0CFF]/.test(raw)) return undefined;
  const m = raw.match(/((?:\S+\s+){0,2}\S+)\s+(?:के पास|के नज़दीक|के नजदीक|में|ಹತ್ತಿರ|ಬಳಿ|ಅಲ್ಲಿ|ನಲ್ಲಿ)/);
  if (m) return m[1].replace(/^(मुझे|मेरे|हमें|ನನಗೆ|ನಮಗೆ)\s+/, "").trim();
  return bare && raw.trim().split(/\s+/).length <= 4 ? raw.trim() : undefined;
}

function conditionOf(t: string): string | undefined {
  const map: [RegExp, string][] = [
    [/heart attack|cardiac|chest pain|dil ka daura|heart/, "heart patient"],
    [/stroke|paralysis|lakwa/, "stroke patient"],
    [/snake|saanp|haavu/, "snake bite patient"],
    [/allerg|anaphyla|bee sting/, "patient with a severe allergic reaction"],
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
  // Only "show the card" style phrases: "I have an Ayushman card" must NOT trigger this.
  if (has(t, /\b(handover|hand over|(show|open|display) (the |my )?card|show the doctor|show reception|reception ko dikhao|card dikhao|card thorisi)\b/)) return { command: "CARD" };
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

/** `expect`: what the app just asked, which changes how a bare reply is read. */
export function understandRules(rawText: string, sttConfidence = 1, expect?: "area" | "medicine" | "need"): Understanding {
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
  // "2 days old", "8 months old", "3 din ka", "6 mahine": a baby under one year
  const infant = /\b\d{1,2}\s*(days?|din|dina|weeks?|hafte|months?|mahine|mahina|tingalu|thingalu)\b/.test(t);
  const emergency = has(t, /not breathing|stopped breathing|no pulse|unconscious|not responding|collapsed|fainted|saans nahi|behosh|usiru illa|prajne illa|heartbeat stopped/);
  const { command, optionIndex } = commandOf(t);
  let { need, detail } = needOf(t, text);
  const condition = conditionOf(t);
  // A newborn or infant who needs intensive care needs a NICU.
  if ((need === "ICU" || need === "ICU_VENTILATOR") && (condition === "newborn baby" || infant)) need = "NICU";
  // Answer to "which medicine?": the reply itself is the medicine name.
  if (expect === "medicine" && !command && (!need || need === "MEDICINE") && !detail) {
    const name = cleanPlace(text.replace(/\b(need|want|it'?s|the|medicine|tablet|injection|chahiye|beku|dawa|dawai)\b/gi, " "));
    if (name) {
      need = "MEDICINE";
      detail = name;
    }
  }
  const nearMe = NEAR_ME.test(t) && !areaId;
  const bare = expect === "area";
  const placeText = nearMe || (command && command !== "NO") || expect === "medicine" ? undefined : placePhraseOf(text, bare);
  const placeNative = placeText && !areaId ? nativePlaceOf(rawText, bare) : undefined;
  // "not Whitefield, Malleshwaram": the known area was the one being rejected.
  const isCorrection = /^(no|not|nahi|nahin|illa|wrong|galat)\b|\b(nahi|nahin|illa|alla|beda)\s*,/i.test(text.trim());
  if (isCorrection && areaId && placeText && !findMentions(placeText).some((m) => m.area.id === areaId)) {
    rejectedAreaId = areaId;
    areaId = undefined;
  }

  const somethingSolid = Boolean(areaId || need || command || emergency || placeText);
  return {
    need,
    needDetail: detail,
    areaId,
    placeText,
    placeNative,
    nearMe,
    ambulance: AMBULANCE.test(t),
    govtOnly: GOVT.test(t),
    rejectedAreaId,
    condition,
    patientAge: infant ? 0 : ageMatch ? Number(ageMatch[1]) : undefined,
    emergency,
    command,
    optionIndex,
    lang,
    lowConfidence: sttConfidence > 0 && sttConfidence < 0.6 && !command,
    areaGuesses: areaGuessList(text, areaId, somethingSolid),
    source: "rules",
  };
}
