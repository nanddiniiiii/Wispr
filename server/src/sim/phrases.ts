// Phrase pieces the receptionist generator combines at random.
// {bed} {asked} {hours} {contact} are filled in per call. Styles: en (English), hi (Hinglish), kn (Kannada-English).

export type Style = "en" | "hi" | "kn";

type Bank = Record<Style, string[]>;

export const OPENERS: Bank = {
  en: ["Hello, {hospital}.", "{hospital} emergency, yes?", "Hello?", "Yes, tell me.", "Front desk, {hospital}.", "Hello, this is {hospital}, how can I help?"],
  hi: ["Haan, {hospital}, boliye.", "Hello, haan ji?", "Ji, {hospital} emergency.", "Haan bataiye."],
  kn: ["Hello, {hospital}, heli.", "Haan, heli sir.", "Namaskara, {hospital}.", "Hello, yaaru?"],
};

export const AVAILABLE: Bank = {
  en: [
    "Yes, we have one {bed} free right now.",
    "Yes, one {bed} is available. Bring the patient to emergency.",
    "Okay, yes, there is one {bed} vacant at the moment.",
    "Yeah, one {bed} just got free. Come quickly.",
    "We have exactly one {bed} available, please come directly.",
  ],
  hi: [
    "Haan, ek {bed} khaali hai, emergency mein aa jaiye.",
    "Haan ji, abhi ek {bed} available hai.",
    "Haan, ek {bed} hai, jaldi le aaiye patient ko.",
  ],
  kn: [
    "Haudu, ondu {bed} ide, emergency ge banni.",
    "Haudu sir, ondu {bed} free ide eega.",
    "Ondu {bed} ide, bega banni.",
  ],
};

export const FULL: Bank = {
  en: [
    "Sorry, all our ICU beds are full.",
    "No, we are completely full right now.",
    "No beds, sorry. Please try another hospital.",
    "Sorry, ICU is fully occupied.",
    "Not available, sorry, everything is full.",
  ],
  hi: ["Sorry, sab full hai abhi.", "Nahi ji, ICU mein jagah nahi hai.", "Bed khaali nahi hai, sorry, kahin aur try kariye."],
  kn: ["Sorry sir, ella full aagide.", "Illa sir, ICU full aagide.", "Bed illa, bere hospital try maadi."],
};

export const MAYBE: Bank = {
  en: [
    "Not right now, but one patient is getting discharged, maybe in {hours} hours.",
    "Call back in {hours} hours, we might have one.",
    "Nothing free at this moment. Maybe by evening, try again later.",
    "Hmm, I'm not sure, the in-charge is on rounds. Try again in {hours} hours.",
    "One {bed} may free up in about {hours} hours.",
  ],
  hi: ["Abhi nahi hai, {hours} ghante baad ho sakta hai.", "Ek discharge hone wala hai, {hours} ghante baad call kariye.", "Abhi pakka nahi bata sakte, shaam tak try kariye."],
  kn: ["Eega illa, {hours} ghante aamele nodona.", "Ondu discharge aagtide, {hours} ghante aamele call maadi.", "Gottilla sir, sanje try maadi."],
};

/** Has a bed, but not the type that was asked for. */
export const DIFFERENT_BED: Record<string, Bank> = {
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
};

export const CONTACT: Bank = {
  en: ["Ask for {contact} at the emergency desk.", "Tell them to ask for {contact}.", "{contact} will receive the patient.", "Come to emergency and ask for {contact}."],
  hi: ["{contact} se baat kijiye emergency mein.", "Emergency mein {contact} ko poochiye."],
  kn: ["Emergency alli {contact} avarannu kelee.", "{contact} avarige heli."],
};

export const NO_CONTACT: Bank = {
  en: ["Just come to emergency, anyone will help.", "Just come to the front desk."],
  hi: ["Bas emergency mein aa jaiye."],
  kn: ["Emergency ge banni saaku."],
};

