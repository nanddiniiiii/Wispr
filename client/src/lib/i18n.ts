import type { CallStatus, Lang } from "@swarm/shared";

// On-screen interface text in English, Hindi and Kannada (follows the EN / हिं / ಕ switch).

type T = Record<Lang, string>;
const t = (en: string, hi: string, kn: string): T => ({ en, hi, kn });

export const UI = {
  tagline: t("One sentence. Every nearby hospital. At once.", "एक वाक्य। पास का हर अस्पताल। एक साथ।", "ಒಂದು ವಾಕ್ಯ. ಹತ್ತಿರದ ಎಲ್ಲ ಆಸ್ಪತ್ರೆಗಳು. ಒಂದೇ ಸಲ."),
  intro: t(
    "Need a bed, blood, oxygen or medicine? Tell us what and where. We'll check nearby providers in parallel.",
    "बेड, खून, ऑक्सीजन या दवा चाहिए? बताइए क्या और कहाँ। हम पास की सभी जगहों से एक साथ पता करेंगे।",
    "ಬೆಡ್, ರಕ್ತ, ಆಕ್ಸಿಜನ್ ಅಥವಾ ಔಷಧಿ ಬೇಕೇ? ಏನು, ಎಲ್ಲಿ ಅಂತ ಹೇಳಿ. ಹತ್ತಿರದ ಎಲ್ಲ ಕಡೆ ಒಂದೇ ಸಲ ವಿಚಾರಿಸುತ್ತೇವೆ.",
  ),
  prototype: t("Bengaluru prototype", "बेंगलुरु प्रोटोटाइप", "ಬೆಂಗಳೂರು ಪ್ರೊಟೊಟೈಪ್"),
  watchOn: t("👀 Watching", "👀 नज़र रख रहे हैं", "👀 ಗಮನಿಸುತ್ತಿದ್ದೇವೆ"),
  watchStart: t("👀 Keep checking the “maybe” places for me", "👀 “शायद” वाली जगहों को दोबारा पूछते रहो", "👀 “ಬಹುಶಃ” ಸ್ಥಳಗಳನ್ನು ಕೇಳುತ್ತಿರಿ"),
  stopWatching: t("Stop", "रोकें", "ನಿಲ್ಲಿಸಿ"),
  shareLive: t("📡 Share live with family", "📡 परिवार के साथ लाइव शेयर करें", "📡 ಕುಟುಂಬದೊಂದಿಗೆ ಲೈವ್ ಹಂಚಿ"),
  shareLiveShort: t("📡 Share live", "📡 लाइव शेयर", "📡 ಲೈವ್ ಹಂಚಿ"),
  liveLinkHelp: t(
    "Anyone with this link can watch these calls happen live and see the results (read-only).",
    "इस लिंक से कोई भी ये कॉल लाइव देख सकता है और नतीजे देख सकता है (सिर्फ़ देखने के लिए)।",
    "ಈ ಲಿಂಕ್ ಇರುವವರು ಕರೆಗಳನ್ನು ಲೈವ್ ಆಗಿ ನೋಡಬಹುದು ಮತ್ತು ಫಲಿತಾಂಶ ನೋಡಬಹುದು (ಓದಲು ಮಾತ್ರ).",
  ),
  govtChip: t("🏛 Government / Ayushman only", "🏛 सिर्फ़ सरकारी / आयुष्मान", "🏛 ಸರ್ಕಾರಿ / ಆಯುಷ್ಮಾನ್ ಮಾತ್ರ"),
  govtToggle: t("🏛 Government hospitals only (free / Ayushman)", "🏛 सिर्फ़ सरकारी अस्पताल (मुफ़्त / आयुष्मान)", "🏛 ಸರ್ಕಾರಿ ಆಸ್ಪತ್ರೆ ಮಾತ್ರ (ಉಚಿತ / ಆಯುಷ್ಮಾನ್)"),
  langLabel: t("Language", "भाषा", "ಭಾಷೆ"),
  langHelp: t(
    "Sets the language you speak in, the screen, and the app's voice. Call transcripts stay in whatever language each front desk used.",
    "आप किस भाषा में बोलेंगे, स्क्रीन की भाषा और ऐप की आवाज़ यहीं से तय होती है। कॉल की बातचीत उसी भाषा में दिखती है जो हर रिसेप्शन ने बोली।",
    "ನೀವು ಮಾತನಾಡುವ ಭಾಷೆ, ಸ್ಕ್ರೀನ್ ಮತ್ತು ಆ್ಯಪ್‌ನ ಧ್ವನಿ ಇಲ್ಲಿ ಬದಲಾಗುತ್ತದೆ. ಕರೆಯ ಮಾತುಕತೆ ಪ್ರತಿ ರಿಸೆಪ್ಷನ್ ಬಳಸಿದ ಭಾಷೆಯಲ್ಲೇ ಇರುತ್ತದೆ.",
  ),
  whatNeedTitle: t("What do you need?", "क्या चाहिए?", "ಏನು ಬೇಕು?"),
  simulated: t("Simulated result", "सिम्युलेटेड नतीजा", "ಸಿಮ್ಯುಲೇಟೆಡ್ ಫಲಿತಾಂಶ"),
  deskTitle: t("Try the live desk demo", "लाइव डेस्क डेमो आज़माएँ", "ಲೈವ್ ಡೆಸ್ಕ್ ಡೆಮೊ ಪ್ರಯತ್ನಿಸಿ"),
  deskSub: t("Answer the AI's call yourself, on a second phone", "दूसरे फ़ोन पर AI की कॉल खुद उठाइए", "ಎರಡನೇ ಫೋನ್‌ನಲ್ಲಿ AI ಕರೆಗೆ ನೀವೇ ಉತ್ತರಿಸಿ"),
  underTitle: t("What's real, what's simulated", "क्या असली है, क्या सिम्युलेटेड", "ಯಾವುದು ನಿಜ, ಯಾವುದು ಸಿಮ್ಯುಲೇಟೆಡ್"),
  useLocation: t("📍 Use my location", "📍 मेरी लोकेशन", "📍 ನನ್ನ ಸ್ಥಳ"),
  orAnyPlace: t("Say any area, street or landmark in Bangalore", "बेंगलुरु का कोई भी इलाक़ा, सड़क या लैंडमार्क बोलिए", "ಬೆಂಗಳೂರಿನ ಯಾವುದೇ ಏರಿಯಾ, ರಸ್ತೆ ಅಥವಾ ಲ್ಯಾಂಡ್‌ಮಾರ್ಕ್ ಹೇಳಿ"),
  realBanner: t(
    "Real hospitals, pharmacies and blood banks from OpenStreetMap, with real road distances. Their answers are simulated in this prototype, so always call before you go.",
    "OpenStreetMap से असली अस्पताल, फ़ार्मेसी और ब्लड बैंक, असली सड़क दूरी के साथ। इस प्रोटोटाइप में उनके जवाब सिम्युलेटेड हैं, इसलिए जाने से पहले फ़ोन ज़रूर करें।",
    "OpenStreetMap ನಿಂದ ನಿಜವಾದ ಆಸ್ಪತ್ರೆ, ಫಾರ್ಮಸಿ ಮತ್ತು ಬ್ಲಡ್ ಬ್ಯಾಂಕ್‌ಗಳು, ನಿಜವಾದ ರಸ್ತೆ ದೂರದೊಂದಿಗೆ. ಈ ಪ್ರೊಟೊಟೈಪ್‌ನಲ್ಲಿ ಅವರ ಉತ್ತರಗಳು ಸಿಮ್ಯುಲೇಟೆಡ್, ಹೋಗುವ ಮೊದಲು ಕರೆ ಮಾಡಿ.",
  ),
  demoBanner: t(
    "Map service is busy, so built-in demo places are being called this time.",
    "मैप सेवा व्यस्त है, इसलिए इस बार डेमो जगहों को कॉल किया जा रहा है।",
    "ಮ್ಯಾಪ್ ಸೇವೆ ಬ್ಯುಸಿ ಇದೆ, ಈ ಬಾರಿ ಡೆಮೊ ಸ್ಥಳಗಳಿಗೆ ಕರೆ ಮಾಡಲಾಗುತ್ತಿದೆ.",
  ),
  finding: t("Finding places nearby…", "पास की जगहें ढूँढ रहा हूँ…", "ಹತ್ತಿರದ ಸ್ಥಳಗಳನ್ನು ಹುಡುಕುತ್ತಿದ್ದೇನೆ…"),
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
  holdBed: t("Reserve (demo)", "रखवाएँ (डेमो)", "ಕಾಯ್ದಿರಿಸಿ (ಡೆಮೊ)"),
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
  bedFree: t("Available.", "उपलब्ध है।", "ಲಭ್ಯವಿದೆ."),
  askFor: t("Ask for", "इनसे मिलिए:", "ಇವರನ್ನು ಕೇಳಿ:"),
  mayLater: t("May have it later", "बाद में मिल सकता है", "ನಂತರ ಸಿಗಬಹುದು"),
  holdingNow: t("Calling to reserve it…", "रखवाने के लिए कॉल कर रहे हैं…", "ಕಾಯ್ದಿರಿಸಲು ಕರೆ ಮಾಡುತ್ತಿದ್ದೇವೆ…"),
  held: t("✓ Demo reservation completed (simulated call)", "✓ डेमो रिज़र्वेशन पूरा (सिम्युलेटेड कॉल)", "✓ ಡೆಮೊ ಕಾಯ್ದಿರಿಸುವಿಕೆ ಪೂರ್ಣ (ಸಿಮ್ಯುಲೇಟೆಡ್ ಕರೆ)"),
  taken: t("✕ It was just taken", "✕ वह अभी चला गया", "✕ ಅದು ಈಗಷ್ಟೇ ಹೋಯಿತು"),
  unconfirmed: t("Couldn't confirm. Call them directly.", "पुष्टि नहीं हुई। सीधे कॉल करें।", "ಖಚಿತವಾಗಲಿಲ್ಲ. ನೇರವಾಗಿ ಕರೆ ಮಾಡಿ."),
  noBedsNear: t("Nothing available nearby right now.", "अभी पास में कुछ उपलब्ध नहीं।", "ಈಗ ಹತ್ತಿರ ಏನೂ ಲಭ್ಯವಿಲ್ಲ."),
  widerQ: t("Search a bigger area?", "बड़े इलाक़े में खोजें?", "ದೊಡ್ಡ ಪ್ರದೇಶದಲ್ಲಿ ಹುಡುಕಲೇ?"),
  callsPlaceholder: t(
    "Calls will appear here, live: what the AI asks each hospital, pharmacy or blood bank, what they say, and what it understood.",
    "कॉल यहाँ लाइव दिखेंगी: AI हर अस्पताल, फ़ार्मेसी या ब्लड बैंक से क्या पूछता है, वे क्या कहते हैं, और उसने क्या समझा।",
    "ಕರೆಗಳು ಇಲ್ಲಿ ಲೈವ್ ಆಗಿ ಕಾಣುತ್ತವೆ: AI ಪ್ರತಿ ಆಸ್ಪತ್ರೆ, ಫಾರ್ಮಸಿ ಅಥವಾ ಬ್ಲಡ್ ಬ್ಯಾಂಕ್‌ಗೆ ಏನು ಕೇಳುತ್ತದೆ, ಅವರು ಏನು ಹೇಳುತ್ತಾರೆ, ಅದು ಏನು ಅರ್ಥಮಾಡಿಕೊಂಡಿತು.",
  ),
  listen: t("🎧 Listen", "🎧 सुनें", "🎧 ಕೇಳಿ"),
  stopListen: t("■ Stop", "■ रोकें", "■ ನಿಲ್ಲಿಸಿ"),
  livePerson: t("live person", "असली व्यक्ति", "ನಿಜವಾದ ವ್ಯಕ್ತಿ"),
  waiting: t("Waiting…", "इंतज़ार…", "ಕಾಯುತ್ತಿದೆ…"),
  dialling: t("Dialling…", "डायल हो रहा है…", "ಡಯಲ್ ಆಗುತ್ತಿದೆ…"),
  howTitle: t("How it works", "यह कैसे काम करता है", "ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ"),
  how1: t("Say what you need", "बताइए क्या चाहिए", "ಏನು ಬೇಕು ಹೇಳಿ"),
  how1d: t(
    "Any area, street or landmark in Bangalore, or “near me”. English, Hindi or Kannada, mixed is fine.",
    "बेंगलुरु का कोई भी इलाक़ा, सड़क या लैंडमार्क, या “मेरे पास”। अंग्रेज़ी, हिंदी या कन्नड़, मिलाकर भी चलेगा।",
    "ಬೆಂಗಳೂರಿನ ಯಾವುದೇ ಏರಿಯಾ, ರಸ್ತೆ, ಲ್ಯಾಂಡ್‌ಮಾರ್ಕ್, ಅಥವಾ “ನನ್ನ ಹತ್ತಿರ”. ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ ಅಥವಾ ಕನ್ನಡ, ಬೆರೆಸಿದರೂ ಸರಿ.",
  ),
  how2: t("Every place, at once", "हर जगह, एक साथ", "ಎಲ್ಲ ಸ್ಥಳಗಳು, ಒಂದೇ ಸಲ"),
  how2d: t(
    "It finds the 12 nearest real hospitals, pharmacies or blood banks by road and phones them all in parallel.",
    "यह सड़क के रास्ते सबसे पास के 12 असली अस्पताल, फ़ार्मेसी या ब्लड बैंक ढूँढकर सबको एक साथ फ़ोन करता है।",
    "ರಸ್ತೆ ದೂರದಲ್ಲಿ ಹತ್ತಿರದ 12 ನಿಜವಾದ ಆಸ್ಪತ್ರೆ, ಫಾರ್ಮಸಿ ಅಥವಾ ಬ್ಲಡ್ ಬ್ಯಾಂಕ್‌ಗಳನ್ನು ಹುಡುಕಿ ಎಲ್ಲಕ್ಕೂ ಒಂದೇ ಸಲ ಕರೆ ಮಾಡುತ್ತದೆ.",
  ),
  how3: t("Hear the answer", "जवाब सुनिए", "ಉತ್ತರ ಕೇಳಿ"),
  how3d: t(
    "Who has it, who to ask for, how many minutes away. It calls back to reserve it and shows the road route.",
    "किसके पास है, किससे मिलना है, कितने मिनट दूर। यह रखवाने के लिए दोबारा कॉल करता है और सड़क का रास्ता दिखाता है।",
    "ಯಾರ ಬಳಿ ಇದೆ, ಯಾರನ್ನು ಕೇಳಬೇಕು, ಎಷ್ಟು ನಿಮಿಷ ದೂರ. ಕಾಯ್ದಿರಿಸಲು ಮತ್ತೆ ಕರೆ ಮಾಡಿ ರಸ್ತೆ ದಾರಿ ತೋರಿಸುತ್ತದೆ.",
  ),
  testedTitle: t("Tested before you trust it", "भरोसे से पहले परखा गया", "ನಂಬುವ ಮೊದಲು ಪರೀಕ್ಷಿಸಲಾಗಿದೆ"),
  testedBody: t(
    "On 1,008 simulated calls it read 99.9% of replies correctly and marked nothing “Available” that wasn't. A shaky or unclear answer is asked again, never guessed.",
    "1,008 सिम्युलेटेड कॉल में इसने 99.9% जवाब सही समझे और कुछ भी गलत तरीके से “उपलब्ध” नहीं बताया। साफ़ न सुनाई देने वाला जवाब दोबारा पूछा जाता है, अंदाज़ा नहीं लगाया जाता।",
    "1,008 ಸಿಮ್ಯುಲೇಟೆಡ್ ಕರೆಗಳಲ್ಲಿ ಇದು 99.9% ಉತ್ತರಗಳನ್ನು ಸರಿಯಾಗಿ ಅರ್ಥಮಾಡಿಕೊಂಡಿತು ಮತ್ತು ಯಾವುದನ್ನೂ ತಪ್ಪಾಗಿ “ಲಭ್ಯ” ಎಂದು ತೋರಿಸಲಿಲ್ಲ. ಅಸ್ಪಷ್ಟ ಉತ್ತರವನ್ನು ಮತ್ತೆ ಕೇಳಲಾಗುತ್ತದೆ, ಊಹಿಸಲಾಗುವುದಿಲ್ಲ.",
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
    "Prototype · real places from OpenStreetMap, routes by OSRM · the phone calls are simulated · works without API keys",
    "प्रोटोटाइप · OpenStreetMap से असली जगहें, OSRM से रास्ते · फ़ोन कॉल सिम्युलेटेड हैं · बिना API की के चलता है",
    "ಪ್ರೊಟೊಟೈಪ್ · OpenStreetMap ನಿಂದ ನಿಜವಾದ ಸ್ಥಳಗಳು, OSRM ದಾರಿ · ಕರೆಗಳು ಸಿಮ್ಯುಲೇಟೆಡ್ · API ಕೀ ಇಲ್ಲದೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ",
  ),
};

