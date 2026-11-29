import { NEED_PLURAL, needText, type Lang, type NeedKind } from "@swarm/shared";

/**
 * Everything the app SAYS to the user. English lines are the brief's own words.
 * Each phrase has: English, Hindi + Kannada in their own script (shown on screen, and spoken by Sarvam or a
 * native device voice), and romanised versions (spoken by an Indian English voice when nothing else exists).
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

const N = (need: NeedKind) => ({
  en: needText(need, "en"),
  hi: needText(need, "hi"),
  kn: needText(need, "kn"),
  hiR: needText(need, "hiR"),
  knR: needText(need, "knR"),
});

const WORDS = ["zero", "one", "two", "three", "four", "five", "six"];
const inHours = (h?: number) => (h ? `in ${h === 1 ? "an hour" : `${WORDS[h] ?? h} hours`}` : "later");

export const SAY = {
  hint: p("Tell me which bed you need and where.", "बताइए कौन-सा बेड चाहिए और कहाँ।", "ಯಾವ ಬೆಡ್ ಬೇಕು, ಎಲ್ಲಿ ಅಂತ ಹೇಳಿ.", "Bataiye kaun sa bed chahiye aur kahan.", "Yaava bed beku, elli antha heli."),
  whichArea: p("Which area are you in?", "आप किस इलाक़े में हैं?", "ನೀವು ಯಾವ ಏರಿಯಾದಲ್ಲಿ ಇದ್ದೀರಿ?", "Aap kis ilaake mein hain?", "Neevu yaava area alli iddira?"),
  noisy: p(
    "Sorry, it is noisy. Please say just the area name.",
    "माफ़ कीजिए, बहुत शोर है। सिर्फ़ इलाक़े का नाम बोलिए।",
    "ಕ್ಷಮಿಸಿ, ತುಂಬಾ ಗದ್ದಲ ಇದೆ. ಏರಿಯಾ ಹೆಸರು ಮಾತ್ರ ಹೇಳಿ.",
    "Maaf kijiye, bahut shor hai. Sirf ilaake ka naam boliye.",
    "Kshamisi, thumba gaddala ide. Area hesaru maatra heli.",
  ),
  noisyCommand: p(
    "Sorry, it is noisy. Please say that again, or tap a button.",
    "माफ़ कीजिए, बहुत शोर है। फिर से बोलिए, या बटन दबाइए।",
    "ಕ್ಷಮಿಸಿ, ತುಂಬಾ ಗದ್ದಲ ಇದೆ. ಮತ್ತೆ ಹೇಳಿ, ಅಥವಾ ಬಟನ್ ಒತ್ತಿ.",
    "Maaf kijiye, bahut shor hai. Phir se boliye, ya button dabaiye.",
    "Kshamisi, thumba gaddala ide. Matte heli, athava button otti.",
  ),
  unknownArea: (place: string) =>
    p(
      `I don't have hospitals for ${place}. Please pick one of these areas.`,
      `${place} के लिए अस्पताल नहीं हैं। इनमें से कोई इलाक़ा चुनिए।`,
      `${place} ಗೆ ಆಸ್ಪತ್ರೆಗಳಿಲ್ಲ. ಈ ಏರಿಯಾಗಳಲ್ಲಿ ಒಂದನ್ನು ಆರಿಸಿ.`,
      `${place} ke liye hospital nahi hain. Inmein se koi ilaaka chuniye.`,
      `${place} ge hospital illa. Ee area galalli ondannu aarisi.`,
    ),
  pickArea: p("I couldn't match that area. Please pick one.", "वह इलाक़ा नहीं मिला। एक चुनिए।", "ಆ ಏರಿಯಾ ಸಿಗಲಿಲ್ಲ. ಒಂದನ್ನು ಆರಿಸಿ.", "Woh ilaaka nahi mila. Ek chuniye.", "Aa area sigalilla. Ondannu aarisi."),
  confirm: (need: NeedKind, area: string) => {
    const n = N(need);
    return p(
      `Searching for ${n.en} near ${area}. Starting calls now.`,
      `${area} के पास ${n.hi} ढूँढ रहा हूँ। कॉल शुरू कर रहा हूँ।`,
      `${area} ಹತ್ತಿರ ${n.kn} ಹುಡುಕುತ್ತಿದ್ದೇನೆ. ಕರೆಗಳನ್ನು ಶುರು ಮಾಡುತ್ತಿದ್ದೇನೆ.`,
      `${area} ke paas ${n.hiR} dhoondh raha hoon. Calls shuru kar raha hoon.`,
      `${area} hattira ${n.knR} hudukuttiddene. Calls shuru maaduttiddene.`,
    );
  },
  locating: p("Getting your location.", "आपकी लोकेशन ले रहा हूँ।", "ನಿಮ್ಮ ಸ್ಥಳ ಪಡೆಯುತ್ತಿದ್ದೇನೆ.", "Aapki location le raha hoon.", "Nimma location padeyuttiddene."),
  locationOff: p(
    "I couldn't get your location. Which area are you in?",
    "आपकी लोकेशन नहीं मिली। आप किस इलाक़े में हैं?",
    "ನಿಮ್ಮ ಸ್ಥಳ ಸಿಗಲಿಲ್ಲ. ನೀವು ಯಾವ ಏರಿಯಾದಲ್ಲಿ ಇದ್ದೀರಿ?",
    "Aapki location nahi mili. Aap kis ilaake mein hain?",
    "Nimma location sigalilla. Neevu yaava area alli iddira?",
  ),
  noPlaces: p(
    "No hospitals within 10 kilometres. Search a bigger area?",
    "10 किलोमीटर के अंदर कोई अस्पताल नहीं। बड़े इलाक़े में खोजूँ?",
    "10 ಕಿಲೋಮೀಟರ್ ಒಳಗೆ ಯಾವ ಆಸ್ಪತ್ರೆಯೂ ಇಲ್ಲ. ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಲೇ?",
    "10 kilometre ke andar koi hospital nahi. Bade ilaake mein khojoon?",
    "10 kilometre olage yaava hospital illa. Dodda pradeshadalli hudukale?",
  ),
  busy: p("Too many searches from this device. Please wait a few minutes.", "इस डिवाइस से बहुत खोजें हुईं। कुछ मिनट रुकिए।", "ಈ ಸಾಧನದಿಂದ ತುಂಬಾ ಹುಡುಕಾಟ. ಕೆಲವು ನಿಮಿಷ ಕಾಯಿರಿ.", "Is device se bahut searches hui. Kuch minute rukiye.", "Ee device inda thumba hudukata. Kelavu nimisha kaayiri."),
  cancelled: p("Okay, cancelled.", "ठीक है, रद्द कर दिया।", "ಸರಿ, ರದ್ದು ಮಾಡಿದೆ.", "Theek hai, cancel kar diya.", "Sari, raddu maadide."),
  whatChange: p("Okay. Which area are you in?", "ठीक है। आप किस इलाक़े में हैं?", "ಸರಿ. ನೀವು ಯಾವ ಏರಿಯಾದಲ್ಲಿ ಇದ್ದೀರಿ?", "Theek hai. Aap kis ilaake mein hain?", "Sari. Neevu yaava area alli iddira?"),
  firstBed: p("Found one bed already, still checking others.", "एक बेड मिल गया, बाक़ी देख रहा हूँ।", "ಒಂದು ಬೆಡ್ ಸಿಕ್ಕಿದೆ, ಉಳಿದವನ್ನು ನೋಡುತ್ತಿದ್ದೇನೆ.", "Ek bed mil gaya, baaki dekh raha hoon.", "Ondu bed sikkide, ulidavannu noduttiddene."),
  stopped: p("Stopped all calls.", "सारी कॉल रोक दीं।", "ಎಲ್ಲ ಕರೆಗಳನ್ನು ನಿಲ್ಲಿಸಿದೆ.", "Saari calls rok di.", "Ella karegalannu nillisidene."),
  emergency: p(
    "Call 108 now for an ambulance. I'll keep searching for a bed.",
    "अभी 108 पर एम्बुलेंस के लिए कॉल कीजिए। मैं बेड ढूँढता रहूँगा।",
    "ಈಗಲೇ ಆಂಬುಲೆನ್ಸ್‌ಗಾಗಿ 108 ಗೆ ಕರೆ ಮಾಡಿ. ನಾನು ಬೆಡ್ ಹುಡುಕುತ್ತಲೇ ಇರುತ್ತೇನೆ.",
    "Abhi 108 par ambulance ke liye call kijiye. Main bed dhoondhta rahunga.",
    "Eegale ambulance gaagi 108 ge kare maadi. Naanu bed hudukuttale iruttene.",
  ),
  noBeds: (need: NeedKind) =>
    p(
      `No ${NEED_PLURAL[need].en} nearby. Search a bigger area?`,
      `पास में कोई ${NEED_PLURAL[need].hi} नहीं। बड़े इलाक़े में खोजूँ?`,
      `ಹತ್ತಿರ ಯಾವ ${NEED_PLURAL[need].kn} ಇಲ್ಲ. ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಲೇ?`,
      `Paas mein koi ${needText(need, "hiR")} nahi. Bade ilaake mein khojoon?`,
      `Hattira yaava ${needText(need, "knR")} illa. Dodda pradeshadalli hudukale?`,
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
      `Calling ${name} to keep the bed.`,
      `बेड रखवाने के लिए ${name} को कॉल कर रहा हूँ।`,
      `ಬೆಡ್ ಹಿಡಿದಿಡಲು ${name} ಗೆ ಕರೆ ಮಾಡುತ್ತಿದ್ದೇನೆ.`,
      `Bed rakhwane ke liye ${name} ko call kar raha hoon.`,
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
      `That bed is gone.${next ? ` Should I call ${next}?` : " Should I search a bigger area?"}`,
      `वह बेड चला गया।${next ? ` क्या ${next} को कॉल करूँ?` : " बड़े इलाक़े में खोजूँ?"}`,
      `ಆ ಬೆಡ್ ಹೋಯಿತು.${next ? ` ${next} ಗೆ ಕರೆ ಮಾಡಲೇ?` : " ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಲೇ?"}`,
      `Woh bed chala gaya.${next ? ` Kya ${next} ko call karoon?` : " Bade ilaake mein khojoon?"}`,
      `Aa bed hoyitu.${next ? ` ${next} ge kare maadale?` : " Dodda pradeshadalli hudukale?"}`,
    ),
  notYet: (name: string, next?: string) =>
    p(
      `${name} still has no bed free.${next ? ` Should I call ${next}?` : " Should I search a bigger area?"}`,
      `${name} में अभी भी बेड खाली नहीं।${next ? ` क्या ${next} को कॉल करूँ?` : " बड़े इलाक़े में खोजूँ?"}`,
      `${name} ನಲ್ಲಿ ಇನ್ನೂ ಬೆಡ್ ಖಾಲಿ ಇಲ್ಲ.${next ? ` ${next} ಗೆ ಕರೆ ಮಾಡಲೇ?` : " ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಲೇ?"}`,
      `${name} mein abhi bhi bed khaali nahi.${next ? ` Kya ${next} ko call karoon?` : " Bade ilaake mein khojoon?"}`,
      `${name} nalli innu bed khaali illa.${next ? ` ${next} ge kare maadale?` : " Dodda pradeshadalli hudukale?"}`,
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
  directions: p("Directions are on your screen.", "रास्ता स्क्रीन पर है।", "ದಾರಿ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿದೆ.", "Raasta screen par hai.", "Daari screen alli ide."),
  timedOut: p("Three minutes are up, so here is what I have.", "तीन मिनट हो गए, जो मिला वह यह है।", "ಮೂರು ನಿಮಿಷ ಆಯಿತು, ಸಿಕ್ಕಿದ್ದು ಇದು.", "Teen minute ho gaye, jo mila woh yeh hai.", "Mooru nimisha aayitu, sikkiddu idu."),
};

export interface OptionInfo {
  short: string;
  area: string;
  km: number;
  status: string;
  contact?: string;
  hours?: number;
  note?: string;
}

const kmText = (km: number) => `${km < 10 ? km.toFixed(1).replace(/\.0$/, "") : Math.round(km)} km`;

/**
 * Spoken summary of the top options, in the brief's form:
 * "Sunrise, Whitefield, 1 km, has a bed, ask for Dr. Shah. Lakeview, Marathahalli, may have one in two hours."
 */
