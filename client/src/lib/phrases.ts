import { needText, type Lang, type NeedKind } from "@swarm/shared";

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

/** The need in every form ("an ICU bed", "O negative खून", ...). */
const N = (need: NeedKind, d?: string) => ({
  en: needText(need, "en", d),
  hi: needText(need, "hi", d),
  kn: needText(need, "kn", d),
  hiR: needText(need, "hiR", d),
  knR: needText(need, "knR", d),
});

export const SAY = {
  hint: p("Tell me what you need and where.", "बताइए क्या चाहिए और कहाँ।", "ಏನು ಬೇಕು, ಎಲ್ಲಿ ಅಂತ ಹೇಳಿ.", "Bataiye kya chahiye aur kahan.", "Enu beku, elli antha heli."),
  whatNeed: p(
    "What do you need? An ICU or emergency bed, oxygen, blood, or a medicine?",
    "आपको क्या चाहिए? ICU या इमरजेंसी बेड, ऑक्सीजन, खून या कोई दवा?",
    "ನಿಮಗೆ ಏನು ಬೇಕು? ICU ಅಥವಾ ಎಮರ್ಜೆನ್ಸಿ ಬೆಡ್, ಆಕ್ಸಿಜನ್, ರಕ್ತ ಅಥವಾ ಔಷಧಿ?",
    "Aapko kya chahiye? ICU ya emergency bed, oxygen, blood ya koi dawa?",
    "Nimage enu beku? ICU athava emergency bed, oxygen, rakta athava aushadhi?",
  ),
  ambulance: p(
    "For an ambulance, call 108 now. I can't send one, but I can find a hospital bed while you wait.",
    "एम्बुलेंस के लिए अभी 108 पर कॉल कीजिए। मैं एम्बुलेंस नहीं भेज सकता, पर तब तक अस्पताल में बेड ढूँढ सकता हूँ।",
    "ಆಂಬುಲೆನ್ಸ್‌ಗಾಗಿ ಈಗಲೇ 108 ಗೆ ಕರೆ ಮಾಡಿ. ನಾನು ಆಂಬುಲೆನ್ಸ್ ಕಳುಹಿಸಲಾರೆ, ಆದರೆ ಅಷ್ಟರಲ್ಲಿ ಆಸ್ಪತ್ರೆ ಬೆಡ್ ಹುಡುಕಬಲ್ಲೆ.",
    "Ambulance ke liye abhi 108 par call kijiye. Main ambulance nahi bhej sakta, par tab tak hospital mein bed dhoondh sakta hoon.",
    "Ambulance gaagi eegale 108 ge kare maadi. Naanu ambulance kalisalaare, aadare ashtaralli hospital bed hudukaballe.",
  ),
  govtOnly: p(
    "Only government and ESI hospitals, where treatment is free or covered by Ayushman Bharat.",
    "सिर्फ़ सरकारी और ESI अस्पताल, जहाँ इलाज मुफ़्त है या आयुष्मान भारत में शामिल है।",
    "ಸರ್ಕಾರಿ ಮತ್ತು ESI ಆಸ್ಪತ್ರೆಗಳು ಮಾತ್ರ, ಅಲ್ಲಿ ಚಿಕಿತ್ಸೆ ಉಚಿತ ಅಥವಾ ಆಯುಷ್ಮಾನ್ ಭಾರತ್ ಅಡಿಯಲ್ಲಿ.",
    "Sirf sarkari aur ESI hospital, jahan ilaaj muft hai ya Ayushman Bharat mein shaamil hai.",
    "Sarkari mattu ESI hospital maatra, alli chikitse uchita athava Ayushman Bharat adiyalli.",
  ),
  whichMedicine: p("Which medicine do you need?", "कौन-सी दवा चाहिए?", "ಯಾವ ಔಷಧಿ ಬೇಕು?", "Kaunsi dawa chahiye?", "Yaava aushadhi beku?"),
  noisyAgain: p("Sorry, it's noisy. Please say that again.", "माफ़ कीजिए, शोर है। फिर से बोलिए।", "ಕ್ಷಮಿಸಿ, ಗದ್ದಲ ಇದೆ. ಮತ್ತೆ ಹೇಳಿ.", "Maaf kijiye, shor hai. Phir se boliye.", "Kshamisi, gaddala ide. Matte heli."),
  watching: (n: number) =>
    p(
      `Nothing is free right now. I'll keep calling ${n === 1 ? "the place that said maybe" : `the ${n} places that said maybe`} every minute and tell you the moment one frees up.`,
      `अभी कुछ खाली नहीं है। जिन ${n} जगहों ने "शायद" कहा, उन्हें मैं हर मिनट दोबारा कॉल करता रहूँगा और खाली होते ही बताऊँगा।`,
      `ಈಗ ಏನೂ ಖಾಲಿ ಇಲ್ಲ. "ಬಹುಶಃ" ಎಂದ ${n} ಸ್ಥಳಗಳಿಗೆ ಪ್ರತಿ ನಿಮಿಷ ಮತ್ತೆ ಕರೆ ಮಾಡಿ, ಖಾಲಿಯಾದ ತಕ್ಷಣ ಹೇಳುತ್ತೇನೆ.`,
      `Abhi kuch khaali nahi hai. Jin ${n} jagahon ne maybe kaha, unhe main har minute dobara call karta rahunga aur khaali hote hi bataunga.`,
      `Eega enu khaali illa. Maybe anda ${n} sthalagalige prati nimisha matte call maadi, khaaliyaada takshana heltini.`,
    ),
  rechecking: (name: string) =>
    p(`Calling ${name} again to check.`, `${name} को दोबारा पूछ रहा हूँ।`, `${name} ಗೆ ಮತ್ತೆ ಕೇಳುತ್ತಿದ್ದೇನೆ.`, `${name} ko dobara pooch raha hoon.`, `${name} ge matte keluttiddene.`),
  nowAvailable: (name: string) =>
    p(
      `Good news: ${name} has it now. Should I reserve it?`,
      `अच्छी ख़बर: ${name} में अब उपलब्ध है। रखवा दूँ?`,
      `ಒಳ್ಳೆಯ ಸುದ್ದಿ: ${name} ನಲ್ಲಿ ಈಗ ಲಭ್ಯವಿದೆ. ಕಾಯ್ದಿರಿಸಲೇ?`,
      `Achhi khabar: ${name} mein ab available hai. Rakhwa doon?`,
      `Olleya suddi: ${name} nalli eega ide. Kaaydirisale?`,
    ),
  nowFull: (name: string) => p(`${name} doesn't have it now.`, `${name} में अब नहीं है।`, `${name} ನಲ್ಲಿ ಈಗ ಇಲ್ಲ.`, `${name} mein ab nahi hai.`, `${name} nalli eega illa.`),
  stillMaybe: (name: string) =>
    p(`${name} still isn't sure. Try again a little later.`, `${name} अभी भी पक्का नहीं बता पा रहा। थोड़ी देर बाद पूछिए।`, `${name} ಇನ್ನೂ ಖಚಿತವಾಗಿ ಹೇಳುತ್ತಿಲ್ಲ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಕೇಳಿ.`, `${name} abhi bhi pakka nahi bata pa raha. Thodi der baad poochiye.`, `${name} innu khachitavaagi heluttilla. Swalpa samayada nantara keli.`),
  whichArea: p("Which area are you in? Or say near me.", "आप किस इलाक़े में हैं? या बोलिए मेरे पास।", "ನೀವು ಯಾವ ಏರಿಯಾದಲ್ಲಿ ಇದ್ದೀರಿ? ಅಥವಾ ನನ್ನ ಹತ್ತಿರ ಅನ್ನಿ.", "Aap kis ilaake mein hain? Ya boliye mere paas.", "Neevu yaava area alli iddira? Athava nanna hattira anni."),
  noisy: p(
    "Sorry, it's noisy. Please say just the area name.",
    "माफ़ कीजिए, बहुत शोर है। सिर्फ़ इलाक़े का नाम बोलिए।",
    "ಕ್ಷಮಿಸಿ, ತುಂಬಾ ಗದ್ದಲ ಇದೆ. ಏರಿಯಾ ಹೆಸರು ಮಾತ್ರ ಹೇಳಿ.",
    "Maaf kijiye, bahut shor hai. Sirf ilaake ka naam boliye.",
    "Kshamisi, thumba gaddala ide. Area hesaru maatra heli.",
  ),
  noArea: p("I couldn't find that area. Please pick one.", "वह इलाक़ा नहीं मिला। एक चुनिए।", "ಆ ಏರಿಯಾ ಸಿಗಲಿಲ್ಲ. ಒಂದನ್ನು ಆರಿಸಿ.", "Woh ilaaka nahi mila. Ek chuniye.", "Aa area sigalilla. Ondannu aarisi."),
  confirm: (need: NeedKind, detail: string | undefined, area: string) => {
    const n = N(need, detail);
    return p(
      `Searching for ${n.en} near ${area}. Starting calls now.`,
      `${area} के पास ${n.hi} ढूँढ रहा हूँ। कॉल शुरू कर रहा हूँ।`,
      `${area} ಹತ್ತಿರ ${n.kn} ಹುಡುಕುತ್ತಿದ್ದೇನೆ. ಕರೆಗಳನ್ನು ಶುರು ಮಾಡುತ್ತಿದ್ದೇನೆ.`,
      `${area} ke paas ${n.hiR} dhoondh raha hoon. Calls shuru kar raha hoon.`,
      `${area} hattira ${n.knR} hudukuttiddene. Calls shuru maaduttiddene.`,
    );
  },
  finding: (place: string) =>
    p(`Finding ${place} on the map.`, `${place} नक्शे पर ढूँढ रहा हूँ।`, `${place} ನಕ್ಷೆಯಲ್ಲಿ ಹುಡುಕುತ್ತಿದ್ದೇನೆ.`, `${place} map par dhoondh raha hoon.`, `${place} map alli hudukuttiddene.`),
  locating: p("Getting your location.", "आपकी लोकेशन ले रहा हूँ।", "ನಿಮ್ಮ ಸ್ಥಳ ಪಡೆಯುತ್ತಿದ್ದೇನೆ.", "Aapki location le raha hoon.", "Nimma location padeyuttiddene."),
  notFound: (place: string) =>
    p(
      `I couldn't find ${place}. Say a nearby landmark or area, or use your location.`,
      `${place} नहीं मिला। पास का कोई इलाक़ा या लैंडमार्क बोलिए, या अपनी लोकेशन इस्तेमाल कीजिए।`,
      `${place} ಸಿಗಲಿಲ್ಲ. ಹತ್ತಿರದ ಏರಿಯಾ ಅಥವಾ ಲ್ಯಾಂಡ್‌ಮಾರ್ಕ್ ಹೇಳಿ, ಅಥವಾ ನಿಮ್ಮ ಸ್ಥಳ ಬಳಸಿ.`,
      `${place} nahi mila. Paas ka koi ilaaka ya landmark boliye, ya apni location use kijiye.`,
      `${place} sigalilla. Hattirada area athava landmark heli, athava nimma location balasi.`,
    ),
  locationOff: p(
    "I couldn't get your location. Please say the area name.",
    "आपकी लोकेशन नहीं मिली। इलाक़े का नाम बोलिए।",
    "ನಿಮ್ಮ ಸ್ಥಳ ಸಿಗಲಿಲ್ಲ. ಏರಿಯಾ ಹೆಸರು ಹೇಳಿ.",
    "Aapki location nahi mili. Ilaake ka naam boliye.",
    "Nimma location sigalilla. Area hesaru heli.",
  ),
  noPlaces: p(
    "I couldn't find any places to call there. Try a nearby area.",
    "वहाँ कॉल करने के लिए कोई जगह नहीं मिली। पास का इलाक़ा बोलिए।",
    "ಅಲ್ಲಿ ಕರೆ ಮಾಡಲು ಯಾವ ಸ್ಥಳವೂ ಸಿಗಲಿಲ್ಲ. ಹತ್ತಿರದ ಏರಿಯಾ ಹೇಳಿ.",
    "Wahan call karne ke liye koi jagah nahi mili. Paas ka ilaaka boliye.",
    "Alli call maadalu yaava sthala sigalilla. Hattirada area heli.",
  ),
  cancelled: p("Okay, cancelled.", "ठीक है, रद्द कर दिया।", "ಸರಿ, ರದ್ದು ಮಾಡಿದೆ.", "Theek hai, cancel kar diya.", "Sari, raddu maadide."),
  whatChange: p("Okay. Tell me the area again.", "ठीक है। इलाक़ा फिर से बोलिए।", "ಸರಿ. ಏರಿಯಾ ಮತ್ತೆ ಹೇಳಿ.", "Theek hai. Ilaaka phir se boliye.", "Sari. Area matte heli."),
  firstBed: p("Found one already, still checking others.", "एक जगह मिल गई, बाक़ी देख रहा हूँ।", "ಒಂದು ಸಿಕ್ಕಿದೆ, ಉಳಿದವನ್ನು ನೋಡುತ್ತಿದ್ದೇನೆ.", "Ek jagah mil gayi, baaki dekh raha hoon.", "Ondu sikkide, ulidavannu noduttiddene."),
  stopped: p("Stopped all calls.", "सारी कॉल रोक दीं।", "ಎಲ್ಲ ಕರೆಗಳನ್ನು ನಿಲ್ಲಿಸಿದೆ.", "Saari calls rok di.", "Ella karegalannu nillisidene."),
  emergency: p(
    "Call 108 now for an ambulance. I'll keep searching for a bed.",
    "अभी 108 पर एम्बुलेंस के लिए कॉल कीजिए। मैं बेड ढूँढता रहूँगा।",
    "ಈಗಲೇ ಆಂಬುಲೆನ್ಸ್‌ಗಾಗಿ 108 ಗೆ ಕರೆ ಮಾಡಿ. ನಾನು ಬೆಡ್ ಹುಡುಕುತ್ತಲೇ ಇರುತ್ತೇನೆ.",
    "Abhi 108 par ambulance ke liye call kijiye. Main bed dhoondhta rahunga.",
    "Eegale ambulance gaagi 108 ge kare maadi. Naanu bed hudukuttale iruttene.",
  ),
  noBeds: p(
    "Nothing available nearby right now. Search a bigger area?",
    "पास में अभी कुछ उपलब्ध नहीं। बड़े इलाक़े में खोजूँ?",
    "ಹತ್ತಿರ ಈಗ ಏನೂ ಲಭ್ಯವಿಲ್ಲ. ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಲೇ?",
    "Paas mein abhi kuch available nahi. Bade ilaake mein khojoon?",
    "Hattira eega enu illa. Dodda pradeshadalli hudukale?",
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
      `Calling ${name} to reserve it for you.`,
      `${name} को आपके लिए रखवाने के लिए कॉल कर रहा हूँ।`,
      `ನಿಮಗಾಗಿ ಕಾಯ್ದಿರಿಸಲು ${name} ಗೆ ಕರೆ ಮಾಡುತ್ತಿದ್ದೇನೆ.`,
      `${name} ko aapke liye rakhwane ke liye call kar raha hoon.`,
      `Nimagaagi kaaydirisalu ${name} ge kare maaduttiddene.`,
    ),
  kept: (name: string, contact?: string) =>
    p(
      `Demo reservation completed with ${name}.${contact ? ` Ask for ${contact}.` : ""} This was a simulated call, so phone them before you go. Here's the way.`,
      `${name} के साथ डेमो रिज़र्वेशन पूरा हुआ।${contact ? ` ${contact} से मिलिए।` : ""} यह सिम्युलेटेड कॉल थी, जाने से पहले उन्हें फ़ोन करें। रास्ता सुनिए।`,
      `${name} ಜೊತೆ ಡೆಮೊ ಕಾಯ್ದಿರಿಸುವಿಕೆ ಪೂರ್ಣಗೊಂಡಿದೆ.${contact ? ` ${contact} ಅವರನ್ನು ಕೇಳಿ.` : ""} ಇದು ಸಿಮ್ಯುಲೇಟೆಡ್ ಕರೆ, ಹೋಗುವ ಮೊದಲು ಕರೆ ಮಾಡಿ. ದಾರಿ ಕೇಳಿ.`,
      `${name} ke saath demo reservation poora hua.${contact ? ` ${contact} se miliye.` : ""} Yeh simulated call thi, jaane se pehle unhe phone karein. Raasta suniye.`,
      `${name} jothe demo reservation poorna aagide.${contact ? ` ${contact} avarannu keli.` : ""} Idu simulated call, hoguva modalu call maadi. Daari keli.`,
    ),
  gone: (next?: string) =>
    p(
      `That one was just taken.${next ? ` Should I call ${next}?` : " Should I search a bigger area?"}`,
      `वह अभी चला गया।${next ? ` क्या ${next} को कॉल करूँ?` : " बड़े इलाक़े में खोजूँ?"}`,
      `ಅದು ಈಗಷ್ಟೇ ಹೋಯಿತು.${next ? ` ${next} ಗೆ ಕರೆ ಮಾಡಲೇ?` : " ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಲೇ?"}`,
      `Woh abhi chala gaya.${next ? ` Kya ${next} ko call karoon?` : " Bade ilaake mein khojoon?"}`,
      `Adu eegashte hoyitu.${next ? ` ${next} ge kare maadale?` : " Dodda pradeshadalli hudukale?"}`,
    ),
  unconfirmed: p(
    "I couldn't confirm the bed. Please call them directly.",
    "बेड की पुष्टि नहीं हो पाई। सीधे कॉल कीजिए।",
    "ಬೆಡ್ ಖಚಿತವಾಗಲಿಲ್ಲ. ನೇರವಾಗಿ ಕರೆ ಮಾಡಿ.",
    "Bed confirm nahi ho paaya. Seedhe call kijiye.",
    "Bed khachitavagalilla. Neravaagi kare maadi.",
  ),
  repeatSlow: p("Sorry, I didn't hear you.", "माफ़ कीजिए, सुनाई नहीं दिया।", "ಕ್ಷಮಿಸಿ, ಕೇಳಿಸಲಿಲ್ಲ.", "Maaf kijiye, sunai nahi diya.", "Kshamisi, kelisalilla."),
  tapOrType: p("Tap the mic and try again, or type it below.", "माइक टैप करके फिर बोलिए, या नीचे टाइप कीजिए।", "ಮೈಕ್ ಟ್ಯಾಪ್ ಮಾಡಿ ಮತ್ತೆ ಹೇಳಿ, ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.", "Mic tap karke phir boliye, ya neeche type kijiye.", "Mic tap maadi matte heli, athava kelage type maadi."),
  tapInstead: p("You can also tap an option.", "आप कोई विकल्प टैप भी कर सकते हैं।", "ಆಯ್ಕೆಯನ್ನು ಟ್ಯಾಪ್ ಕೂಡ ಮಾಡಬಹುದು.", "Aap koi option tap bhi kar sakte hain.", "Option tap kooda maadabahudu."),
  sharing: p("Opening WhatsApp to share.", "WhatsApp खोल रहा हूँ।", "WhatsApp ತೆರೆಯುತ್ತಿದ್ದೇನೆ.", "WhatsApp khol raha hoon.", "WhatsApp tereyuttiddene."),
  directions: p("Directions are on your screen.", "रास्ता स्क्रीन पर है।", "ದಾರಿ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿದೆ.", "Raasta screen par hai.", "Daari screen alli ide."),
};

