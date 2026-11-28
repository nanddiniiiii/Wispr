import type { BedType, Lang } from "@swarm/shared";

/**
 * Everything the app SAYS to the user.
 * Each phrase has: English, Hindi + Kannada in their own script (shown on screen, and spoken
 * when the device has a Hindi/Kannada voice), and romanised versions (spoken by an Indian
 * English voice when no native voice is installed).
 */
export interface Phrase {
  en: string;
  hi: string;
  kn: string;
  hiR: string;
  knR: string;
}

const p = (en: string, hi: string, kn: string, hiR: string, knR: string): Phrase => ({ en, hi, kn, hiR, knR });

export const join = (...parts: Phrase[]): Phrase => ({
  en: parts.map((x) => x.en).join(" "),
  hi: parts.map((x) => x.hi).join(" "),
  kn: parts.map((x) => x.kn).join(" "),
  hiR: parts.map((x) => x.hiR).join(" "),
  knR: parts.map((x) => x.knR).join(" "),
});

/** Text to show on screen. */
export const shown = (ph: Phrase, lang: Lang) => ph[lang];
/** Romanised fallback for speaking. */
export const roman = (ph: Phrase, lang: Lang) => (lang === "hi" ? ph.hiR : lang === "kn" ? ph.knR : ph.en);

const BED: Record<"en" | "hi" | "kn" | "hiR" | "knR", Record<BedType, string>> = {
  en: { ICU: "an ICU bed", ICU_VENTILATOR: "an ICU bed with a ventilator", NICU: "a NICU bed" },
  hi: { ICU: "ICU बेड", ICU_VENTILATOR: "वेंटिलेटर वाला ICU बेड", NICU: "NICU बेड" },
  kn: { ICU: "ICU ಬೆಡ್", ICU_VENTILATOR: "ವೆಂಟಿಲೇಟರ್ ಇರುವ ICU ಬೆಡ್", NICU: "NICU ಬೆಡ್" },
  hiR: { ICU: "ICU bed", ICU_VENTILATOR: "ventilator wala ICU bed", NICU: "NICU bed" },
  knR: { ICU: "ICU bed", ICU_VENTILATOR: "ventilator iruva ICU bed", NICU: "NICU bed" },
};

