/**
 * npm test -w server
 * 1) Reply classifier on HELD-OUT phrasings that the simulator never generates
 *    (a fairer test than the eval, whose phrase bank was written alongside the classifier).
 * 2) Request understanding: areas, bed types, corrections, commands, emergencies.
 */
import type { NeedKind } from "@swarm/shared";
import { classifyRules, type Expect, type ReplyIntent } from "../classify/classifier";
import { understandRules } from "../nlu/extract";
import { combine } from "../classify";

type C = [text: string, conf: number, expect: Expect, bed: NeedKind, want: ReplyIntent | ReplyIntent[]];

// Never-seen phrasings. Some are hard on purpose.
const REPLIES: C[] = [
  ["Yes ma'am, we've got a ventilator bed open, send the patient over.", 0.9, "MAIN", "ICU_VENTILATOR", "AVAILABLE"],
  ["There's one ICU bed vacant on the third floor.", 0.88, "MAIN", "ICU", "AVAILABLE"],
  ["ICU bed free hai, turant le aao.", 0.8, "MAIN", "ICU", "AVAILABLE"],
  ["Ondu bed free ide, bega karkondu banni.", 0.8, "MAIN", "ICU", "AVAILABLE"],
  ["We're packed, no space at all in the ICU.", 0.9, "MAIN", "ICU", ["FULL", "UNCLEAR"]],
  ["Sorry madam, no vacancy in ICU today.", 0.9, "MAIN", "ICU", "FULL"],
  ["Koi bed nahi hai abhi, sorry.", 0.85, "MAIN", "ICU", ["FULL", "UNCLEAR"]],
  ["Ventilator beds are all occupied.", 0.9, "MAIN", "ICU_VENTILATOR", "FULL"],
  ["A patient is shifting to the ward, so maybe after 3 hours.", 0.85, "MAIN", "ICU", "MAYBE"],
  ["Try again tonight, we might get a discharge.", 0.86, "MAIN", "ICU", "MAYBE"],
  ["Rathri call maadi, discharge aagbahudu.", 0.8, "MAIN", "ICU", ["MAYBE", "UNCLEAR"]],
  ["ICU bed is there but ventilator is not free.", 0.88, "MAIN", "ICU_VENTILATOR", ["DIFFERENT_BED", "UNCLEAR"]],
  ["We can give an HDU bed, ICU is not possible.", 0.88, "MAIN", "ICU", "DIFFERENT_BED"],
  ["Hold on, I'm asking the sister in charge.", 0.9, "MAIN", "ICU", "HOLD"],
  ["I'll put you through to the ICU.", 0.9, "MAIN", "ICU", ["TRANSFER", "UNCLEAR"]],
  ["Who is the patient? Is it an emergency case?", 0.9, "MAIN", "ICU", "QUESTION"],
  ["How old is he?", 0.9, "MAIN", "ICU", "QUESTION"],
  ["… bed … free … come …", 0.35, "MAIN", "ICU", "UNCLEAR"],
  ["… not … available …", 0.4, "MAIN", "ICU", "UNCLEAR"],
  ["yes … one … ventilator …", 0.45, "MAIN", "ICU_VENTILATOR", "UNCLEAR"],
  ["Yes, it's free.", 0.82, "YESNO", "ICU", "AVAILABLE"],
  ["No no, full.", 0.82, "YESNO", "ICU", "FULL"],
  ["Ask for Doctor Banerjee at casualty.", 0.9, "CONTACT", "ICU", "CONTACT"],
  ["Nobody specific, just come.", 0.9, "CONTACT", "ICU", "UNCLEAR"],
  // Dangerous traps: must NEVER become AVAILABLE
  ["We have no ICU beds available.", 0.9, "MAIN", "ICU", ["FULL", "UNCLEAR"]],
  ["Available? No, sorry.", 0.9, "MAIN", "ICU", ["FULL", "UNCLEAR"]],
  ["We had one free bed but it just got taken.", 0.88, "MAIN", "ICU", ["FULL", "UNCLEAR"]],
  ["Hello, yes, tell me.", 0.9, "MAIN", "ICU", ["GREETING", "UNCLEAR"]],
];

