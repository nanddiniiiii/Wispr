// OFFLINE FALLBACK ONLY. With a Gemini key, an LLM writes every receptionist line (see llmScript.ts).
// These phrase pieces are used when there is no key, or Gemini is slow or out of quota, so a demo never breaks.
// {item} {hours} {contact} {hospital} are filled in per call. Styles: en (Indian English), hi (Hinglish), kn (Kannada-English).

export type Style = "en" | "hi" | "kn";
type Bank = Record<Style, string[]>;

export const OPENERS: Bank = {
  en: ["Hello, {hospital}.", "{hospital}, yes?", "Hello?", "Yes, tell me.", "Front desk, {hospital}."],
  hi: ["Haan, {hospital}, boliye.", "Hello, haan ji?", "Ji, {hospital}."],
  kn: ["Hello, {hospital}, heli.", "Haan, heli sir.", "Namaskara, {hospital}."],
};

export const BED_AVAILABLE: Bank = {
  en: ["Yes, we have one {item} free right now.", "Yes, one {item} is available. Bring the patient to emergency.", "Okay, yes, there is one {item} vacant at the moment.", "We have exactly one {item} available, please come directly."],
  hi: ["Haan, ek {item} khaali hai, emergency mein aa jaiye.", "Haan ji, abhi ek {item} available hai.", "Haan, ek {item} hai, jaldi le aaiye patient ko."],
  kn: ["Haudu, ondu {item} ide, emergency ge banni.", "Haudu sir, ondu {item} free ide eega.", "Ondu {item} ide, bega banni."],
};
export const BED_FULL: Bank = {
  en: ["Sorry, all our beds are full.", "No, we are completely full right now.", "No beds, sorry. Please try another hospital.", "Sorry, we are fully occupied."],
  hi: ["Sorry, sab full hai abhi.", "Nahi ji, jagah nahi hai.", "Bed khaali nahi hai, sorry, kahin aur try kariye."],
  kn: ["Sorry sir, ella full aagide.", "Illa sir, full aagide.", "Bed illa, bere hospital try maadi."],
};
export const BED_LATER: Bank = {
  en: ["Not right now, but one patient is getting discharged, maybe in {hours} hours.", "Call back in {hours} hours, we might have one.", "One {item} may free up in about {hours} hours."],
  hi: ["Abhi nahi hai, {hours} ghante baad ho sakta hai.", "Ek discharge hone wala hai, {hours} ghante baad call kariye."],
  kn: ["Eega illa, {hours} ghante aamele nodona.", "Ondu discharge aagtide, {hours} ghante aamele call maadi."],
};
export const BED_UNSURE: Bank = {
  en: ["Hmm, I'm not sure, the in-charge is on rounds.", "I can't say right now, maybe, maybe not.", "Let me see... I don't know, honestly."],
  hi: ["Pakka nahi bata sakte, in-charge rounds pe hain.", "Pata nahi ji, ho bhi sakta hai."],
  kn: ["Gottilla sir, in-charge rounds alli idaare.", "Heloke aagalla, nodbeku."],
};

/** Has a bed, but not the type that was asked for. */
export const DIFFERENT: Record<string, Bank> = {
  ICU_VENTILATOR: {
    en: ["We have an ICU bed, but no ventilator free.", "ICU bed is there, but without ventilator."],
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
  en: ["Ask for {contact} at the front desk.", "Tell them to ask for {contact}.", "{contact} will help you."],
  hi: ["{contact} se baat kijiye.", "Aakar {contact} ko poochiye."],
  kn: ["Bandu {contact} avarannu keli.", "{contact} avarige heli."],
};
export const NO_CONTACT: Bank = {
  en: ["Just come to the front desk, anyone will help.", "Just come to the counter."],
  hi: ["Bas aa jaiye, koi bhi madad karega."],
  kn: ["Banni saaku, yaaru beku sahaya maadtaare."],
};

export const HOLD: Bank = {
  en: ["Please hold one minute, let me check.", "One minute, hold the line."],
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

export const YESNO: Record<"AVAILABLE" | "FULL" | "LATER" | "DIFFERENT_BED" | "UNSURE", Bank> = {
  AVAILABLE: { en: ["Yes, available.", "Yes, it's there."], hi: ["Haan, available hai."], kn: ["Haudu, ide."] },
  FULL: { en: ["No, not available.", "No, nothing."], hi: ["Nahi, nahi hai."], kn: ["Illa, illa."] },
  LATER: { en: ["Not now, maybe in {hours} hours.", "Not yet, call back later."], hi: ["Abhi nahi, {hours} ghante baad."], kn: ["Eega illa, {hours} ghante aamele."] },
  DIFFERENT_BED: { en: ["Not that one, only a different bed."], hi: ["Woh wala nahi, sirf doosra bed hai."], kn: ["Adu illa, bere bed maatra ide."] },
  UNSURE: { en: ["I can't say for sure, call back later."], hi: ["Pakka nahi bata sakte, baad mein call kijiye."], kn: ["Gottilla, aamele call maadi."] },
};

export const HOLD_KEEP: Bank = {
  en: ["Okay, we will keep it for you. Come quickly.", "Fine, it's reserved, come quickly."],
  hi: ["Theek hai, rakh rahe hain, jaldi aaiye.", "Haan, hold kar diya hai."],
  kn: ["Sari, hold maadtivi, bega banni.", "Haudu, reserve maadidivi."],
};
export const HOLD_GONE: Bank = {
  en: ["Sorry, that bed was just given to another patient.", "Oh no, the bed got taken a few minutes ago, sorry."],
  hi: ["Sorry, woh bed abhi kisi aur ko de diya.", "Bed chala gaya, sorry."],
  kn: ["Sorry, aa bed bere patient ge kottbittvi.", "Bed hogide, sorry sir."],
};
export const HOLD_NOT_YET: Bank = {
  en: ["We still don't have one free, sorry, call back later.", "Nothing yet, I can't keep a bed we don't have."],
  hi: ["Abhi bhi khaali nahi hai, baad mein call kijiye."],
  kn: ["Innu free illa, aamele call maadi."],
};

/** How a front desk refers to the bed, in each style. */
export function itemWords(need: string, style: Style): string[] {
  switch (need) {
    case "ICU_VENTILATOR":
      return style === "en" ? ["ventilator bed", "ICU bed with ventilator"] : ["ventilator bed"];
    case "NICU":
      return style === "en" ? ["NICU bed", "baby ICU bed"] : ["NICU bed"];
    default:
      return ["ICU bed"];
  }
}
