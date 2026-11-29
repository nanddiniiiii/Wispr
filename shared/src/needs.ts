import type { Lang, NeedKind } from "./types";

/** How each bed type is said. hiR / knR are romanised, for phone-call transcripts. */
export const NEED_TEXT: Record<NeedKind, Record<Lang | "hiR" | "knR", string>> = {
  ICU: {
    en: "an ICU bed",
    hi: "ICU बेड",
    kn: "ICU ಬೆಡ್",
    hiR: "ICU bed",
    knR: "ICU bed",
  },
  ICU_VENTILATOR: {
    en: "an ICU bed with ventilator",
    hi: "वेंटिलेटर वाला ICU बेड",
    kn: "ವೆಂಟಿಲೇಟರ್ ಇರುವ ICU ಬೆಡ್",
    hiR: "ventilator wala ICU bed",
    knR: "ventilator iruva ICU bed",
  },
  NICU: {
    en: "a NICU bed",
    hi: "नवजात के लिए NICU बेड",
    kn: "ನವಜಾತ ಶಿಶುವಿಗೆ NICU ಬೆಡ್",
    hiR: "navjaat ke liye NICU bed",
    knR: "maguvige NICU bed",
  },
};

export const needText = (kind: NeedKind, lang: Lang | "hiR" | "knR") => NEED_TEXT[kind][lang];

/** Plural, for "No ICU beds nearby". */
export const NEED_PLURAL: Record<NeedKind, Record<Lang, string>> = {
  ICU: { en: "ICU beds", hi: "ICU बेड", kn: "ICU ಬೆಡ್" },
  ICU_VENTILATOR: { en: "ICU beds with ventilator", hi: "वेंटिलेटर वाले ICU बेड", kn: "ವೆಂಟಿಲೇಟರ್ ಇರುವ ICU ಬೆಡ್" },
  NICU: { en: "NICU beds", hi: "NICU बेड", kn: "NICU ಬೆಡ್" },
};

/** Short label for chips and the chart header. */
export const NEED_SHORT: Record<NeedKind, Record<Lang, string>> = {
  ICU: { en: "ICU bed", hi: "ICU बेड", kn: "ICU ಬೆಡ್" },
  ICU_VENTILATOR: { en: "ICU + ventilator", hi: "ICU + वेंटिलेटर", kn: "ICU + ವೆಂಟಿಲೇಟರ್" },
  NICU: { en: "NICU bed", hi: "NICU बेड", kn: "NICU ಬೆಡ್" },
};
