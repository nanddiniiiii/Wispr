// Phrase pieces the receptionist generator combines at random.
// {item} {hours} {contact} {hospital} are filled in per call. Styles: en (English), hi (Hinglish), kn (Kannada-English).
// "Bed" phrases are used for ICU / NICU / ER requests; "stock" phrases for oxygen, blood and medicines.

export type Style = "en" | "hi" | "kn";
type Bank = Record<Style, string[]>;

export const OPENERS: Bank = {
  en: ["Hello, {hospital}.", "{hospital}, yes?", "Hello?", "Yes, tell me.", "Front desk, {hospital}.", "Hello, this is {hospital}, how can I help?"],
  hi: ["Haan, {hospital}, boliye.", "Hello, haan ji?", "Ji, {hospital}.", "Haan bataiye."],
  kn: ["Hello, {hospital}, heli.", "Haan, heli sir.", "Namaskara, {hospital}.", "Hello, yaaru?"],
};

// ---------- Beds ----------
export const BED_AVAILABLE: Bank = {
  en: [
    "Yes, we have one {item} free right now.",
    "Yes, one {item} is available. Bring the patient to emergency.",
    "Okay, yes, there is one {item} vacant at the moment.",
    "Yeah, one {item} just got free. Come quickly.",
    "We have exactly one {item} available, please come directly.",
  ],
  hi: ["Haan, ek {item} khaali hai, emergency mein aa jaiye.", "Haan ji, abhi ek {item} available hai.", "Haan, ek {item} hai, jaldi le aaiye patient ko."],
  kn: ["Haudu, ondu {item} ide, emergency ge banni.", "Haudu sir, ondu {item} free ide eega.", "Ondu {item} ide, bega banni."],
};
export const BED_FULL: Bank = {
  en: ["Sorry, all our beds are full.", "No, we are completely full right now.", "No beds, sorry. Please try another hospital.", "Sorry, we are fully occupied.", "Not available, sorry, everything is full."],
  hi: ["Sorry, sab full hai abhi.", "Nahi ji, jagah nahi hai.", "Bed khaali nahi hai, sorry, kahin aur try kariye."],
  kn: ["Sorry sir, ella full aagide.", "Illa sir, full aagide.", "Bed illa, bere hospital try maadi."],
};
export const BED_MAYBE: Bank = {
  en: [
    "Not right now, but one patient is getting discharged, maybe in {hours} hours.",
    "Call back in {hours} hours, we might have one.",
    "Nothing free at this moment. Maybe by evening, try again later.",
    "Hmm, I'm not sure, the in-charge is on rounds. Try again in {hours} hours.",
    "One {item} may free up in about {hours} hours.",
  ],
  hi: ["Abhi nahi hai, {hours} ghante baad ho sakta hai.", "Ek discharge hone wala hai, {hours} ghante baad call kariye.", "Abhi pakka nahi bata sakte, shaam tak try kariye."],
  kn: ["Eega illa, {hours} ghante aamele nodona.", "Ondu discharge aagtide, {hours} ghante aamele call maadi.", "Gottilla sir, sanje try maadi."],
};

// ---------- Stock (oxygen, blood, medicines) ----------
export const STOCK_AVAILABLE: Bank = {
  en: ["Yes, we have {item} in stock.", "Yes, {item} is available, come and collect it.", "We have {item}, it's available right now.", "Yes, {item} is there. Bring the prescription."],
  hi: ["Haan, {item} stock mein hai.", "Haan ji, {item} available hai, aa jaiye.", "{item} hai, le jaiye."],
  kn: ["Haudu, {item} stock ide.", "{item} ide sir, banni tagondu hogi.", "Haudu, {item} available ide."],
};
export const STOCK_FULL: Bank = {
  en: ["Sorry, {item} is out of stock.", "No, we don't have {item} right now.", "Sorry, finished. No {item} today.", "Not available, sorry."],
  hi: ["Sorry, {item} khatam ho gaya hai.", "Nahi ji, {item} stock mein nahi hai.", "{item} nahi hai abhi."],
  kn: ["Sorry, {item} stock illa.", "Illa sir, {item} mugidide.", "{item} illa eega."],
};
export const STOCK_MAYBE: Bank = {
  en: ["Stock is coming in {hours} hours, call back then.", "Not now, maybe by evening. Try again later.", "We might get {item} in about {hours} hours."],
  hi: ["{hours} ghante mein stock aayega, tab call kariye.", "Abhi nahi, shaam tak aa sakta hai.", "{hours} ghante baad try kariye."],
  kn: ["{hours} ghante aamele stock barutte.", "Eega illa, sanje try maadi.", "{hours} ghante aamele call maadi."],
};

