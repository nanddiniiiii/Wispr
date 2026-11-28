import type { BedType, Lang } from "@swarm/shared";

// What the calling agent says to hospitals. It switches language if the front desk does.

const BED: Record<Lang, Record<BedType, string>> = {
  en: { ICU: "an ICU bed", ICU_VENTILATOR: "an ICU bed with a ventilator", NICU: "a NICU bed" },
  hi: { ICU: "ICU bed", ICU_VENTILATOR: "ventilator wala ICU bed", NICU: "NICU bed" },
  kn: { ICU: "ICU bed", ICU_VENTILATOR: "ventilator ICU bed", NICU: "NICU bed" },
};

type Vars = { bed: BedType; age?: number; condition?: string; eta?: number };

const T: Record<string, Record<Lang, (v: Vars) => string>> = {
  ask: {
    en: (v) => `Hello, I am an assistant calling for a patient's family. Do you have ${BED.en[v.bed]} available right now?`,
    hi: (v) => `Namaste, main ek patient ki family ki taraf se assistant bol raha hoon. Kya abhi ${BED.hi[v.bed]} khaali hai?`,
    kn: (v) => `Namaskara, naanu ondu patient family paravaagi assistant. Eega ${BED.kn[v.bed]} ideya?`,
  },
  reask: {
    en: (v) => `I'm calling for a patient's family. Do you have ${BED.en[v.bed]} available right now?`,
    hi: (v) => `Main patient ki family ke liye call kar raha hoon. Kya ${BED.hi[v.bed]} abhi khaali hai?`,
    kn: (v) => `Patient family paravaagi call maadtiddini. ${BED.kn[v.bed]} eega ideya?`,
  },
  yesno: {
    en: (v) => `Sorry, the line is bad. Is ${BED.en[v.bed]} free now, yes or no?`,
    hi: (v) => `Sorry, line kharab hai. ${BED.hi[v.bed]} abhi khaali hai, haan ya nahi?`,
    kn: (v) => `Sorry, line sariyilla. ${BED.kn[v.bed]} eega ideya, haudu athva illa?`,
  },
  contact: {
    en: () => "Thank you. Who should the family ask for?",
    hi: () => "Shukriya. Family kisse milein?",
    kn: () => "Dhanyavaada. Family yaarannu kelabeku?",
  },
  age: {
    en: (v) => (v.age ? `The patient is ${v.age} years old.` : "The family will share that on arrival."),
    hi: (v) => (v.age ? `Patient ${v.age} saal ke hain.` : "Family aate hi bata degi."),
    kn: (v) => (v.age ? `Patient ge ${v.age} varsha.` : "Family bandaaga heltaare."),
  },
  insurance: {
    en: () => "The family will share that on arrival.",
    hi: () => "Family aate hi bata degi.",
    kn: () => "Family bandaaga heltaare.",
  },
  what: {
    en: (v) => (v.condition ? `It's a ${v.condition}, needs ${BED.en[v.bed]}.` : "The family will share the details on arrival."),
    hi: (v) => (v.condition ? `${v.condition} hai, ${BED.hi[v.bed]} chahiye.` : "Family aate hi details bata degi."),
    kn: (v) => (v.condition ? `${v.condition}, ${BED.kn[v.bed]} beku.` : "Family bandaaga details heltaare."),
  },
  thanks: { en: () => "Thank you.", hi: () => "Dhanyavaad.", kn: () => "Dhanyavaadagalu." },
  holdBed: {
    en: (v) => `A ${v.condition ?? "critical patient"} is on the way, arriving in about ${v.eta} minutes. Please keep the bed.`,
    hi: (v) => `Ek ${v.condition ?? "critical patient"} raste mein hai, lagbhag ${v.eta} minute mein pahunchenge. Bed rakh lijiye.`,
    kn: (v) => `${v.condition ?? "Critical patient"} daariyalli idaare, suma ${v.eta} nimishadalli barthaare. Bed hold maadi.`,
  },
};

export type AgentLine = keyof typeof T;

export function agentSays(line: AgentLine, lang: Lang, v: Vars): string {
  return T[line][lang](v);
}
