import type { CallStatus, Lang } from "@swarm/shared";

// On-screen interface text in English, Hindi and Kannada (follows the EN / हिं / ಕ switch).

type T = Record<Lang, string>;
const t = (en: string, hi: string, kn: string): T => ({ en, hi, kn });

export const UI = {
  tagline: t("One sentence. Every hospital. At once.", "एक वाक्य। हर अस्पताल। एक साथ।", "ಒಂದು ವಾಕ್ಯ. ಎಲ್ಲ ಆಸ್ಪತ್ರೆಗಳು. ಒಂದೇ ಸಲ."),
  intro: t(
    "Say one sentence. I'll phone every nearby hospital at once and find the ICU bed.",
    "एक वाक्य बोलिए। मैं पास के सभी अस्पतालों को एक साथ फ़ोन करके ICU बेड ढूँढूँगा।",
    "ಒಂದು ವಾಕ್ಯ ಹೇಳಿ. ಹತ್ತಿರದ ಎಲ್ಲ ಆಸ್ಪತ್ರೆಗಳಿಗೆ ಒಂದೇ ಸಲ ಕರೆ ಮಾಡಿ ICU ಬೆಡ್ ಹುಡುಕುತ್ತೇನೆ.",
  ),
  you: t("You", "आप", "ನೀವು"),
  tapSpeak: t("Tap and speak", "टैप करके बोलिए", "ಟ್ಯಾಪ್ ಮಾಡಿ ಮಾತನಾಡಿ"),
  listening: t("Listening… tap to stop", "सुन रहा हूँ… रोकने के लिए टैप करें", "ಕೇಳುತ್ತಿದ್ದೇನೆ… ನಿಲ್ಲಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ"),
  interrupt: t("Tap to interrupt", "बीच में रोकने के लिए टैप करें", "ತಡೆಯಲು ಟ್ಯಾಪ್ ಮಾಡಿ"),
  demoTitle: t("Watch the guided demo", "गाइडेड डेमो देखें", "ಮಾರ್ಗದರ್ಶಿ ಡೆಮೊ ನೋಡಿ"),
  demoSub: t("About a minute · sound on · no mic needed", "लगभग एक मिनट · आवाज़ चालू रखें · माइक की ज़रूरत नहीं", "ಸುಮಾರು ಒಂದು ನಿಮಿಷ · ಧ್ವನಿ ಆನ್ · ಮೈಕ್ ಬೇಡ"),
  demoBadge: t("Guided demo · no mic needed", "गाइडेड डेमो · माइक की ज़रूरत नहीं", "ಮಾರ್ಗದರ್ಶಿ ಡೆಮೊ · ಮೈಕ್ ಬೇಡ"),
  orSay: t("Or tap the mic and say, for example", "या माइक टैप करके बोलिए, जैसे", "ಅಥವಾ ಮೈಕ್ ಟ್ಯಾಪ್ ಮಾಡಿ ಹೀಗೆ ಹೇಳಿ"),
  sayArea: t("Say the area, or tap one", "इलाक़ा बोलिए या एक चुनिए", "ಏರಿಯಾ ಹೇಳಿ ಅಥವಾ ಒಂದನ್ನು ಆರಿಸಿ"),
  stop: t("Stop", "रोकें", "ನಿಲ್ಲಿಸಿ"),
  changeArea: t("Change area", "इलाक़ा बदलें", "ಏರಿಯಾ ಬದಲಿಸಿ"),
  startsIn: t("Calls start in", "कॉल शुरू होंगी", "ಕರೆಗಳು ಶುರುವಾಗುತ್ತವೆ"),
  holdBed: t("Hold this bed", "यह बेड रुकवाएँ", "ಈ ಬೆಡ್ ಹಿಡಿದಿಡಿ"),
  callAgain: t("Call again", "फिर से कॉल करें", "ಮತ್ತೆ ಕರೆ ಮಾಡಿ"),
  directions: t("Directions", "रास्ता", "ದಾರಿ"),
  wider: t("Search a bigger area", "बड़े इलाक़े में खोजें", "ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಿ"),
  share: t("Share on WhatsApp", "WhatsApp पर भेजें", "WhatsApp ನಲ್ಲಿ ಹಂಚಿ"),
  newSearch: t("New search", "नई खोज", "ಹೊಸ ಹುಡುಕಾಟ"),
  typeInstead: t("Can't speak right now? Type instead", "अभी बोल नहीं सकते? टाइप करें", "ಈಗ ಮಾತನಾಡಲು ಆಗುತ್ತಿಲ್ಲವೇ? ಟೈಪ್ ಮಾಡಿ"),
  typePlaceholder: t("Type what you'd say…", "जो बोलना है, टाइप करें…", "ಹೇಳಬೇಕಾದ್ದನ್ನು ಟೈಪ್ ಮಾಡಿ…"),
  send: t("Send", "भेजें", "ಕಳುಹಿಸಿ"),
  yes: t("Yes", "हाँ", "ಹೌದು"),
  no: t("No", "नहीं", "ಇಲ್ಲ"),
  bedFree: t("Bed free.", "बेड खाली है।", "ಬೆಡ್ ಖಾಲಿ ಇದೆ."),
  askFor: t("Ask for", "इनसे मिलिए:", "ಇವರನ್ನು ಕೇಳಿ:"),
  mayLater: t("May have a bed later", "बाद में बेड मिल सकता है", "ನಂತರ ಬೆಡ್ ಸಿಗಬಹುದು"),
  holdingNow: t("Calling to hold the bed…", "बेड रुकवाने के लिए कॉल कर रहे हैं…", "ಬೆಡ್ ಹಿಡಿದಿಡಲು ಕರೆ ಮಾಡುತ್ತಿದ್ದೇವೆ…"),
  held: t("✓ Bed is being held for you", "✓ आपके लिए बेड रोका गया है", "✓ ನಿಮಗಾಗಿ ಬೆಡ್ ಹಿಡಿದಿಡಲಾಗಿದೆ"),
  taken: t("✕ That bed was just taken", "✕ वह बेड अभी भर गया", "✕ ಆ ಬೆಡ್ ಈಗಷ್ಟೇ ಹೋಯಿತು"),
  unconfirmed: t("Couldn't confirm. Call them directly.", "पुष्टि नहीं हुई। सीधे कॉल करें।", "ಖಚಿತವಾಗಲಿಲ್ಲ. ನೇರವಾಗಿ ಕರೆ ಮಾಡಿ."),
  noBedsNear: t("No ICU beds nearby right now.", "अभी पास में कोई ICU बेड नहीं।", "ಈಗ ಹತ್ತಿರ ಯಾವುದೇ ICU ಬೆಡ್ ಇಲ್ಲ."),
  widerQ: t("Search a bigger area?", "बड़े इलाक़े में खोजें?", "ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಲೇ?"),
  callsPlaceholder: t(
    "Hospital calls will appear here, live: what the AI asks, what each front desk says, and the answer it understood.",
    "अस्पतालों की कॉल यहाँ लाइव दिखेंगी: AI क्या पूछता है, हर रिसेप्शन क्या कहता है, और उसने क्या समझा।",
    "ಆಸ್ಪತ್ರೆ ಕರೆಗಳು ಇಲ್ಲಿ ಲೈವ್ ಆಗಿ ಕಾಣುತ್ತವೆ: AI ಏನು ಕೇಳುತ್ತದೆ, ಪ್ರತಿ ರಿಸೆಪ್ಷನ್ ಏನು ಹೇಳುತ್ತದೆ, ಮತ್ತು ಅದು ಏನು ಅರ್ಥಮಾಡಿಕೊಂಡಿತು.",
  ),
  listen: t("🎧 Listen", "🎧 सुनें", "🎧 ಕೇಳಿ"),
  stopListen: t("■ Stop", "■ रोकें", "■ ನಿಲ್ಲಿಸಿ"),
  livePerson: t("live person", "असली व्यक्ति", "ನಿಜವಾದ ವ್ಯಕ್ತಿ"),
  waiting: t("Waiting…", "इंतज़ार…", "ಕಾಯುತ್ತಿದೆ…"),
  dialling: t("Dialling…", "डायल हो रहा है…", "ಡಯಲ್ ಆಗುತ್ತಿದೆ…"),
  howTitle: t("How it works", "यह कैसे काम करता है", "ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ"),
  how1: t("Say what you need", "बताइए क्या चाहिए", "ಏನು ಬೇಕು ಹೇಳಿ"),
  how1d: t(
    "In English, Hindi or Kannada, mixed is fine. Noise and accents are handled.",
    "अंग्रेज़ी, हिंदी या कन्नड़ में, मिलाकर भी चलेगा। शोर और लहजे संभाल लिए जाते हैं।",
    "ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ ಅಥವಾ ಕನ್ನಡದಲ್ಲಿ, ಬೆರೆಸಿದರೂ ಸರಿ. ಗದ್ದಲ ಮತ್ತು ಉಚ್ಚಾರಣೆ ನಿಭಾಯಿಸುತ್ತದೆ.",
  ),
  how2: t("Every hospital, at once", "हर अस्पताल, एक साथ", "ಎಲ್ಲ ಆಸ್ಪತ್ರೆಗಳು, ಒಂದೇ ಸಲ"),
  how2d: t(
    "The AI phones the 12 nearest hospitals in parallel and understands each front desk.",
    "AI पास के 12 अस्पतालों को एक साथ फ़ोन करता है और हर रिसेप्शन की बात समझता है।",
    "AI ಹತ್ತಿರದ 12 ಆಸ್ಪತ್ರೆಗಳಿಗೆ ಏಕಕಾಲದಲ್ಲಿ ಕರೆ ಮಾಡಿ ಪ್ರತಿ ರಿಸೆಪ್ಷನ್ ಮಾತನ್ನು ಅರ್ಥಮಾಡಿಕೊಳ್ಳುತ್ತದೆ.",
  ),
  how3: t("Hear the answer", "जवाब सुनिए", "ಉತ್ತರ ಕೇಳಿ"),
  how3d: t(
    "In about 3 minutes: who has a bed, who to ask for, how far. It even calls back to hold the bed.",
    "लगभग 3 मिनट में: किसके पास बेड है, किससे मिलना है, कितनी दूर। यह बेड रुकवाने के लिए दोबारा कॉल भी करता है।",
    "ಸುಮಾರು 3 ನಿಮಿಷದಲ್ಲಿ: ಯಾರ ಬಳಿ ಬೆಡ್ ಇದೆ, ಯಾರನ್ನು ಕೇಳಬೇಕು, ಎಷ್ಟು ದೂರ. ಬೆಡ್ ಹಿಡಿದಿಡಲು ಮತ್ತೆ ಕರೆ ಕೂಡ ಮಾಡುತ್ತದೆ.",
  ),
  testedTitle: t("Tested before you trust it", "भरोसे से पहले परखा गया", "ನಂಬುವ ಮೊದಲು ಪರೀಕ್ಷಿಸಲಾಗಿದೆ"),
  testedBody: t(
    "On 1,008 simulated calls it read 99.6% of hospital replies correctly and marked zero beds “Available” that weren't. A shaky or unclear answer is asked again, never guessed.",
    "1,008 सिम्युलेटेड कॉल में इसने 99.6% जवाब सही समझे और एक भी बेड गलत तरीके से “उपलब्ध” नहीं बताया। साफ़ न सुनाई देने वाला जवाब दोबारा पूछा जाता है, अंदाज़ा नहीं लगाया जाता।",
    "1,008 ಸಿಮ್ಯುಲೇಟೆಡ್ ಕರೆಗಳಲ್ಲಿ ಇದು 99.6% ಉತ್ತರಗಳನ್ನು ಸರಿಯಾಗಿ ಅರ್ಥಮಾಡಿಕೊಂಡಿತು ಮತ್ತು ಒಂದು ಬೆಡ್ ಕೂಡ ತಪ್ಪಾಗಿ “ಲಭ್ಯ” ಎಂದು ತೋರಿಸಲಿಲ್ಲ. ಅಸ್ಪಷ್ಟ ಉತ್ತರವನ್ನು ಮತ್ತೆ ಕೇಳಲಾಗುತ್ತದೆ, ಊಹಿಸಲಾಗುವುದಿಲ್ಲ.",
  ),
  emergency: t(
    "Patient not breathing or unconscious? Call an ambulance first. The bed search keeps running.",
    "मरीज़ साँस नहीं ले रहा या बेहोश है? पहले एम्बुलेंस बुलाइए। बेड की खोज चलती रहेगी।",
    "ರೋಗಿ ಉಸಿರಾಡುತ್ತಿಲ್ಲವೇ ಅಥವಾ ಪ್ರಜ್ಞೆ ಇಲ್ಲವೇ? ಮೊದಲು ಆಂಬುಲೆನ್ಸ್ ಕರೆಯಿರಿ. ಬೆಡ್ ಹುಡುಕಾಟ ಮುಂದುವರಿಯುತ್ತದೆ.",
  ),
  call108: t("Call 108", "108 पर कॉल करें", "108 ಗೆ ಕರೆ ಮಾಡಿ"),
  dismiss: t("Dismiss", "बंद करें", "ಮುಚ್ಚಿ"),
  settings: t("Settings", "सेटिंग्स", "ಸೆಟ್ಟಿಂಗ್ಸ್"),
  install: t("Install app", "ऐप इंस्टॉल करें", "ಆ್ಯಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ"),
  theme: t("Dark mode", "डार्क मोड", "ಡಾರ್ಕ್ ಮೋಡ್"),
  footer: t(
    "Prototype · hospitals are fictional and their phone calls are simulated · works without API keys",
    "प्रोटोटाइप · अस्पताल काल्पनिक हैं और उनकी कॉल सिम्युलेटेड हैं · बिना API की के चलता है",
    "ಪ್ರೊಟೊಟೈಪ್ · ಆಸ್ಪತ್ರೆಗಳು ಕಾಲ್ಪನಿಕ ಮತ್ತು ಕರೆಗಳು ಸಿಮ್ಯುಲೇಟೆಡ್ · API ಕೀ ಇಲ್ಲದೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ",
  ),
};