export const EXAMPLES: Record<Lang, string[]> = {
  en: [
    "I need an ICU bed with a ventilator near Malleshwaram, my father had a heart attack",
    "Need O negative blood near BTM Layout, urgent",
    "My son is having an allergic reaction, I need an EpiPen near Indiranagar",
    "Oxygen cylinder near me",
  ],
  hi: [
    "मुझे मल्लेश्वरम के पास वेंटिलेटर वाला ICU बेड चाहिए, पापा को हार्ट अटैक आया है",
    "बीटीएम लेआउट के पास O नेगेटिव खून चाहिए",
    "मेरे पास ऑक्सीजन सिलेंडर चाहिए",
  ],
  kn: [
    "ಜಯನಗರ ಹತ್ತಿರ ICU ಬೆಡ್ ಬೇಕು, ಅಪ್ಪನಿಗೆ ಸ್ಟ್ರೋಕ್ ಆಗಿದೆ",
    "ಯಲಹಂಕ ಹತ್ತಿರ ಹಾವು ಕಚ್ಚಿದೆ, ಆಂಟಿವೆನಮ್ ಬೇಕು",
    "ನನ್ನ ಹತ್ತಿರ ಆಕ್ಸಿಜನ್ ಸಿಲಿಂಡರ್ ಬೇಕು",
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
  beds: (l: Lang, n: number) => ({ en: `${n} found`, hi: `${n} मिले`, kn: `${n} ಸಿಕ್ಕಿವೆ` })[l],
  bedsFound: (l: Lang, n: number) => ({ en: `${n} found`, hi: `${n} मिले`, kn: `${n} ಸಿಕ್ಕಿವೆ` })[l],
  calling: (l: Lang, n: number) => ({ en: `Calling ${n} places at once`, hi: `${n} जगहों को एक साथ कॉल`, kn: `${n} ಸ್ಥಳಗಳಿಗೆ ಒಂದೇ ಸಲ ಕರೆ` })[l],
  called: (l: Lang, n: number) => ({ en: `Called ${n} places`, hi: `${n} जगहों को कॉल किया`, kn: `${n} ಸ್ಥಳಗಳಿಗೆ ಕರೆ ಮಾಡಲಾಗಿದೆ` })[l],
  holdingAt: (l: Lang, name: string) => ({ en: `Calling ${name} to reserve it`, hi: `${name} को रखवाने के लिए कॉल`, kn: `ಕಾಯ್ದಿರಿಸಲು ${name} ಗೆ ಕರೆ` })[l],
  answered: (l: Lang, n: number, total: number, s: number) =>
    ({ en: `${n} of ${total} places answered${s ? ` in ${s}s` : ""}.`, hi: `${total} में से ${n} जगहों ने${s ? ` ${s} सेकंड में` : ""} जवाब दिया।`, kn: `${total} ರಲ್ಲಿ ${n} ಸ್ಥಳಗಳು${s ? ` ${s} ಸೆಕೆಂಡಿನಲ್ಲಿ` : ""} ಉತ್ತರಿಸಿವೆ.` })[l],
  callQ: (l: Lang, name: string) => ({ en: `Call ${name}?`, hi: `${name} को कॉल करें?`, kn: `${name} ಗೆ ಕರೆ ಮಾಡಲೇ?` })[l],
  kmMin: (l: Lang, km: number, min: number) => ({ en: `${km} km · ~${min} min`, hi: `${km} किमी · ~${min} मिनट`, kn: `${km} ಕಿಮೀ · ~${min} ನಿಮಿಷ` })[l],
};

// ---- Server notes, conditions, settings and the "what's real" table, in all three languages ----

const NOTES: [RegExp, (m: RegExpMatchArray) => Record<Lang, string>][] = [
  [/^May have it in about (\d+) hours?$/, (m) => ({ en: m[0], hi: `लगभग ${m[1]} घंटे में मिल सकता है`, kn: `ಸುಮಾರು ${m[1]} ಗಂಟೆಯಲ್ಲಿ ಸಿಗಬಹುದು` })],
  [/^May have it later$/, (m) => ({ en: m[0], hi: "बाद में मिल सकता है", kn: "ನಂತರ ಸಿಗಬಹುದು" })],
  [/^Unclear reply/, (m) => ({ en: "Unclear reply, line was bad. Call to confirm.", hi: "जवाब साफ़ नहीं था, लाइन ख़राब थी। पुष्टि के लिए कॉल करें।", kn: "ಉತ್ತರ ಸ್ಪಷ್ಟವಿರಲಿಲ್ಲ, ಲೈನ್ ಸರಿಯಿರಲಿಲ್ಲ. ಖಚಿತಪಡಿಸಲು ಕರೆ ಮಾಡಿ." })],
  [/^Only an HDU bed free$/, () => ({ en: "Only an HDU bed free", hi: "सिर्फ़ HDU बेड खाली है", kn: "HDU ಬೆಡ್ ಮಾತ್ರ ಖಾಲಿ" })],
  [/^Only a general ward bed free$/, () => ({ en: "Only a general ward bed free", hi: "सिर्फ़ जनरल वार्ड बेड खाली है", kn: "ಜನರಲ್ ವಾರ್ಡ್ ಬೆಡ್ ಮಾತ್ರ ಖಾಲಿ" })],
  [/^Only an adult ICU bed free$/, () => ({ en: "Only an adult ICU bed free", hi: "सिर्फ़ वयस्क ICU बेड खाली है", kn: "ವಯಸ್ಕರ ICU ಬೆಡ್ ಮಾತ್ರ ಖಾಲಿ" })],
  [/^ICU bed free, but no ventilator$/, () => ({ en: "ICU bed free, but no ventilator", hi: "ICU बेड खाली है, पर वेंटिलेटर नहीं", kn: "ICU ಬೆಡ್ ಇದೆ, ಆದರೆ ವೆಂಟಿಲೇಟರ್ ಇಲ್ಲ" })],
  [/^Only an observation bed free$/, () => ({ en: "Only an observation bed free", hi: "सिर्फ़ ऑब्ज़र्वेशन बेड खाली है", kn: "ಅಬ್ಸರ್ವೇಶನ್ ಬೆಡ್ ಮಾತ್ರ ಖಾಲಿ" })],
  [/^Only an oxygen concentrator/, () => ({ en: "Only an oxygen concentrator, no cylinder", hi: "सिर्फ़ ऑक्सीजन कंसन्ट्रेटर, सिलेंडर नहीं", kn: "ಆಕ್ಸಿಜನ್ ಕಾನ್ಸಂಟ್ರೇಟರ್ ಮಾತ್ರ, ಸಿಲಿಂಡರ್ ಇಲ್ಲ" })],
  [/^Only a small portable cylinder$/, () => ({ en: "Only a small portable cylinder", hi: "सिर्फ़ छोटा पोर्टेबल सिलेंडर", kn: "ಸಣ್ಣ ಪೋರ್ಟಬಲ್ ಸಿಲಿಂಡರ್ ಮಾತ್ರ" })],
  [/^Only platelets/, () => ({ en: "Only platelets, no whole blood", hi: "सिर्फ़ प्लेटलेट्स, पूरा खून नहीं", kn: "ಪ್ಲೇಟ್‌ಲೆಟ್ ಮಾತ್ರ, ಪೂರ್ಣ ರಕ್ತ ಇಲ್ಲ" })],
  [/^Has a different blood group$/, () => ({ en: "Has a different blood group", hi: "दूसरा ब्लड ग्रुप उपलब्ध है", kn: "ಬೇರೆ ರಕ್ತದ ಗುಂಪು ಲಭ್ಯ" })],
  [/^Has a substitute brand$/, () => ({ en: "Has a substitute brand", hi: "दूसरे ब्रांड की दवा है", kn: "ಬದಲಿ ಬ್ರ್ಯಾಂಡ್ ಇದೆ" })],
  [/^Has a different strength$/, () => ({ en: "Has a different strength", hi: "दूसरी स्ट्रेंथ की दवा है", kn: "ಬೇರೆ ಪ್ರಮಾಣದ ಔಷಧಿ ಇದೆ" })],
  [/^Has something similar/, () => ({ en: "Has something similar, not exactly this", hi: "कुछ मिलता-जुलता है, बिल्कुल यही नहीं", kn: "ಹೋಲುವಂಥದ್ದು ಇದೆ, ಇದೇ ಅಲ್ಲ" })],
  [/^Said full (just now|(\d+) min ago) to another search/, (m) => ({
    en: m[0] + ". Not called again.",
    hi: `${m[2] ? `${m[2]} मिनट पहले` : "अभी"} किसी और खोज में फुल बताया था। दोबारा कॉल नहीं किया।`,
    kn: `${m[2] ? `${m[2]} ನಿಮಿಷದ ಹಿಂದೆ` : "ಈಗಷ್ಟೇ"} ಇನ್ನೊಂದು ಹುಡುಕಾಟಕ್ಕೆ ಭರ್ತಿ ಎಂದಿತ್ತು. ಮತ್ತೆ ಕರೆ ಮಾಡಲಿಲ್ಲ.`,
  })],
  [/^Call failed/, () => ({ en: "Call failed for a technical reason. Call them directly.", hi: "तकनीकी कारण से कॉल नहीं हुई। सीधे कॉल करें।", kn: "ತಾಂತ್ರಿಕ ಕಾರಣದಿಂದ ಕರೆ ವಿಫಲವಾಯಿತು. ನೇರವಾಗಿ ಕರೆ ಮಾಡಿ." })],
  [/^Call went on too long/, () => ({ en: "No clear answer. Call them directly.", hi: "साफ़ जवाब नहीं मिला। सीधे कॉल करें।", kn: "ಸ್ಪಷ್ಟ ಉತ್ತರ ಸಿಗಲಿಲ್ಲ. ನೇರವಾಗಿ ಕರೆ ಮಾಡಿ." })],
];

/** A server note ("Has a different blood group") in the user's language. */
export function noteText(note: string | undefined, lang: Lang): string {
  if (!note) return "";
  for (const [re, f] of NOTES) {
    const m = note.match(re);
    if (m) return f(m)[lang];
  }
  return note;
}

const CONDITIONS: Record<string, Record<Lang, string>> = {
  "heart patient": { en: "heart patient", hi: "दिल का मरीज़", kn: "ಹೃದಯ ರೋಗಿ" },
  "stroke patient": { en: "stroke patient", hi: "स्ट्रोक का मरीज़", kn: "ಸ್ಟ್ರೋಕ್ ರೋಗಿ" },
  "snake bite patient": { en: "snake bite", hi: "साँप का काटा", kn: "ಹಾವು ಕಡಿತ" },
  "patient with a severe allergic reaction": { en: "severe allergic reaction", hi: "गंभीर एलर्जी", kn: "ತೀವ್ರ ಅಲರ್ಜಿ" },
  "accident patient": { en: "accident patient", hi: "दुर्घटना का मरीज़", kn: "ಅಪಘಾತ ರೋಗಿ" },
  "dengue patient": { en: "dengue patient", hi: "डेंगू का मरीज़", kn: "ಡೆಂಗ್ಯೂ ರೋಗಿ" },
  "patient with breathing trouble": { en: "breathing trouble", hi: "साँस की तकलीफ़", kn: "ಉಸಿರಾಟದ ತೊಂದರೆ" },
  "burns patient": { en: "burns patient", hi: "जले हुए मरीज़", kn: "ಸುಟ್ಟ ಗಾಯದ ರೋಗಿ" },
  "newborn baby": { en: "newborn baby", hi: "नवजात शिशु", kn: "ನವಜಾತ ಶಿಶು" },
  "COVID patient": { en: "COVID patient", hi: "कोविड मरीज़", kn: "ಕೋವಿಡ್ ರೋಗಿ" },
  "patient with high fever": { en: "high fever", hi: "तेज़ बुखार", kn: "ಹೆಚ್ಚು ಜ್ವರ" },
  "pregnant patient": { en: "pregnant patient", hi: "गर्भवती मरीज़", kn: "ಗರ್ಭಿಣಿ ರೋಗಿ" },
};
export const conditionText = (c: string, lang: Lang) => CONDITIONS[c]?.[lang] ?? c;

/** "Heard recently" badge text from the shared availability memory. */
export function recentText(r: { status: string; minutesAgo: number; source: "call" | "desk" }, lang: Lang): string {
  const ago = r.minutesAgo === 0 ? { en: "just now", hi: "अभी", kn: "ಈಗಷ್ಟೇ" }[lang] : { en: `${r.minutesAgo} min ago`, hi: `${r.minutesAgo} मिनट पहले`, kn: `${r.minutesAgo} ನಿಮಿಷದ ಹಿಂದೆ` }[lang];
  const status = STATUS_LABEL[r.status as keyof typeof STATUS_LABEL][lang];
  return r.source === "desk"
    ? { en: `🏥 Desk update ${ago}: ${status}`, hi: `🏥 डेस्क अपडेट ${ago}: ${status}`, kn: `🏥 ಡೆಸ್ಕ್ ಅಪ್‌ಡೇಟ್ ${ago}: ${status}` }[lang]
    : { en: `🕘 Another search heard “${status}” ${ago}`, hi: `🕘 ${ago} किसी और खोज में: “${status}”`, kn: `🕘 ${ago} ಇನ್ನೊಂದು ಹುಡುಕಾಟದಲ್ಲಿ: “${status}”` }[lang];
}

export const watchLine = (lang: Lang, n: number, secs: number, round: number) =>
  ({
    en: `${n} place${n === 1 ? "" : "s"} · next check in ${secs}s · round ${round + 1} of 5`,
    hi: `${n} जगहें · अगली जाँच ${secs} सेकंड में · ${round + 1}/5`,
    kn: `${n} ಸ್ಥಳಗಳು · ಮುಂದಿನ ಪರಿಶೀಲನೆ ${secs} ಸೆಕೆಂಡಿನಲ್ಲಿ · ${round + 1}/5`,
  })[lang];

export const SETTINGS = {
  testTitle: t("Test Mode", "टेस्ट मोड", "ಟೆಸ್ಟ್ ಮೋಡ್"),
  testDesc: t("Fixed random seed: every run gives the same calls. Busy lines retry after 8 s.", "हर बार एक जैसी कॉल। व्यस्त लाइन 8 सेकंड बाद दोबारा।", "ಪ್ರತಿ ಬಾರಿ ಒಂದೇ ರೀತಿಯ ಕರೆಗಳು. ಬ್ಯುಸಿ ಲೈನ್ 8 ಸೆಕೆಂಡಿನ ನಂತರ ಮತ್ತೆ."),
  themeDesc: t("Easier on the eyes at night. Remembered on this device.", "रात में आँखों के लिए आरामदायक। इस डिवाइस पर याद रहता है।", "ರಾತ್ರಿ ಕಣ್ಣಿಗೆ ಹಿತ. ಈ ಸಾಧನದಲ್ಲಿ ನೆನಪಿರುತ್ತದೆ."),
  soundsTitle: t("Sounds", "आवाज़ें", "ಧ್ವನಿಗಳು"),
  soundsDesc: t("Dial tones while calling, and a chime when something is found.", "कॉल के दौरान डायल टोन, और कुछ मिलने पर घंटी।", "ಕರೆ ಮಾಡುವಾಗ ಡಯಲ್ ಟೋನ್, ಸಿಕ್ಕಾಗ ಗಂಟೆ."),
  interruptTitle: t("Interrupt by voice", "बोलकर बीच में रोकें", "ಮಾತಿನಿಂದ ತಡೆಯಿರಿ"),
  interruptDesc: t("Start talking to cut the app off. Use earphones so it doesn't hear itself.", "बोलना शुरू करें तो ऐप रुक जाएगा। ईयरफ़ोन लगाएँ ताकि ऐप खुद को न सुने।", "ಮಾತನಾಡಲು ಶುರು ಮಾಡಿದರೆ ಆ್ಯಪ್ ನಿಲ್ಲುತ್ತದೆ. ಇಯರ್‌ಫೋನ್ ಬಳಸಿ."),
  installLong: t("Install Swarm Caller as an app", "Swarm Caller को ऐप की तरह इंस्टॉल करें", "Swarm Caller ಅನ್ನು ಆ್ಯಪ್ ಆಗಿ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ"),
  evalLink: t("Evaluation report: method, failures, how to reproduce ↗", "मूल्यांकन रिपोर्ट: तरीका, गलतियाँ, दोहराने का तरीका ↗", "ಮೌಲ್ಯಮಾಪನ ವರದಿ: ವಿಧಾನ, ತಪ್ಪುಗಳು, ಮರುಪರೀಕ್ಷೆ ↗"),
  walkthrough: t("Full technical walkthrough ↗", "पूरी तकनीकी जानकारी ↗", "ಪೂರ್ಣ ತಾಂತ್ರಿಕ ವಿವರಣೆ ↗"),
  real: t("Real", "असली", "ನಿಜ"),
  simulated: t("Simulated", "सिम्युलेटेड", "ಸಿಮ್ಯುಲೇಟೆಡ್"),
  reserveQ: (l: Lang, name: string) => ({ en: `Reserve it at ${name}?`, hi: `${name} में रखवाएँ?`, kn: `${name} ನಲ್ಲಿ ಕಾಯ್ದಿರಿಸಲೇ?` })[l],
  rechecking: t("Calling again to check…", "दोबारा पूछ रहे हैं…", "ಮತ್ತೆ ಕೇಳುತ್ತಿದ್ದೇವೆ…"),
  whichMedicine: t("Which medicine? Say or tap", "कौन-सी दवा? बोलिए या चुनिए", "ಯಾವ ಔಷಧಿ? ಹೇಳಿ ಅಥವಾ ಆರಿಸಿ"),
};

/** Stage / where it runs / real or simulated, for the in-app "What's real" table. */
export const REAL_TABLE: { stage: T; where: T; real: boolean }[] = [
  { stage: t("Speech → text", "आवाज़ → टेक्स्ट", "ಧ್ವನಿ → ಪಠ್ಯ"), where: t("Your browser's speech recogniser (on your phone)", "आपके ब्राउज़र का स्पीच रिकग्नाइज़र (आपके फ़ोन पर)", "ನಿಮ್ಮ ಬ್ರೌಸರ್‌ನ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ (ನಿಮ್ಮ ಫೋನ್‌ನಲ್ಲಿ)"), real: true },
  { stage: t("Understanding", "समझना", "ಅರ್ಥಮಾಡಿಕೊಳ್ಳುವುದು"), where: t("Rules on our server: need, blood group, medicine, place, corrections, language", "हमारे सर्वर पर नियम: ज़रूरत, ब्लड ग्रुप, दवा, जगह, सुधार, भाषा", "ನಮ್ಮ ಸರ್ವರ್‌ನಲ್ಲಿ ನಿಯಮಗಳು: ಅಗತ್ಯ, ರಕ್ತದ ಗುಂಪು, ಔಷಧಿ, ಸ್ಥಳ, ತಿದ್ದುಪಡಿ, ಭಾಷೆ"), real: true },
  { stage: t("Finding places", "जगहें ढूँढना", "ಸ್ಥಳ ಹುಡುಕುವುದು"), where: t("OpenStreetMap (Nominatim): any locality; nearby hospitals, pharmacies, blood banks", "OpenStreetMap: कोई भी इलाक़ा; पास के अस्पताल, फ़ार्मेसी, ब्लड बैंक", "OpenStreetMap: ಯಾವುದೇ ಏರಿಯಾ; ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ, ಫಾರ್ಮಸಿ, ಬ್ಲಡ್ ಬ್ಯಾಂಕ್"), real: true },
  { stage: t("Distances & routes", "दूरी और रास्ते", "ದೂರ ಮತ್ತು ದಾರಿ"), where: t("OSRM road routing", "OSRM सड़क रूटिंग", "OSRM ರಸ್ತೆ ಮಾರ್ಗ"), real: true },
  { stage: t("Phone calls", "फ़ोन कॉल", "ಫೋನ್ ಕರೆಗಳು"), where: t("12 calls in parallel on our server; front desks are simulated (or a person in desk mode)", "हमारे सर्वर पर 12 कॉल एक साथ; रिसेप्शन सिम्युलेटेड है (या डेस्क मोड में असली व्यक्ति)", "ನಮ್ಮ ಸರ್ವರ್‌ನಲ್ಲಿ 12 ಕರೆಗಳು ಒಂದೇ ಸಲ; ರಿಸೆಪ್ಷನ್ ಸಿಮ್ಯುಲೇಟೆಡ್ (ಅಥವಾ ಡೆಸ್ಕ್ ಮೋಡ್‌ನಲ್ಲಿ ವ್ಯಕ್ತಿ)"), real: false },
  { stage: t("Reading replies", "जवाब समझना", "ಉತ್ತರ ಓದುವುದು"), where: t("Classifier on our server reads only the words + speech confidence", "हमारे सर्वर का क्लासिफ़ायर सिर्फ़ शब्द और भरोसा पढ़ता है", "ನಮ್ಮ ಸರ್ವರ್‌ನ ಕ್ಲಾಸಿಫೈಯರ್ ಪದಗಳು ಮತ್ತು ವಿಶ್ವಾಸ ಮಾತ್ರ ಓದುತ್ತದೆ"), real: true },
  { stage: t("App's voice", "ऐप की आवाज़", "ಆ್ಯಪ್ ಧ್ವನಿ"), where: t("Your device's text-to-speech", "आपके डिवाइस का टेक्स्ट-टू-स्पीच", "ನಿಮ್ಮ ಸಾಧನದ ಟೆಕ್ಸ್ಟ್-ಟು-ಸ್ಪೀಚ್"), real: true },
  { stage: t("Privacy", "गोपनीयता", "ಗೌಪ್ಯತೆ"), where: t("The place you name (or your GPS position, if you tap 📍) is sent to OpenStreetMap to search. Nothing you say is stored.", "आपकी बताई जगह (या 📍 दबाने पर GPS) खोज के लिए OpenStreetMap को जाती है। आपकी बातें सेव नहीं होतीं।", "ನೀವು ಹೇಳುವ ಸ್ಥಳ (ಅಥವಾ 📍 ಒತ್ತಿದರೆ GPS) ಹುಡುಕಲು OpenStreetMap ಗೆ ಹೋಗುತ್ತದೆ. ನೀವು ಹೇಳಿದ್ದು ಸಂಗ್ರಹವಾಗುವುದಿಲ್ಲ."), real: true },
];