/** Has something, but not exactly what was asked for. */
export const DIFFERENT: Record<string, Bank> = {
  ICU_VENTILATOR: {
    en: ["We have an ICU bed, but no ventilator free.", "ICU bed is there, but without ventilator.", "Only a normal ICU bed, no ventilator available."],
    hi: ["ICU bed hai, par ventilator nahi hai.", "Sirf ICU bed hai, ventilator khaali nahi."],
    kn: ["ICU bed ide, aadre ventilator illa.", "Normal ICU bed maatra ide, ventilator illa."],
  },
  ICU: {
    en: ["No ICU bed, only an HDU bed is free.", "ICU is full, we only have a general ward bed."],
    hi: ["ICU nahi hai, sirf HDU bed hai.", "ICU full hai, general ward mein bed hai."],
    kn: ["ICU illa, HDU bed maatra ide.", "ICU full, general ward bed ide."],
  },
  NICU: {
    en: ["No NICU bed, only adult ICU is free.", "Baby ICU is full, we only have an adult ICU bed."],
    hi: ["NICU nahi hai, sirf adult ICU hai.", "Baby ICU full hai, adult ICU mein bed hai."],
    kn: ["NICU illa, adult ICU maatra ide.", "Baby ICU full aagide, adult ICU bed ide."],
  },
  ER: {
    en: ["Casualty is full, we only have a general ward bed.", "No emergency bed, only an observation bed."],
    hi: ["Casualty full hai, sirf general ward mein bed hai."],
    kn: ["Casualty full, general ward bed maatra ide."],
  },
  OXYGEN: {
    en: ["No cylinder, we only have an oxygen concentrator.", "Only a small portable cylinder, not a big one."],
    hi: ["Cylinder nahi hai, sirf concentrator hai."],
    kn: ["Cylinder illa, concentrator maatra ide."],
  },
  BLOOD: {
    en: ["Not that group, we only have a different group right now.", "No whole blood, only platelets."],
    hi: ["Woh group nahi hai, sirf doosra group hai."],
    kn: ["Aa group illa, bere group maatra ide."],
  },
  MEDICINE: {
    en: ["Not that exact one, we have a substitute brand.", "We only have a different strength, not the one you asked."],
    hi: ["Woh wala nahi, substitute brand hai."],
    kn: ["Adu illa, substitute brand ide."],
  },
};

export const CONTACT: Bank = {
  en: ["Ask for {contact} at the front desk.", "Tell them to ask for {contact}.", "{contact} will help you.", "Come and ask for {contact}."],
  hi: ["{contact} se baat kijiye.", "Aakar {contact} ko poochiye."],
  kn: ["Bandu {contact} avarannu keli.", "{contact} avarige heli."],
};
export const NO_CONTACT: Bank = {
  en: ["Just come to the front desk, anyone will help.", "Just come to the counter."],
  hi: ["Bas aa jaiye, koi bhi madad karega."],
  kn: ["Banni saaku, yaaru beku sahaya maadtaare."],
};