export const EXAMPLES: Record<Lang, string[]> = {
  en: [
    "I need an ICU bed with a ventilator near Whitefield, my father had a heart attack",
    "My newborn baby needs a NICU bed in HSR Layout",
    "ICU bed chahiye Koramangala ke paas, jaldi",
  ],
  hi: [
    "मुझे व्हाइटफील्ड के पास वेंटिलेटर वाला ICU बेड चाहिए, पापा को हार्ट अटैक आया है",
    "कोरमंगला में ICU बेड चाहिए, जल्दी",
    "ICU bed chahiye Koramangala ke paas, jaldi",
  ],
  kn: [
    "ಜಯನಗರ ಹತ್ತಿರ ICU ಬೆಡ್ ಬೇಕು, ಅಪ್ಪನಿಗೆ ಸ್ಟ್ರೋಕ್ ಆಗಿದೆ",
    "ಮಾರತಹಳ್ಳಿ ಹತ್ತಿರ ವೆಂಟಿಲೇಟರ್ ಬೆಡ್ ಬೇಕು",
    "Nanna appa ge ICU beku Jayanagar hattira",
  ],
};

export const STATUS_LABEL: Record<CallStatus, T> = {
  QUEUED: t("Queued", "कतार में", "ಸರದಿಯಲ್ಲಿ"),
  DIALING: t("Dialling", "डायल हो रहा", "ಡಯಲ್ ಆಗುತ್ತಿದೆ"),
  RINGING: t("Ringing", "घंटी बज रही", "ರಿಂಗ್ ಆಗುತ್ತಿದೆ"),
  TALKING: t("Talking", "बात चल रही", "ಮಾತುಕತೆ"),
  ON_HOLD: t("On hold", "होल्ड पर", "ಹೋಲ್ಡ್‌ನಲ್ಲಿ"),
  RETRY_WAIT: t("Busy, retrying", "व्यस्त, फिर कोशिश", "ಬ್ಯುಸಿ, ಮತ್ತೆ ಪ್ರಯತ್ನ"),
  AVAILABLE: t("Available", "उपलब्ध", "ಲಭ್ಯ"),
  MAYBE: t("Maybe", "शायद", "ಬಹುಶಃ"),
  FULL: t("Full", "फुल", "ಭರ್ತಿ"),
  NO_ANSWER: t("No answer", "जवाब नहीं", "ಉತ್ತರವಿಲ್ಲ"),
  CANCELLED: t("Cancelled", "रद्द", "ರದ್ದು"),
};

