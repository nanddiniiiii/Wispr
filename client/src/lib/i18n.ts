import type { CallStatus, Lang } from "@swarm/shared";

// On-screen interface text in English, Hindi and Kannada (follows the EN / हिं / ಕ switch).

type T = Record<Lang, string>;
const t = (en: string, hi: string, kn: string): T => ({ en, hi, kn });

export const UI = {
  tagline: t("Every hospital within 10 km, called at once", "10 किमी के अंदर हर अस्पताल, एक साथ कॉल", "10 ಕಿಮೀ ಒಳಗಿನ ಎಲ್ಲ ಆಸ್ಪತ್ರೆಗಳಿಗೆ ಒಂದೇ ಸಲ ಕರೆ"),
  intro: t(
    "Tell me which ICU bed you need and where. I'll phone every hospital within 10 km at once.",
    "बताइए कौन-सा ICU बेड चाहिए और कहाँ। मैं 10 किमी के अंदर हर अस्पताल को एक साथ फ़ोन करूँगा।",
    "ಯಾವ ICU ಬೆಡ್ ಬೇಕು, ಎಲ್ಲಿ ಅಂತ ಹೇಳಿ. 10 ಕಿಮೀ ಒಳಗಿನ ಎಲ್ಲ ಆಸ್ಪತ್ರೆಗಳಿಗೆ ಒಂದೇ ಸಲ ಕರೆ ಮಾಡುತ್ತೇನೆ.",
  ),
  you: t("You", "आप", "ನೀವು"),
  tapSpeak: t("Tap and speak", "टैप करके बोलिए", "ಟ್ಯಾಪ್ ಮಾಡಿ ಮಾತನಾಡಿ"),
  listening: t("Listening… tap to stop", "सुन रहा हूँ… रोकने के लिए टैप करें", "ಕೇಳುತ್ತಿದ್ದೇನೆ… ನಿಲ್ಲಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ"),
  interrupt: t("Speaking… talk or tap to interrupt", "बोल रहा हूँ… बीच में बोलें या टैप करें", "ಮಾತನಾಡುತ್ತಿದ್ದೇನೆ… ಮಧ್ಯೆ ಮಾತನಾಡಿ ಅಥವಾ ಟ್ಯಾಪ್ ಮಾಡಿ"),
  demoTitle: t("Watch the guided demo", "गाइडेड डेमो देखें", "ಮಾರ್ಗದರ್ಶಿ ಡೆಮೊ ನೋಡಿ"),
  demoSub: t("About a minute, sound on, no mic needed", "लगभग एक मिनट, आवाज़ चालू, माइक नहीं चाहिए", "ಸುಮಾರು ಒಂದು ನಿಮಿಷ, ಧ್ವನಿ ಆನ್, ಮೈಕ್ ಬೇಡ"),
  demoBadge: t("Guided demo", "गाइडेड डेमो", "ಮಾರ್ಗದರ್ಶಿ ಡೆಮೊ"),
  useLocation: t("Use my location", "मेरी लोकेशन", "ನನ್ನ ಸ್ಥಳ"),
  orSay: t("Or say, for example", "या बोलिए, जैसे", "ಅಥವಾ ಹೀಗೆ ಹೇಳಿ"),
  pickArea: t("Pick your area", "अपना इलाक़ा चुनिए", "ನಿಮ್ಮ ಏರಿಯಾ ಆರಿಸಿ"),
  pickBest: t("Did you mean", "क्या आपका मतलब", "ನೀವು ಹೇಳಿದ್ದು"),
  stop: t("Stop", "रोकें", "ನಿಲ್ಲಿಸಿ"),
  stopAll: t("Stop all calls", "सारी कॉल रोकें", "ಎಲ್ಲ ಕರೆ ನಿಲ್ಲಿಸಿ"),
  changeArea: t("Change area", "इलाक़ा बदलें", "ಏರಿಯಾ ಬದಲಿಸಿ"),
  startsIn: t("Calls start in", "कॉल शुरू होंगी", "ಕರೆಗಳು ಶುರುವಾಗುತ್ತವೆ"),
  sayStop: t("Say stop or a different area", "रुको या दूसरा इलाक़ा बोलिए", "ನಿಲ್ಲಿಸಿ ಅಥವಾ ಬೇರೆ ಏರಿಯಾ ಹೇಳಿ"),
  call: t("Call", "कॉल", "ಕರೆ"),
  callKeep: t("Call to keep the bed", "बेड रखवाने के लिए कॉल", "ಬೆಡ್ ಹಿಡಿಯಲು ಕರೆ"),
  directions: t("Directions", "रास्ता", "ದಾರಿ"),
  wider: t("Search a bigger area", "बड़े इलाक़े में खोजें", "ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಿ"),
  newSearch: t("New search", "नई खोज", "ಹೊಸ ಹುಡುಕಾಟ"),
  typeInstead: t("Can't speak right now? Type instead", "अभी बोल नहीं सकते? टाइप करें", "ಈಗ ಮಾತನಾಡಲು ಆಗುತ್ತಿಲ್ಲವೇ? ಟೈಪ್ ಮಾಡಿ"),
  typePlaceholder: t("Type what you would say", "जो बोलना है, टाइप करें", "ಹೇಳಬೇಕಾದ್ದನ್ನು ಟೈಪ್ ಮಾಡಿ"),
  send: t("Send", "भेजें", "ಕಳುಹಿಸಿ"),
  yes: t("Yes", "हाँ", "ಹೌದು"),
  no: t("No", "नहीं", "ಇಲ್ಲ"),
  askFor: t("Ask for", "इनसे मिलिए:", "ಇವರನ್ನು ಕೇಳಿ:"),
  held: t("Bed held for you", "बेड आपके लिए रखा गया", "ಬೆಡ್ ನಿಮಗಾಗಿ ಹಿಡಿದಿಡಲಾಗಿದೆ"),
  holdingNow: t("Calling to keep the bed…", "बेड रखवाने के लिए कॉल…", "ಬೆಡ್ ಹಿಡಿಯಲು ಕರೆ…"),
  taken: t("That bed is gone", "वह बेड चला गया", "ಆ ಬೆಡ್ ಹೋಯಿತು"),
  notYet: t("Still no bed free", "अभी भी बेड खाली नहीं", "ಇನ್ನೂ ಬೆಡ್ ಖಾಲಿ ಇಲ್ಲ"),
  unconfirmed: t("Couldn't confirm. Call them directly.", "पुष्टि नहीं हुई। सीधे कॉल करें।", "ಖಚಿತವಾಗಲಿಲ್ಲ. ನೇರವಾಗಿ ಕರೆ ಮಾಡಿ."),
  chartNear: t("Hospitals within 10 km", "10 किमी के अंदर अस्पताल", "10 ಕಿಮೀ ಒಳಗಿನ ಆಸ್ಪತ್ರೆಗಳು"),
  chartWide: t("All 8 hospitals", "सभी 8 अस्पताल", "ಎಲ್ಲ 8 ಆಸ್ಪತ್ರೆಗಳು"),
  chartBefore: t("The 8 hospitals in this demo", "इस डेमो के 8 अस्पताल", "ಈ ಡೆಮೊದ 8 ಆಸ್ಪತ್ರೆಗಳು"),
  chartBeforeSub: t("Say a bed type and an area: every hospital within 10 km gets called at once.", "बेड और इलाक़ा बोलिए: 10 किमी के अंदर हर अस्पताल को एक साथ कॉल जाएगी।", "ಬೆಡ್ ಮತ್ತು ಏರಿಯಾ ಹೇಳಿ: 10 ಕಿಮೀ ಒಳಗಿನ ಎಲ್ಲ ಆಸ್ಪತ್ರೆಗಳಿಗೆ ಒಂದೇ ಸಲ ಕರೆ."),
  colNo: t("No.", "क्र.", "ಕ್ರ."),
  colHospital: t("Hospital", "अस्पताल", "ಆಸ್ಪತ್ರೆ"),
  colKm: t("km", "किमी", "ಕಿಮೀ"),
  colEta: t("arrive", "पहुँच", "ತಲುಪಲು"),
  colStatus: t("Status", "स्थिति", "ಸ್ಥಿತಿ"),
  called: t("called", "कॉल", "ಕರೆ"),
  answered: t("answered", "जवाब", "ಉತ್ತರ"),
  beds: t("beds", "बेड", "ಬೆಡ್"),
  prepared: t("Chart prepared", "चार्ट तैयार", "ಚಾರ್ಟ್ ಸಿದ್ಧ"),
  calling: t("Calling now", "कॉल चल रही हैं", "ಕರೆ ನಡೆಯುತ್ತಿದೆ"),
  engineGemini: t("Receptionists played by Gemini", "रिसेप्शनिस्ट Gemini निभा रहा है", "ರಿಸೆಪ್ಷನಿಸ್ಟ್ ಪಾತ್ರ Gemini"),
  engineGenerator: t("Receptionists from the offline generator", "रिसेप्शनिस्ट ऑफ़लाइन जनरेटर से", "ರಿಸೆಪ್ಷನಿಸ್ಟ್ ಆಫ್‌ಲೈನ್ ಜನರೇಟರ್‌ನಿಂದ"),
  transcript: t("Call transcript", "कॉल ट्रांसक्रिप्ट", "ಕರೆ ಪ್ರತಿಲಿಪಿ"),
  showCall: t("Show the call", "कॉल देखें", "ಕರೆ ನೋಡಿ"),
  listen: t("Listen", "सुनें", "ಕೇಳಿ"),
  stopListen: t("Stop", "रोकें", "ನಿಲ್ಲಿಸಿ"),
  livePerson: t("live person", "असली व्यक्ति", "ನಿಜವಾದ ವ್ಯಕ್ತಿ"),
  waitingLine: t("Waiting to dial", "डायल का इंतज़ार", "ಡಯಲ್‌ಗೆ ಕಾಯುತ್ತಿದೆ"),
  emergency: t("Call 108 now for an ambulance.", "अभी 108 पर एम्बुलेंस के लिए कॉल करें।", "ಈಗಲೇ ಆಂಬುಲೆನ್ಸ್‌ಗಾಗಿ 108 ಗೆ ಕರೆ ಮಾಡಿ."),
  emergencySub: t("The bed search keeps running.", "बेड की खोज चलती रहेगी।", "ಬೆಡ್ ಹುಡುಕಾಟ ನಡೆಯುತ್ತಲೇ ಇರುತ್ತದೆ."),
  call108: t("Call 108", "108 पर कॉल", "108 ಗೆ ಕರೆ"),
  dismiss: t("Dismiss", "हटाएँ", "ಮುಚ್ಚಿ"),
  settings: t("Settings", "सेटिंग्स", "ಸೆಟ್ಟಿಂಗ್ಸ್"),
  theme: t("Night chart", "रात का चार्ट", "ರಾತ್ರಿ ಚಾರ್ಟ್"),
  footer: t(
    "Prototype. Hospitals are fictional and every call is simulated: an AI plays each receptionist. Always phone before you go. In an emergency, call 108.",
    "प्रोटोटाइप। अस्पताल काल्पनिक हैं और हर कॉल सिम्युलेटेड है: AI हर रिसेप्शनिस्ट बनता है। जाने से पहले फ़ोन ज़रूर करें। इमरजेंसी में 108 पर कॉल करें।",
    "ಪ್ರೊಟೊಟೈಪ್. ಆಸ್ಪತ್ರೆಗಳು ಕಾಲ್ಪನಿಕ, ಎಲ್ಲ ಕರೆಗಳು ಸಿಮ್ಯುಲೇಟೆಡ್: AI ಪ್ರತಿಯೊಬ್ಬ ರಿಸೆಪ್ಷನಿಸ್ಟ್ ಆಗುತ್ತದೆ. ಹೋಗುವ ಮೊದಲು ಕರೆ ಮಾಡಿ. ತುರ್ತು ಸಂದರ್ಭದಲ್ಲಿ 108 ಗೆ ಕರೆ ಮಾಡಿ.",
  ),
  directionsTitle: t("Directions to", "रास्ता:", "ದಾರಿ:"),
  openMaps: t("Open in Google Maps", "Google Maps में खोलें", "Google Maps ನಲ್ಲಿ ತೆರೆಯಿರಿ"),
  routeDrawn: t("The road route is drawn on the map.", "सड़क का रास्ता नक्शे पर है।", "ರಸ್ತೆ ದಾರಿ ನಕ್ಷೆಯಲ್ಲಿದೆ."),
  demoPlace: t("Fictional demo hospital at a real Bangalore location.", "असली बेंगलुरु जगह पर काल्पनिक डेमो अस्पताल।", "ನಿಜವಾದ ಬೆಂಗಳೂರು ಸ್ಥಳದಲ್ಲಿ ಕಾಲ್ಪನಿಕ ಡೆಮೊ ಆಸ್ಪತ್ರೆ."),
  close: t("Close", "बंद करें", "ಮುಚ್ಚಿ"),
  map: t("Map of the hospitals being called", "कॉल हो रहे अस्पतालों का नक्शा", "ಕರೆ ಮಾಡುತ್ತಿರುವ ಆಸ್ಪತ್ರೆಗಳ ನಕ್ಷೆ"),
  minutes: t("min", "मिनट", "ನಿಮಿಷ"),
};