export function summaryPhrase(options: OptionInfo[], need: NeedKind): Phrase {
  if (!options.length) return SAY.noBeds(need);
  const parts = options.map((o): Phrase => {
    const head = `${o.short}, ${o.area}, ${kmText(o.km)}`;
    if (o.status === "AVAILABLE") {
      return p(
        `${head}, has a bed${o.contact ? `, ask for ${o.contact}` : ""}.`,
        `${head}, बेड है${o.contact ? `, ${o.contact} से मिलिए` : ""}।`,
        `${head}, ಬೆಡ್ ಇದೆ${o.contact ? `, ${o.contact} ಅವರನ್ನು ಕೇಳಿ` : ""}.`,
        `${head}, bed hai${o.contact ? `, ${o.contact} se miliye` : ""}.`,
        `${head}, bed ide${o.contact ? `, ${o.contact} avarannu keli` : ""}.`,
      );
    }
    if (o.note && !o.note.startsWith("May have")) {
      const note = o.note.replace(/\.$/, "").toLowerCase();
      return p(
        `${head}, maybe: ${note}.`,
        `${head}, शायद: ${o.note.replace(/\.$/, "")}।`,
        `${head}, ಬಹುಶಃ: ${o.note.replace(/\.$/, "")}.`,
        `${head}, shayad: ${note}.`,
        `${head}, bahushaha: ${note}.`,
      );
    }
    const h = o.hours;
    return p(
      `${head}, may have one ${inHours(h)}.`,
      `${head}, ${h ? `लगभग ${h} घंटे में` : "बाद में"} बेड मिल सकता है।`,
      `${head}, ${h ? `ಸುಮಾರು ${h} ಗಂಟೆಯಲ್ಲಿ` : "ನಂತರ"} ಬೆಡ್ ಸಿಗಬಹುದು.`,
      `${head}, ${h ? `lagbhag ${h} ghante mein` : "baad mein"} bed mil sakta hai.`,
      `${head}, ${h ? `sumaaru ${h} ganteyalli` : "nantara"} bed sigabahudu.`,
    );
  });
  return join(...parts);
}