export const fmt = {
  replied: (l: Lang, n: number, total: number) => ({ en: `${n} of ${total} replied`, hi: `${total} में से ${n} ने जवाब दिया`, kn: `${total} ರಲ್ಲಿ ${n} ಉತ್ತರಿಸಿವೆ` })[l],
  beds: (l: Lang, n: number) => ({ en: `${n} bed${n === 1 ? "" : "s"}`, hi: `${n} बेड`, kn: `${n} ಬೆಡ್` })[l],
  bedsFound: (l: Lang, n: number) => ({ en: `${n} bed${n === 1 ? "" : "s"} found`, hi: `${n} बेड मिले`, kn: `${n} ಬೆಡ್ ಸಿಕ್ಕಿವೆ` })[l],
  calling: (l: Lang, n: number) => ({ en: `Calling ${n} hospitals at once`, hi: `${n} अस्पतालों को एक साथ कॉल`, kn: `${n} ಆಸ್ಪತ್ರೆಗಳಿಗೆ ಒಂದೇ ಸಲ ಕರೆ` })[l],
  called: (l: Lang, n: number) => ({ en: `Called ${n} hospitals`, hi: `${n} अस्पतालों को कॉल किया`, kn: `${n} ಆಸ್ಪತ್ರೆಗಳಿಗೆ ಕರೆ ಮಾಡಲಾಗಿದೆ` })[l],
  holdingAt: (l: Lang, name: string) => ({ en: `Calling ${name} to hold the bed`, hi: `${name} को बेड रुकवाने के लिए कॉल`, kn: `ಬೆಡ್ ಹಿಡಿದಿಡಲು ${name} ಗೆ ಕರೆ` })[l],
  answered: (l: Lang, n: number, total: number, s: number) =>
    ({ en: `${n} of ${total} hospitals answered${s ? ` in ${s}s` : ""}.`, hi: `${total} में से ${n} अस्पतालों ने${s ? ` ${s} सेकंड में` : ""} जवाब दिया।`, kn: `${total} ರಲ್ಲಿ ${n} ಆಸ್ಪತ್ರೆಗಳು${s ? ` ${s} ಸೆಕೆಂಡಿನಲ್ಲಿ` : ""} ಉತ್ತರಿಸಿವೆ.` })[l],
  callQ: (l: Lang, name: string) => ({ en: `Call ${name}?`, hi: `${name} को कॉल करें?`, kn: `${name} ಗೆ ಕರೆ ಮಾಡಲೇ?` })[l],
  kmMin: (l: Lang, km: number, min: number) => ({ en: `${km} km · ~${min} min`, hi: `${km} किमी · ~${min} मिनट`, kn: `${km} ಕಿಮೀ · ~${min} ನಿಮಿಷ` })[l],
};