export const SAY = {
  hint: p("Tell me what bed you need and where.", "बताइए कौन-सा बेड चाहिए और कहाँ।", "ಯಾವ ಬೆಡ್ ಬೇಕು, ಎಲ್ಲಿ ಅಂತ ಹೇಳಿ.", "Bataiye kaunsa bed chahiye aur kahan.", "Yaava bed beku, elli antha heli."),
  whichArea: p("Which area are you in?", "आप किस इलाक़े में हैं?", "ನೀವು ಯಾವ ಏರಿಯಾದಲ್ಲಿ ಇದ್ದೀರಿ?", "Aap kis ilaake mein hain?", "Neevu yaava area alli iddira?"),
  noisy: p(
    "Sorry, it's noisy. Please say just the area name.",
    "माफ़ कीजिए, बहुत शोर है। सिर्फ़ इलाक़े का नाम बोलिए।",
    "ಕ್ಷಮಿಸಿ, ತುಂಬಾ ಗದ್ದಲ ಇದೆ. ಏರಿಯಾ ಹೆಸರು ಮಾತ್ರ ಹೇಳಿ.",
    "Maaf kijiye, bahut shor hai. Sirf ilaake ka naam boliye.",
    "Kshamisi, thumba gaddala ide. Area hesaru maatra heli.",
  ),
  noArea: p("I couldn't find that area. Please pick one.", "वह इलाक़ा नहीं मिला। एक चुनिए।", "ಆ ಏರಿಯಾ ಸಿಗಲಿಲ್ಲ. ಒಂದನ್ನು ಆರಿಸಿ.", "Woh ilaaka nahi mila. Ek chuniye.", "Aa area sigalilla. Ondannu aarisi."),
  confirm: (bed: BedType, area: string) =>
    p(
      `Searching for ${BED.en[bed]} near ${area}. Starting calls now.`,
      `${area} के पास ${BED.hi[bed]} ढूँढ रहा हूँ। कॉल शुरू कर रहा हूँ।`,
      `${area} ಹತ್ತಿರ ${BED.kn[bed]} ಹುಡುಕುತ್ತಿದ್ದೇನೆ. ಕರೆಗಳನ್ನು ಶುರು ಮಾಡುತ್ತಿದ್ದೇನೆ.`,
      `${area} ke paas ${BED.hiR[bed]} dhoondh raha hoon. Calls shuru kar raha hoon.`,
      `${area} hattira ${BED.knR[bed]} hudukuttiddene. Calls shuru maaduttiddene.`,
    ),
  cancelled: p("Okay, cancelled.", "ठीक है, रद्द कर दिया।", "ಸರಿ, ರದ್ದು ಮಾಡಿದೆ.", "Theek hai, cancel kar diya.", "Sari, raddu maadide."),
  whatChange: p("Okay. Tell me the area again.", "ठीक है। इलाक़ा फिर से बोलिए।", "ಸರಿ. ಏರಿಯಾ ಮತ್ತೆ ಹೇಳಿ.", "Theek hai. Ilaaka phir se boliye.", "Sari. Area matte heli."),
  firstBed: p("Found one bed already, still checking others.", "एक बेड मिल गया, बाक़ी देख रहा हूँ।", "ಒಂದು ಬೆಡ್ ಸಿಕ್ಕಿದೆ, ಉಳಿದವನ್ನು ನೋಡುತ್ತಿದ್ದೇನೆ.", "Ek bed mil gaya, baaki dekh raha hoon.", "Ondu bed sikkide, ulidavannu noduttiddene."),
  stopped: p("Stopped all calls.", "सारी कॉल रोक दीं।", "ಎಲ್ಲ ಕರೆಗಳನ್ನು ನಿಲ್ಲಿಸಿದೆ.", "Saari calls rok di.", "Ella karegalannu nillisidene."),
  emergency: p(
    "Call 108 now for an ambulance. I'll keep searching for a bed.",
    "अभी 108 पर एम्बुलेंस के लिए कॉल कीजिए। मैं बेड ढूँढता रहूँगा।",
    "ಈಗಲೇ ಆಂಬುಲೆನ್ಸ್‌ಗಾಗಿ 108 ಗೆ ಕರೆ ಮಾಡಿ. ನಾನು ಬೆಡ್ ಹುಡುಕುತ್ತಲೇ ಇರುತ್ತೇನೆ.",
    "Abhi 108 par ambulance ke liye call kijiye. Main bed dhoondhta rahunga.",
    "Eegale ambulance gaagi 108 ge kare maadi. Naanu bed hudukuttale iruttene.",
  ),
  noBeds: p(
    "No ICU beds nearby. Search a bigger area?",
    "पास में कोई ICU बेड नहीं मिला। बड़े इलाक़े में खोजूँ?",
    "ಹತ್ತಿರ ಯಾವ ICU ಬೆಡ್ ಸಿಗಲಿಲ್ಲ. ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಲೇ?",
    "Paas mein koi ICU bed nahi mila. Bade ilaake mein khojoon?",
    "Hattira yaava ICU bed sigalilla. Dodda pradeshadalli hudukale?",
  ),
  nextPrompt: p(
    "Say call the first one, directions, or search a bigger area.",
    "बोलिए: पहले वाले को कॉल करो, रास्ता दिखाओ, या बड़े इलाक़े में खोजो।",
    "ಹೇಳಿ: ಮೊದಲನೇದಕ್ಕೆ ಕರೆ ಮಾಡಿ, ದಾರಿ ತೋರಿಸಿ, ಅಥವಾ ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಿ.",
    "Boliye: pehle wale ko call karo, raasta dikhao, ya bade ilaake mein khojo.",
    "Heli: modalanedakke kare maadi, daari thorisi, athava dodda pradeshadalli huduki.",
  ),
  holding: (name: string) =>
    p(
      `Calling ${name} to hold the bed.`,
      `${name} को बेड रोकने के लिए कॉल कर रहा हूँ।`,
      `ಬೆಡ್ ಹಿಡಿದಿಡಲು ${name} ಗೆ ಕರೆ ಮಾಡುತ್ತಿದ್ದೇನೆ.`,
      `${name} ko bed rokne ke liye call kar raha hoon.`,
      `Bed hidididalu ${name} ge kare maaduttiddene.`,
    ),
  kept: (name: string, contact?: string) =>
    p(
      `${name} is keeping the bed.${contact ? ` Ask for ${contact}.` : ""} Directions are on your screen.`,
      `${name} बेड रख रहा है।${contact ? ` ${contact} से मिलिए।` : ""} रास्ता स्क्रीन पर है।`,
      `${name} ಬೆಡ್ ಹಿಡಿದಿಟ್ಟಿದೆ.${contact ? ` ${contact} ಅವರನ್ನು ಕೇಳಿ.` : ""} ದಾರಿ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿದೆ.`,
      `${name} bed rakh raha hai.${contact ? ` ${contact} se miliye.` : ""} Raasta screen par hai.`,
      `${name} bed hididittide.${contact ? ` ${contact} avarannu keli.` : ""} Daari screen alli ide.`,
    ),
  gone: (next?: string) =>
    p(
      `That bed was just taken.${next ? ` Should I call ${next}?` : " Should I search a bigger area?"}`,
      `वह बेड अभी भर गया।${next ? ` क्या ${next} को कॉल करूँ?` : " बड़े इलाक़े में खोजूँ?"}`,
      `ಆ ಬೆಡ್ ಈಗಷ್ಟೇ ಹೋಯಿತು.${next ? ` ${next} ಗೆ ಕರೆ ಮಾಡಲೇ?` : " ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಲೇ?"}`,
      `Woh bed abhi bhar gaya.${next ? ` Kya ${next} ko call karoon?` : " Bade ilaake mein khojoon?"}`,
      `Aa bed eegashte hoyitu.${next ? ` ${next} ge kare maadale?` : " Dodda pradeshadalli hudukale?"}`,
    ),
  unconfirmed: p(
    "I couldn't confirm the bed. Please call them directly.",
    "बेड की पुष्टि नहीं हो पाई। सीधे कॉल कीजिए।",
    "ಬೆಡ್ ಖಚಿತವಾಗಲಿಲ್ಲ. ನೇರವಾಗಿ ಕರೆ ಮಾಡಿ.",
    "Bed confirm nahi ho paaya. Seedhe call kijiye.",
    "Bed khachitavagalilla. Neravaagi kare maadi.",
  ),
  repeatSlow: p("Sorry, I didn't hear you.", "माफ़ कीजिए, सुनाई नहीं दिया।", "ಕ್ಷಮಿಸಿ, ಕೇಳಿಸಲಿಲ್ಲ.", "Maaf kijiye, sunai nahi diya.", "Kshamisi, kelisalilla."),
  tapInstead: p("You can also tap an option.", "आप कोई विकल्प टैप भी कर सकते हैं।", "ಆಯ್ಕೆಯನ್ನು ಟ್ಯಾಪ್ ಕೂಡ ಮಾಡಬಹುದು.", "Aap koi option tap bhi kar sakte hain.", "Option tap kooda maadabahudu."),
  sharing: p("Opening WhatsApp to share.", "WhatsApp खोल रहा हूँ।", "WhatsApp ತೆರೆಯುತ್ತಿದ್ದೇನೆ.", "WhatsApp khol raha hoon.", "WhatsApp tereyuttiddene."),
  directions: p("Directions are on your screen.", "रास्ता स्क्रीन पर है।", "ದಾರಿ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿದೆ.", "Raasta screen par hai.", "Daari screen alli ide."),
};