export const STATUS_LABEL: Record<CallStatus, T> = {
  QUEUED: t("Waiting", "इंतज़ार", "ಕಾಯುತ್ತಿದೆ"),
  DIALING: t("Calling", "कॉल हो रही", "ಕರೆ"),
  RINGING: t("Calling", "कॉल हो रही", "ಕರೆ"),
  TALKING: t("Calling", "कॉल हो रही", "ಕರೆ"),
  ON_HOLD: t("Calling", "कॉल हो रही", "ಕರೆ"),
  RETRY_WAIT: t("Calling", "कॉल हो रही", "ಕರೆ"),
  AVAILABLE: t("Available", "उपलब्ध", "ಲಭ್ಯ"),
  MAYBE: t("Maybe", "शायद", "ಬಹುಶಃ"),
  FULL: t("Full", "फुल", "ಫುಲ್"),
  NO_ANSWER: t("No answer", "जवाब नहीं", "ಉತ್ತರವಿಲ್ಲ"),
  CANCELLED: t("Stopped", "रोकी गई", "ನಿಲ್ಲಿಸಲಾಗಿದೆ"),
};

/** The live sub-state under "Calling". */
export const LIVE_DETAIL: Partial<Record<CallStatus, T>> = {
  DIALING: t("dialling", "डायल", "ಡಯಲ್"),
  RINGING: t("ringing", "घंटी", "ರಿಂಗ್"),
  TALKING: t("talking", "बात", "ಮಾತು"),
  ON_HOLD: t("on hold", "होल्ड पर", "ಹೋಲ್ಡ್"),
  RETRY_WAIT: t("busy, retry in 30 s", "व्यस्त, 30 से. में फिर", "ಬ್ಯುಸಿ, 30 ಸೆ. ನಂತರ"),
};

export const EXAMPLES: Record<Lang, string[]> = {
  en: ["I need an ICU bed with a ventilator near Whitefield, my father had a heart attack", "NICU bed in Koramangala for my newborn", "ICU bed near vaitfield please"],
  hi: ["मुझे जयनगर के पास वेंटिलेटर वाला ICU बेड चाहिए, पापा को हार्ट अटैक आया है", "HSR Layout mein NICU bed chahiye", "Indiranagar ke paas ICU bed chahiye"],
  kn: ["ನನ್ನ ಅಪ್ಪನಿಗೆ ಹೆಬ್ಬಾಳ ಹತ್ತಿರ ICU ಬೆಡ್ ಬೇಕು", "Marathahalli hattira ventilator bed beku", "Electronic City alli NICU bed beku"],
};

export const fmt = {
  replied: (l: Lang, n: number, total: number) => ({ en: `${n} of ${total} answered`, hi: `${total} में से ${n} ने जवाब दिया`, kn: `${total} ರಲ್ಲಿ ${n} ಉತ್ತರಿಸಿದವು` })[l],
  km: (km: number) => (km < 10 ? km.toFixed(1) : String(Math.round(km))),
  clock: (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`,
  time: (d: Date) => d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false }),
};
