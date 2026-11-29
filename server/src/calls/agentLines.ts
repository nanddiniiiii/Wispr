import { isBedNeed, needText, type Lang, type NeedKind } from "@swarm/shared";

// What the calling agent says to a hospital / pharmacy / blood bank. It switches language if the front desk does.

type Vars = { need: NeedKind; detail?: string; age?: number; condition?: string; eta?: number };

// Romanised Hindi/Kannada: these lines are "spoken" on a phone call and shown in call transcripts.
const item = (v: Vars, l: Lang) => needText(v.need, l === "en" ? "en" : l === "hi" ? "hiR" : "knR", v.detail);

const T: Record<string, Record<Lang, (v: Vars) => string>> = {
  ask: {
    en: (v) => `Hello, I am an assistant calling for a patient's family. Do you have ${item(v, "en")} available right now?`,
    hi: (v) => `Namaste, main ek patient ki family ki taraf se assistant bol raha hoon. Kya abhi ${item(v, "hi")} available hai?`,
    kn: (v) => `Namaskara, naanu ondu patient family paravaagi assistant. Eega ${item(v, "kn")} ideya?`,
  },
  reask: {
    en: (v) => `I'm calling for a patient's family. Do you have ${item(v, "en")} available right now?`,
    hi: (v) => `Main patient ki family ke liye call kar raha hoon. Kya ${item(v, "hi")} abhi available hai?`,
    kn: (v) => `Patient family paravaagi call maadtiddini. ${item(v, "kn")} eega ideya?`,
  },
  yesno: {
    en: (v) => `Sorry, the line is bad. Is ${item(v, "en")} available now, yes or no?`,
    hi: (v) => `Sorry, line kharab hai. ${item(v, "hi")} abhi hai, haan ya nahi?`,
    kn: (v) => `Sorry, line sariyilla. ${item(v, "kn")} eega ideya, haudu athva illa?`,
  },
  contact: {
    en: () => "Thank you. Who should the family ask for?",
    hi: () => "Shukriya. Family kisse milein?",
    kn: () => "Dhanyavaada. Family yaarannu kelabeku?",
  },
  age: {
    en: (v) => (v.age === 0 ? "It's a newborn baby." : v.age ? `The patient is ${v.age} years old.` : "The family will share that on arrival."),
    hi: (v) => (v.age === 0 ? "Navjaat bachcha hai." : v.age ? `Patient ${v.age} saal ke hain.` : "Family aate hi bata degi."),
    kn: (v) => (v.age === 0 ? "Navajaata maguvu." : v.age ? `Patient ge ${v.age} varsha.` : "Family bandaaga heltaare."),
  },
  insurance: {
    en: () => "The family will share that on arrival.",
    hi: () => "Family aate hi bata degi.",
    kn: () => "Family bandaaga heltaare.",
  },
  what: {
    en: (v) => (v.condition ? `It's a ${v.condition}, needs ${item(v, "en")}.` : "The family will share the details on arrival."),
    hi: (v) => (v.condition ? `${v.condition} hai, ${item(v, "hi")} chahiye.` : "Family aate hi details bata degi."),
    kn: (v) => (v.condition ? `${v.condition}, ${item(v, "kn")} beku.` : "Family bandaaga details heltaare."),
  },
  thanks: { en: () => "Thank you.", hi: () => "Dhanyavaad.", kn: () => "Dhanyavaadagalu." },
  hold: {
    en: (v) =>
      isBedNeed(v.need)
        ? `A ${v.condition ?? "critical patient"} is on the way, arriving in about ${v.eta} minutes. Please keep the bed.`
        : `The family is on the way, arriving in about ${v.eta} minutes. Please keep ${item(v, "en")} aside for them.`,
    hi: (v) =>
      isBedNeed(v.need)
        ? `Ek ${v.condition ?? "critical patient"} raste mein hai, lagbhag ${v.eta} minute mein pahunchenge. Bed rakh lijiye.`
        : `Family raste mein hai, lagbhag ${v.eta} minute mein pahunchegi. ${item(v, "hi")} unke liye rakh lijiye.`,
    kn: (v) =>
      isBedNeed(v.need)
        ? `${v.condition ?? "Critical patient"} daariyalli idaare, suma ${v.eta} nimishadalli barthaare. Bed hold maadi.`
        : `Family daariyalli ide, suma ${v.eta} nimishadalli barthaare. ${item(v, "kn")} avarige eththi idi.`,
  },
};

export type AgentLine = keyof typeof T;

export function agentSays(line: AgentLine, lang: Lang, v: Vars): string {
  return T[line][lang](v);
}