type U = [text: string, check: (u: ReturnType<typeof understandRules>) => boolean, label: string, expect?: "area" | "medicine" | "need"];
const UNDERSTAND: U[] = [
  ["I need an ICU bed with a ventilator near Whitefield, my father had a heart attack", (u) => u.areaId === "whitefield" && u.need === "ICU_VENTILATOR" && u.condition === "heart patient", "full request"],
  ["ICU bed chahiye Koramangala ke paas, jaldi", (u) => u.areaId === "koramangala" && u.need === "ICU" && u.lang === "hi", "Hinglish"],
  ["nanna appa ge ICU beku Jayanagar hattira", (u) => u.areaId === "jayanagar" && u.lang === "kn", "Kannada-English"],
  ["need ventilator bed near vaitfield", (u) => u.areaId === "whitefield", "accent: vaitfield"],
  ["bed in e city please", (u) => u.areaId === "ecity", "e city"],
  ["near marathalli", (u) => u.areaId === "marathahalli", "marathalli"],
  ["not Whitefield, Marathahalli", (u) => u.areaId === "marathahalli" && u.rejectedAreaId === "whitefield", "correction"],
  ["Whitefield nahi, Bellandur", (u) => u.areaId === "bellandur" && u.rejectedAreaId === "whitefield", "Hindi correction"],
  ["my newborn baby needs a bed in HSR", (u) => u.need === "NICU" && u.areaId === "hsr", "NICU"],
  ["he is not breathing", (u) => u.emergency, "emergency"],
  ["stop", (u) => u.command === "STOP", "stop"],
  ["call the first one", (u) => u.command === "CALL_FIRST", "call first"],
  ["book the second one", (u) => u.command === "CALL_NUMBER" && u.optionIndex === 1, "call second"],
  ["show me directions", (u) => u.command === "DIRECTIONS", "directions"],
  ["search a bigger area", (u) => u.command === "WIDER", "wider"],
  ["yes please", (u) => u.command === "YES", "yes"],
  ["my mother is 72 years old, ICU in Hebbal", (u) => u.patientAge === 72 && u.areaId === "hebbal", "age"],
  ["I need a bed", (u) => !u.areaId && !u.placeText, "missing area"],
  // Any place in Bangalore, and needs beyond ICU beds
  ["I need an ICU bed near Malleshwaram, my father had a heart attack", (u) => u.placeText === "Malleshwaram" && u.need === "ICU", "any place"],
  ["need O negative blood in BTM Layout urgently", (u) => u.need === "BLOOD" && u.needDetail === "O negative" && u.placeText === "BTM Layout", "blood + group"],
  ["epipen near Manyata Tech Park, my son is having an allergic reaction", (u) => u.need === "MEDICINE" && u.needDetail === "adrenaline (EpiPen)" && u.placeText === "Manyata Tech Park", "EpiPen"],
  ["oxygen cylinder near me", (u) => u.need === "OXYGEN" && u.nearMe, "oxygen near me"],
  ["snake bite, need antivenom in Yelahanka", (u) => u.need === "MEDICINE" && u.needDetail === "snake antivenom" && u.placeText === "Yelahanka", "antivenom"],
  ["ICU bed chahiye Basavanagudi ke paas", (u) => u.need === "ICU" && u.placeText === "Basavanagudi", "Hinglish place"],
  ["need an emergency bed near Jayanagar 4th block", (u) => u.need === "ER" && u.areaId === "jayanagar", "ER bed"],
  ["not Whitefield, Malleshwaram", (u) => u.placeText === "Malleshwaram" && u.rejectedAreaId === "whitefield" && !u.areaId, "correction to new place"],
  ["मेरे पास ऑक्सीजन सिलेंडर चाहिए", (u) => u.need === "OXYGEN" && u.nearMe, "Hindi oxygen near me"],
  ["ಬಿಟಿಎಂ ಲೇಔಟ್ ಹತ್ತಿರ ರಕ್ತ ಬೇಕು", (u) => u.need === "BLOOD" && Boolean(u.placeText), "Kannada blood + place"],
  // Not places: these must never trigger a map lookup
  ["my father is very sick", (u) => !u.placeText && !u.areaId, "not a place: sick"],
  ["thank you", (u) => !u.placeText, "not a place: thanks"],
  ["how far is it", (u) => !u.placeText, "not a place: how far"],
  ["heart attack", (u) => !u.placeText && u.condition === "heart patient", "not a place: condition"],
  ["need blood in 2 hours", (u) => u.need === "BLOOD" && !u.placeText, "not a place: time"],
  ["ICU bed for my mother at night", (u) => u.need === "ICU" && !u.placeText, "not a place: night"],
  ["मुझे मदद चाहिए", (u) => !u.placeText && !u.need, "Hindi 'I need help'"],
  ["I need help", (u) => !u.need && !u.placeText, "vague: ask what is needed"],
  // Bare place names only count when the app asked for an area
  ["Malleshwaram", (u) => u.placeText === "Malleshwaram", "bare place when asked", "area"],
  ["thank you", (u) => !u.placeText, "bare 'thank you' when asked", "area"],
  // Babies, ambulance, medicines
  ["my baby is 2 days old and needs ICU", (u) => u.need === "NICU" && u.patientAge === 0, "infant -> NICU"],
  ["need ICU, patient is 8 months old", (u) => u.need === "NICU", "8 months -> NICU"],
  ["ambulance please", (u) => u.ambulance, "ambulance -> 108"],
  ["I need paracetamol near Indiranagar", (u) => u.need === "MEDICINE" && u.needDetail === "paracetamol", "paracetamol"],
  ["amlodipine", (u) => u.need === "MEDICINE" && u.needDetail === "amlodipine", "medicine name when asked", "medicine"],
  ["विल्सन गार्डन के पास ICU बेड चाहिए", (u) => u.placeNative === "विल्सन गार्डन", "native place kept"],
  // Government / Ayushman filter and the handover card
  ["sarkari hospital mein ICU bed chahiye near Jayanagar", (u) => u.govtOnly && u.need === "ICU" && u.placeText === "Jayanagar", "sarkari -> govt only"],
  ["I have an Ayushman card, need ICU near Malleshwaram", (u) => u.govtOnly && u.placeText === "Malleshwaram", "Ayushman -> govt only"],
  ["सरकारी अस्पताल में ICU बेड", (u) => u.govtOnly && u.need === "ICU" && !u.placeText, "Hindi sarkari, no fake place"],
  ["need ICU near Hebbal", (u) => !u.govtOnly, "no govt filter by default"],
  ["show the card", (u) => u.command === "CARD", "handover card command"],
  ["start directions", (u) => u.command === "DIRECTIONS", "directions command"],
  // Native script, as Chrome's hi-IN / kn-IN recognisers return it
  ["मुझे व्हाइटफील्ड के पास वेंटिलेटर वाला आईसीयू बेड चाहिए, पापा को हार्ट अटैक आया है", (u) => u.areaId === "whitefield" && u.need === "ICU_VENTILATOR" && u.condition === "heart patient" && u.lang === "hi", "Hindi script"],
  ["ನನಗೆ ಜಯನಗರ ಹತ್ತಿರ ಐಸಿಯು ಬೆಡ್ ಬೇಕು, ಅಪ್ಪನಿಗೆ ಸ್ಟ್ರೋಕ್ ಆಗಿದೆ", (u) => u.areaId === "jayanagar" && u.need === "ICU" && u.condition === "stroke patient" && u.lang === "kn", "Kannada script"],
  ["कोरमंगला में आईसीयू बेड", (u) => u.areaId === "koramangala", "Hindi area"],
  ["ಮಾರತಹಳ್ಳಿ", (u) => u.areaId === "marathahalli", "Kannada area"],
  ["व्हाइटफील्ड नहीं, बेलंदूर", (u) => u.areaId === "bellandur" && u.rejectedAreaId === "whitefield", "Hindi correction"],
  ["रुको", (u) => u.command === "STOP", "Hindi stop"],
  ["ನಿಲ್ಲಿಸಿ", (u) => u.command === "STOP", "Kannada stop"],
  ["पहले वाले को कॉल करो", (u) => u.command === "CALL_FIRST", "Hindi call first"],
  ["ಮೊದಲನೇದಕ್ಕೆ ಕರೆ ಮಾಡಿ", (u) => u.command === "CALL_FIRST", "Kannada call first"],
  ["हाँ", (u) => u.command === "YES", "Hindi yes"],
  ["ಹೌದು", (u) => u.command === "YES", "Kannada yes"],
  ["नहीं", (u) => u.command === "NO", "Hindi no"],
  ["रास्ता दिखाओ", (u) => u.command === "DIRECTIONS", "Hindi directions"],
  ["वह सांस नहीं ले रहे", (u) => u.emergency, "Hindi emergency"],
  ["ಅವರಿಗೆ ಉಸಿರು ಇಲ್ಲ", (u) => u.emergency, "Kannada emergency"],
];