export const HOLD: Bank = {
  en: ["Please hold one minute, let me check.", "One minute, hold the line.", "Wait, let me check with the ICU."],
  hi: ["Ek minute hold kijiye, check karti hoon.", "Line pe rahiye, ek minute."],
  kn: ["Swalpa wait maadi, check maadteeni.", "Ondu nimisha hold maadi."],
};

export const TRANSFER: Bank = {
  en: ["Let me transfer you to the ICU desk.", "Connecting you to the ICU in-charge."],
  hi: ["ICU desk pe transfer kar rahi hoon.", "Ek second, ICU mein connect karti hoon."],
  kn: ["ICU desk ge transfer maadteeni.", "ICU in-charge ge connect maadteeni."],
};

export const AFTER_TRANSFER: Bank = {
  en: ["ICU desk here, go ahead.", "Yes, ICU here, tell me."],
  hi: ["Haan, ICU se bol rahe hain, boliye."],
  kn: ["Haan, ICU inda maatadtidini, heli."],
};

export const QUESTIONS: Record<"age" | "insurance" | "what", Bank> = {
  age: { en: ["What is the patient's age?", "How old is the patient?"], hi: ["Patient ki age kya hai?"], kn: ["Patient age eshtu?"] },
  insurance: { en: ["Does the patient have insurance?", "Is there insurance or is it cash?"], hi: ["Insurance hai kya?"], kn: ["Insurance ideya?"] },
  what: { en: ["What happened to the patient?", "What is the case?"], hi: ["Patient ko kya hua hai?"], kn: ["Patient ge enaaytu?"] },
};

export const YESNO: Record<"AVAILABLE" | "FULL" | "MAYBE" | "DIFFERENT_BED", Bank> = {
  AVAILABLE: { en: ["Yes, available.", "Yes, one is free."], hi: ["Haan, khaali hai."], kn: ["Haudu, ide."] },
  FULL: { en: ["No, full.", "No, nothing free."], hi: ["Nahi, full hai."], kn: ["Illa, full."] },
  MAYBE: { en: ["Not now, maybe in {hours} hours.", "Not yet, call back later."], hi: ["Abhi nahi, {hours} ghante baad."], kn: ["Eega illa, {hours} ghante aamele."] },
  DIFFERENT_BED: { en: ["Not that bed, only a different one."], hi: ["Woh wala nahi, sirf doosra bed hai."], kn: ["Adu illa, bere bed maatra ide."] },
};

export const HOLD_BED_KEEP: Bank = {
  en: ["Okay, we will keep the bed. Come to emergency.", "Fine, bed is reserved, come quickly.", "Yes, we'll hold it for you."],
  hi: ["Theek hai, bed rakh rahe hain, jaldi aaiye.", "Haan, bed hold kar diya hai."],
  kn: ["Sari, bed hold maadtivi, bega banni.", "Haudu, bed reserve maadidivi."],
};

export const HOLD_BED_GONE: Bank = {
  en: ["Sorry, that bed was just given to another patient.", "Oh no, it got taken a few minutes ago, sorry."],
  hi: ["Sorry, woh bed abhi kisi aur ko de diya.", "Bed chala gaya, sorry."],
  kn: ["Sorry, aa bed bere patient ge kottbittvi.", "Bed hogide, sorry sir."],
};

export const CHATTY_FILLERS: Bank = {
  en: ["Actually it has been very busy today.", "So many calls since morning.", "Okay, okay."],
  hi: ["Aaj bahut rush hai.", "Subah se bahut calls aa rahe hain."],
  kn: ["Ivattu thumba rush ide.", "Beligge inda thumba calls."],
};

export const BED_WORDS: Record<string, Record<Style, string[]>> = {
  ICU_VENTILATOR: { en: ["ventilator bed", "ICU bed with ventilator", "vent bed"], hi: ["ventilator bed", "ventilator wala ICU bed"], kn: ["ventilator bed", "ventilator ICU bed"] },
  ICU: { en: ["ICU bed"], hi: ["ICU bed"], kn: ["ICU bed"] },
  NICU: { en: ["NICU bed", "baby ICU bed"], hi: ["NICU bed"], kn: ["NICU bed"] },
};
