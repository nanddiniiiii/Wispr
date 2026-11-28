import type { Lang, NeedKind } from "./types";

/** How each need is said, in each language. `d` is the detail (blood group / medicine name). */
type Say = (d?: string) => string;

export const NEED_TEXT: Record<NeedKind, Record<Lang | "hiR" | "knR", Say>> = {
  ICU: {
    en: () => "an ICU bed",
    hi: () => "ICU बेड",
    kn: () => "ICU ಬೆಡ್",
    hiR: () => "ICU bed",
    knR: () => "ICU bed",
  },
  ICU_VENTILATOR: {
    en: () => "an ICU bed with a ventilator",
    hi: () => "वेंटिलेटर वाला ICU बेड",
    kn: () => "ವೆಂಟಿಲೇಟರ್ ಇರುವ ICU ಬೆಡ್",
    hiR: () => "ventilator wala ICU bed",
    knR: () => "ventilator iruva ICU bed",
  },
  NICU: {
    en: () => "a NICU bed for a newborn",
    hi: () => "नवजात के लिए NICU बेड",
    kn: () => "ನವಜಾತ ಶಿಶುವಿಗೆ NICU ಬೆಡ್",
    hiR: () => "navjaat ke liye NICU bed",
    knR: () => "maguvige NICU bed",
  },
  ER: {
    en: () => "an emergency room bed",
    hi: () => "इमरजेंसी बेड",
    kn: () => "ಎಮರ್ಜೆನ್ಸಿ ಬೆಡ್",
    hiR: () => "emergency bed",
    knR: () => "emergency bed",
  },
  OXYGEN: {
    en: () => "an oxygen cylinder",
    hi: () => "ऑक्सीजन सिलेंडर",
    kn: () => "ಆಕ್ಸಿಜನ್ ಸಿಲಿಂಡರ್",
    hiR: () => "oxygen cylinder",
    knR: () => "oxygen cylinder",
  },
  BLOOD: {
    en: (d) => (d ? `${d} blood` : "blood"),
    hi: (d) => (d ? `${d} खून` : "खून"),
    kn: (d) => (d ? `${d} ರಕ್ತ` : "ರಕ್ತ"),
    hiR: (d) => (d ? `${d} blood` : "blood"),
    knR: (d) => (d ? `${d} blood` : "blood"),
  },
  MEDICINE: {
    en: (d) => d ?? "the medicine",
    hi: (d) => d ?? "दवा",
    kn: (d) => d ?? "ಔಷಧಿ",
    hiR: (d) => d ?? "dawa",
    knR: (d) => d ?? "aushadhi",
  },
};

export const needText = (kind: NeedKind, lang: Lang | "hiR" | "knR", detail?: string) => NEED_TEXT[kind][lang](detail);

/** Short label for chips and cards. */
export const NEED_SHORT: Record<NeedKind, Record<Lang, string>> = {
  ICU: { en: "ICU bed", hi: "ICU बेड", kn: "ICU ಬೆಡ್" },
  ICU_VENTILATOR: { en: "ICU + ventilator", hi: "ICU + वेंटिलेटर", kn: "ICU + ವೆಂಟಿಲೇಟರ್" },
  NICU: { en: "NICU bed", hi: "NICU बेड", kn: "NICU ಬೆಡ್" },
  ER: { en: "Emergency bed", hi: "इमरजेंसी बेड", kn: "ಎಮರ್ಜೆನ್ಸಿ ಬೆಡ್" },
  OXYGEN: { en: "Oxygen cylinder", hi: "ऑक्सीजन सिलेंडर", kn: "ಆಕ್ಸಿಜನ್ ಸಿಲಿಂಡರ್" },
  BLOOD: { en: "Blood", hi: "खून", kn: "ರಕ್ತ" },
  MEDICINE: { en: "Medicine", hi: "दवा", kn: "ಔಷಧಿ" },
};