const NATIVE_REPLIES: C[] = [
  ["हाँ जी, एक आईसीयू बेड खाली है, इमरजेंसी में आ जाइए", 0.85, "MAIN", "ICU", "AVAILABLE"],
  ["सब फुल है, सॉरी", 0.85, "MAIN", "ICU", "FULL"],
  ["एक मिनट होल्ड कीजिए", 0.85, "MAIN", "ICU", "HOLD"],
  ["दो घंटे बाद कॉल कीजिए", 0.85, "MAIN", "ICU", "MAYBE"],
  ["ಹೌದು, ಒಂದು ಐಸಿಯು ಬೆಡ್ ಇದೆ, ಬನ್ನಿ", 0.85, "MAIN", "ICU", "AVAILABLE"],
  ["ಎಲ್ಲಾ ಫುಲ್ ಆಗಿದೆ", 0.85, "MAIN", "ICU", "FULL"],
  ["डॉक्टर राव से मिलिए", 0.85, "CONTACT", "ICU", "CONTACT"],
];
REPLIES.push(...NATIVE_REPLIES);

// Stock items (oxygen, blood, medicines), never-seen phrasings
REPLIES.push(
  ["Yes, we've got two oxygen cylinders in stock right now.", 0.88, "MAIN", "OXYGEN", "AVAILABLE"],
  ["Sorry, adrenaline is out of stock since yesterday.", 0.88, "MAIN", "MEDICINE", "FULL"],
  ["O negative is finished, sorry.", 0.86, "MAIN", "BLOOD", "FULL"],
  ["Fresh stock arrives in 3 hours, call then.", 0.86, "MAIN", "MEDICINE", "MAYBE"],
  ["We only have B positive, not O negative.", 0.86, "MAIN", "BLOOD", ["DIFFERENT_BED", "UNCLEAR", "FULL"]],
  ["Only a concentrator, no big cylinder.", 0.86, "MAIN", "OXYGEN", "DIFFERENT_BED"],
  ["Antivenom stock hai, aa jaiye.", 0.8, "MAIN", "MEDICINE", "AVAILABLE"],
  ["We don't have it, try the government hospital.", 0.88, "MAIN", "MEDICINE", ["FULL", "UNCLEAR"]],
);