export interface OptionInfo {
  name: string;
  area: string;
  km: number;
  min: number;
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
        `${o.name}, ${o.min} minutes away, has it${o.contact ? `, ask for ${o.contact}` : ""}.`,
        `${o.name}, ${o.min} मिनट दूर, उपलब्ध है${o.contact ? `, ${o.contact} से मिलिए` : ""}।`,
        `${o.name}, ${o.min} ನಿಮಿಷ ದೂರ, ಲಭ್ಯವಿದೆ${o.contact ? `, ${o.contact} ಅವರನ್ನು ಕೇಳಿ` : ""}.`,
        `${o.name}, ${o.min} minute door, available hai${o.contact ? `, ${o.contact} se miliye` : ""}.`,
        `${o.name}, ${o.min} nimisha doora, available ide${o.contact ? `, ${o.contact} avarannu keli` : ""}.`,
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
        `${o.name}: कुछ मिलता-जुलता उपलब्ध है।`,
        `${o.name}: ಸ್ವಲ್ಪ ಬೇರೆ ರೀತಿಯದು ಲಭ್ಯವಿದೆ.`,
        `${o.name}: kuch milta-julta available hai.`,
        `${o.name}: swalpa bere reetiyadu available ide.`,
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
    : p("Nothing is available right now, but:", "अभी कुछ उपलब्ध नहीं, लेकिन:", "ಈಗ ಏನೂ ಲಭ್ಯವಿಲ್ಲ, ಆದರೆ:", "Abhi kuch available nahi, lekin:", "Eega enu illa, aadare:");
  return join(head, ...parts);
}