export interface OptionInfo {
  name: string;
  area: string;
  km: number;
  status: string;
  contact?: string;
  timeHint?: string;
  note?: string;
}

/** Spoken summary of the top options. */
export function summaryPhrase(options: OptionInfo[]): Phrase {
  if (!options.length) return SAY.noBeds;
  const parts = options.map((o): Phrase => {
    if (o.status === "AVAILABLE") {
      return p(
        `${o.name}, ${o.area}, ${o.km} kilometres, has a bed${o.contact ? `, ask for ${o.contact}` : ""}.`,
        `${o.name}, ${o.area}, ${o.km} किलोमीटर, बेड खाली है${o.contact ? `, ${o.contact} से मिलिए` : ""}।`,
        `${o.name}, ${o.area}, ${o.km} ಕಿಲೋಮೀಟರ್, ಬೆಡ್ ಇದೆ${o.contact ? `, ${o.contact} ಅವರನ್ನು ಕೇಳಿ` : ""}.`,
        `${o.name}, ${o.area}, ${o.km} kilometre, bed khaali hai${o.contact ? `, ${o.contact} se miliye` : ""}.`,
        `${o.name}, ${o.area}, ${o.km} kilometre, bed ide${o.contact ? `, ${o.contact} avarannu keli` : ""}.`,
      );
    }
    if (o.note?.startsWith("Unclear")) {
      return p(
        `${o.name}: the answer was unclear, call to confirm.`,
        `${o.name}: जवाब साफ़ नहीं था, पुष्टि के लिए कॉल करें।`,
        `${o.name}: ಉತ್ತರ ಸ್ಪಷ್ಟವಾಗಿರಲಿಲ್ಲ, ಖಚಿತಪಡಿಸಲು ಕರೆ ಮಾಡಿ.`,
        `${o.name}: jawaab saaf nahi tha, confirm karne ke liye call karein.`,
        `${o.name}: uttara spashtavagiralilla, kare maadi.`,
      );
    }
    if (o.note && !o.note.startsWith("May have")) {
      return p(
        `${o.name}: ${o.note.toLowerCase()}.`,
        `${o.name}: दूसरी तरह का बेड खाली है।`,
        `${o.name}: ಬೇರೆ ರೀತಿಯ ಬೆಡ್ ಖಾಲಿ ಇದೆ.`,
        `${o.name}: doosri tarah ka bed khaali hai.`,
        `${o.name}: bere reetiya bed khaali ide.`,
      );
    }
    const h = o.timeHint?.match(/\d+/)?.[0];
    return p(
      `${o.name} may have one ${o.timeHint && o.timeHint !== "later" ? o.timeHint : "later"}.`,
      `${o.name} में ${h ? `लगभग ${h} घंटे में` : "बाद में"} बेड मिल सकता है।`,
      `${o.name} ನಲ್ಲಿ ${h ? `ಸುಮಾರು ${h} ಗಂಟೆಯಲ್ಲಿ` : "ನಂತರ"} ಬೆಡ್ ಸಿಗಬಹುದು.`,
      `${o.name} mein ${h ? `lagbhag ${h} ghante mein` : "baad mein"} bed mil sakta hai.`,
      `${o.name} nalli ${h ? `sumaaru ${h} ganteyalli` : "nantara"} bed sigabahudu.`,
    );
  });
  const head = options.some((o) => o.status === "AVAILABLE")
    ? p("Here's what I found.", "यह मिला।", "ಇದು ಸಿಕ್ಕಿತು.", "Yeh mila.", "Idu sikkitu.")
    : p("No bed is free right now, but:", "अभी कोई बेड खाली नहीं, लेकिन:", "ಈಗ ಯಾವ ಬೆಡ್ ಖಾಲಿ ಇಲ್ಲ, ಆದರೆ:", "Abhi koi bed khaali nahi, lekin:", "Eega yaava bed khaali illa, aadare:");
  return join(head, ...parts);
}