let pass = 0;
let fail = 0;
let dangerous = 0;
console.log("\nReply classifier: held-out phrasings");
for (const [text, conf, expect, bed, want] of REPLIES) {
  const got = classifyRules(text, conf, { expect, need: bed }).intent;
  const ok = (Array.isArray(want) ? want : [want]).includes(got);
  const wantsAvailable = (Array.isArray(want) ? want : [want]).includes("AVAILABLE");
  if (got === "AVAILABLE" && !wantsAvailable) dangerous++;
  ok ? pass++ : fail++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${got.padEnd(13)} ${text}`);
}
console.log("\nRequest understanding");
for (const [text, check, label, expect] of UNDERSTAND) {
  const u = understandRules(text, 0.9, expect);
  const ok = check(u);
  ok ? pass++ : fail++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label.padEnd(16)} ${ok ? "" : JSON.stringify(u)}`);
}
// The Gemini veto: even if the LLM says "available", a "no", a bad line or a "taken" must win.
console.log("\nGemini veto (an LLM wrongly saying AVAILABLE)");
const fakeYes = { intent: "AVAILABLE" as const, certainty: 0.9, source: "llm" as const };
const VETO: [string, number][] = [
  ["Available? No, sorry.", 0.92],
  ["We had one free bed but it just got taken.", 0.9],
  ["Yes … ICU … free …", 0.5],
  ["ICU is full, try Manipal.", 0.95],
  ["Not available right now.", 0.95],
];
for (const [text, conf] of VETO) {
  const got = combine(fakeYes, text, conf, { expect: "MAIN", need: "ICU" }).intent;
  const ok = got !== "AVAILABLE";
  if (!ok) dangerous++;
  ok ? pass++ : fail++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${got.padEnd(13)} ${text}`);
}
{
  const got = combine(fakeYes, "Yes, we have one ICU bed free right now.", 0.93, { expect: "MAIN", need: "ICU" }).intent;
  got === "AVAILABLE" ? pass++ : fail++;
  console.log(`  ${got === "AVAILABLE" ? "PASS" : "FAIL"}  ${got.padEnd(13)} clear yes is kept`);
}
console.log(`\n${pass} passed, ${fail} failed, ${dangerous} dangerous false "Available"\n`);
if (dangerous > 0) process.exitCode = 1;