export const HOLD: Bank = {
  en: ["Please hold one minute, let me check.", "One minute, hold the line.", "Wait, let me check."],
  hi: ["Ek minute hold kijiye, check karti hoon.", "Line pe rahiye, ek minute."],
  kn: ["Swalpa wait maadi, check maadteeni.", "Ondu nimisha hold maadi."],
};
export const TRANSFER: Bank = {
  en: ["Let me transfer you to the right desk.", "Connecting you to the in-charge."],
  hi: ["Sahi desk pe transfer kar rahi hoon.", "Ek second, in-charge se connect karti hoon."],
  kn: ["Sari desk ge transfer maadteeni.", "In-charge ge connect maadteeni."],
};
export const AFTER_TRANSFER: Bank = {
  en: ["In-charge here, go ahead.", "Yes, tell me."],
  hi: ["Haan, in-charge bol rahe hain, boliye."],
  kn: ["Haan, in-charge maatadtidini, heli."],
};

export const QUESTIONS: Record<"age" | "insurance" | "what", Bank> = {
  age: { en: ["What is the patient's age?", "How old is the patient?"], hi: ["Patient ki age kya hai?"], kn: ["Patient age eshtu?"] },
  insurance: { en: ["Does the patient have insurance?", "Is there insurance or is it cash?"], hi: ["Insurance hai kya?"], kn: ["Insurance ideya?"] },
  what: { en: ["What happened to the patient?", "What is the case?"], hi: ["Patient ko kya hua hai?"], kn: ["Patient ge enaaytu?"] },
};

export const YESNO: Record<"AVAILABLE" | "FULL" | "MAYBE" | "DIFFERENT_BED", Bank> = {
  AVAILABLE: { en: ["Yes, available.", "Yes, it's there."], hi: ["Haan, available hai."], kn: ["Haudu, ide."] },
  FULL: { en: ["No, not available.", "No, nothing."], hi: ["Nahi, nahi hai."], kn: ["Illa, illa."] },
  MAYBE: { en: ["Not now, maybe in {hours} hours.", "Not yet, call back later."], hi: ["Abhi nahi, {hours} ghante baad."], kn: ["Eega illa, {hours} ghante aamele."] },
  DIFFERENT_BED: { en: ["Not that one, only a different one."], hi: ["Woh wala nahi, sirf doosra hai."], kn: ["Adu illa, bere maatra ide."] },
};

export const HOLD_KEEP: Bank = {
  en: ["Okay, we will keep it for you. Come quickly.", "Fine, it's reserved, come quickly.", "Yes, we'll hold it for you."],
  hi: ["Theek hai, rakh rahe hain, jaldi aaiye.", "Haan, hold kar diya hai."],
  kn: ["Sari, hold maadtivi, bega banni.", "Haudu, reserve maadidivi."],
};
export const HOLD_GONE: Bank = {
  en: ["Sorry, that was just given to another patient.", "Oh no, it got taken a few minutes ago, sorry."],
  hi: ["Sorry, woh abhi kisi aur ko de diya.", "Chala gaya, sorry."],
  kn: ["Sorry, adu bere patient ge kottbittvi.", "Hogide, sorry sir."],
};

export const CHATTY_FILLERS: Bank = {
  en: ["Actually it has been very busy today.", "So many calls since morning.", "Okay, okay."],
  hi: ["Aaj bahut rush hai.", "Subah se bahut calls aa rahe hain."],
  kn: ["Ivattu thumba rush ide.", "Beligge inda thumba calls."],
};

/** How a front desk refers to the item, in each style. */
export function itemWords(need: string, detail: string | undefined, style: Style): string[] {
  switch (need) {
    case "ICU_VENTILATOR":
      return style === "en" ? ["ventilator bed", "ICU bed with ventilator", "vent bed"] : ["ventilator bed"];
    case "ICU":
      return ["ICU bed"];
    case "NICU":
      return style === "en" ? ["NICU bed", "baby ICU bed"] : ["NICU bed"];
    case "ER":
      return style === "en" ? ["emergency bed", "casualty bed"] : ["emergency bed"];
    case "OXYGEN":
      return style === "en" ? ["oxygen cylinder", "an oxygen cylinder"] : ["oxygen cylinder"];
    case "BLOOD":
      return [detail ? `${detail} blood` : "blood"];
    default:
      return [detail?.replace(/ \(.*\)$/, "") ?? "that medicine"];
  }
}
