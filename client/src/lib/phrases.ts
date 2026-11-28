import type { BedType, Lang } from "@swarm/shared";

// Everything the app says to the USER, in the language they mostly spoke.
// Hindi and Kannada are romanised so any Indian English voice can read them aloud.

const BED: Record<Lang, Record<BedType, string>> = {
  en: { ICU: "an ICU bed", ICU_VENTILATOR: "an ICU bed with a ventilator", NICU: "a NICU bed" },
  hi: { ICU: "ICU bed", ICU_VENTILATOR: "ventilator wala ICU bed", NICU: "NICU bed" },
  kn: { ICU: "ICU bed", ICU_VENTILATOR: "ventilator ICU bed", NICU: "NICU bed" },
};

export const bedPhrase = (lang: Lang, b: BedType) => BED[lang][b];

type P = Record<Lang, string>;
const p = (en: string, hi: string, kn: string): P => ({ en, hi, kn });

export const SAY = {
  hint: p("Tell me what bed you need and where.", "Bataiye kaunsa bed chahiye aur kahan.", "Yaava bed beku, elli antha heli."),
  whichArea: p("Which area are you in?", "Aap kis area mein hain?", "Neevu yaava area alli iddira?"),
  noisy: p("Sorry, it's noisy. Please say just the area name.", "Sorry, bahut shor hai. Sirf area ka naam boliye.", "Sorry, thumba noise ide. Area hesaru maatra heli."),
  noArea: p("I couldn't find that area. Please pick one.", "Woh area nahi mila. Ek chuniye.", "Aa area sikkilla. Ondu aarisi."),
  confirm: (lang: Lang, bed: BedType, area: string) =>
    ({
      en: `Searching for ${BED.en[bed]} near ${area}. Starting calls now.`,
      hi: `${area} ke paas ${BED.hi[bed]} dhoondh raha hoon. Calls shuru kar raha hoon.`,
      kn: `${area} hattira ${BED.kn[bed]} hudukuttiddini. Calls shuru maadtiddini.`,
    })[lang],
  cancelled: p("Okay, cancelled.", "Theek hai, cancel kar diya.", "Sari, cancel maadide."),
  whatChange: p("Okay. Tell me the area again.", "Theek hai. Area phir se boliye.", "Sari. Area matte heli."),
  firstBed: p("Found one bed already, still checking others.", "Ek bed mil gaya, baaki check kar raha hoon.", "Ondu bed sikkide, ulidavu check maadtiddini."),
  stopped: p("Stopped all calls.", "Saari calls rok di.", "Ella calls nillisidini."),
  emergency: p(
    "Call 108 now for an ambulance. I'll keep searching for a bed.",
    "Abhi 108 pe call kariye ambulance ke liye. Main bed dhoondhta rahunga.",
    "Eega 108 ge call maadi ambulance ge. Naanu bed hudukta irtini.",
  ),
  noBeds: p("No ICU beds nearby. Search a bigger area?", "Paas mein koi ICU bed nahi. Bada area search karun?", "Hattira ICU bed illa. Doddadu area search maadla?"),
  nextPrompt: p("Say call the first one, directions, or search a bigger area.", "Boliye pehla wala call karo, rasta dikhao, ya bada area.", "Heli modalane call maadi, daari thorisi, athva doddadu area."),
  holding: (lang: Lang, name: string) =>
    ({ en: `Calling ${name} to hold the bed.`, hi: `${name} ko bed rakhne ke liye call kar raha hoon.`, kn: `Bed hold maadalu ${name} ge call maadtiddini.` })[lang],
  kept: (lang: Lang, name: string, contact?: string) =>
    ({
      en: `${name} is keeping the bed.${contact ? ` Ask for ${contact}.` : ""} Directions are on your screen.`,
      hi: `${name} bed rakh raha hai.${contact ? ` ${contact} se miliye.` : ""} Rasta screen par hai.`,
      kn: `${name} bed hold maadtide.${contact ? ` ${contact} avarannu kelee.` : ""} Daari screen alli ide.`,
    })[lang],
  gone: (lang: Lang, next?: string) =>
    ({
      en: `That bed was just taken.${next ? ` Should I call ${next}?` : " Should I search a bigger area?"}`,
      hi: `Woh bed abhi chala gaya.${next ? ` Kya main ${next} ko call karun?` : " Bada area search karun?"}`,
      kn: `Aa bed eega hoytu.${next ? ` ${next} ge call maadla?` : " Doddadu area search maadla?"}`,
    })[lang],
  unconfirmed: p("I couldn't confirm the bed. Please call them directly.", "Bed confirm nahi hua. Seedha call kariye.", "Bed confirm aagilla. Neravaagi call maadi."),
  repeatSlow: p("Sorry, I didn't hear you.", "Sorry, sunai nahi diya.", "Sorry, kelisalilla."),
  tapInstead: p("You can also tap an option.", "Aap option tap bhi kar sakte hain.", "Option tap kooda maadabahudu."),
  sharing: p("Opening WhatsApp to share.", "WhatsApp khol raha hoon.", "WhatsApp open maadtiddini."),
  directions: p("Opening directions.", "Rasta khol raha hoon.", "Daari open maadtiddini."),
};

/** Spoken summary of the top options. */
export function summarySpeech(
  lang: Lang,
  options: { name: string; area: string; km: number; status: string; contact?: string; timeHint?: string; note?: string }[],
): string {
  if (!options.length) return SAY.noBeds[lang];
  const parts = options.map((o) => {
    if (o.status === "AVAILABLE") {
      return { en: `${o.name}, ${o.area}, ${o.km} kilometres, has a bed${o.contact ? `, ask for ${o.contact}` : ""}.`, hi: `${o.name}, ${o.area}, ${o.km} kilometre, bed hai${o.contact ? `, ${o.contact} se miliye` : ""}.`, kn: `${o.name}, ${o.area}, ${o.km} kilometre, bed ide${o.contact ? `, ${o.contact} avarannu kelee` : ""}.` }[lang];
    }
    const later = o.timeHint && o.timeHint !== "later" ? o.timeHint : "later";
    if (o.note && !o.note.startsWith("May have")) {
      return { en: `${o.name}: ${o.note.toLowerCase()}.`, hi: `${o.name}: ${o.note.toLowerCase()}.`, kn: `${o.name}: ${o.note.toLowerCase()}.` }[lang];
    }
    return { en: `${o.name} may have one ${later}.`, hi: `${o.name} mein ${later} ho sakta hai.`, kn: `${o.name} alli ${later} sikkabahudu.` }[lang];
  });
  const head = options.some((o) => o.status === "AVAILABLE")
    ? { en: "Here's what I found.", hi: "Yeh mila.", kn: "Idu sikkide." }[lang]
    : { en: "No bed is free right now, but:", hi: "Abhi koi bed khaali nahi, lekin:", kn: "Eega yaava bed illa, aadre:" }[lang];
  return `${head} ${parts.join(" ")}`;
}
