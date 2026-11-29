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

type U = [text: string, check: (u: ReturnType<typeof understandRules>) => boolean, label: string];
const UNDERSTAND: U[] = [
  ["I need an ICU bed with a ventilator near Whitefield, my father had a heart attack", (u) => u.areaId === "whitefield" && u.need === "ICU_VENTILATOR" && u.condition === "heart patient", "full request"],
  ["ICU bed chahiye Koramangala ke paas, jaldi", (u) => u.areaId === "koramangala" && u.need === "ICU" && u.lang === "hi", "Hinglish"],
  ["nanna appa ge ICU beku Jayanagar hattira", (u) => u.areaId === "jayanagar" && u.lang === "kn", "Kannada-English"],
  ["need ventilator bed near vaitfield", (u) => u.areaId === "whitefield", "accent: vaitfield"],
  ["bed in e city please", (u) => u.areaId === "ecity", "e city"],
  ["near marathalli", (u) => u.areaId === "marathahalli", "marathalli"],
  ["not Whitefield, Marathahalli", (u) => u.areaId === "marathahalli" && u.rejectedAreaId === "whitefield", "correction"],
  ["Whitefield nahi, Marathahalli", (u) => u.areaId === "marathahalli" && u.rejectedAreaId === "whitefield", "Hindi correction"],
  ["my newborn baby needs a bed in HSR", (u) => u.need === "NICU" && u.areaId === "hsr", "NICU"],
  ["he is not breathing", (u) => u.emergency, "emergency"],
  ["stop", (u) => u.command === "STOP", "stop"],
  ["call the first one", (u) => u.command === "CALL_FIRST", "call first"],
  ["book the second one", (u) => u.command === "CALL_NUMBER" && u.optionIndex === 1, "call second"],
  ["show me directions", (u) => u.command === "DIRECTIONS", "directions"],
  ["search a bigger area", (u) => u.command === "WIDER", "wider"],
  ["yes please", (u) => u.command === "YES", "yes"],
  ["my mother is 72 years old, ICU in Hebbal", (u) => u.patientAge === 72 && u.areaId === "hebbal", "age"],
  ["I need a bed", (u) => !u.areaId && !u.need, "missing area and type"],
  // The brief's rules: never guess below 0.6, eight areas only, a plain "bed" is not a bed type
  ["I need an ICU bed near Malleshwaram, my father had a heart attack", (u) => !u.areaId && u.unknownPlace === "Malleshwaram" && u.need === "ICU", "area not in list"],
  ["okay find the bed fast", (u) => !u.need && !u.areaId, "plain bed is no type"],
  ["the hospital is too far", (u) => !u.need && !u.areaId, "chatter mid-search"],
  ["not Whitefield", (u) => u.rejectedAreaId === "whitefield" && !u.areaId, "rejection alone"],
  ["he is unconscious, need ICU near Hebbal", (u) => u.emergency && u.areaId === "hebbal" && u.need === "ICU", "emergency + request"],
  // Native script, as Chrome's hi-IN / kn-IN recognisers return it
  ["मुझे व्हाइटफील्ड के पास वेंटिलेटर वाला आईसीयू बेड चाहिए, पापा को हार्ट अटैक आया है", (u) => u.areaId === "whitefield" && u.need === "ICU_VENTILATOR" && u.condition === "heart patient" && u.lang === "hi", "Hindi script"],
  ["ನನಗೆ ಜಯನಗರ ಹತ್ತಿರ ಐಸಿಯು ಬೆಡ್ ಬೇಕು, ಅಪ್ಪನಿಗೆ ಸ್ಟ್ರೋಕ್ ಆಗಿದೆ", (u) => u.areaId === "jayanagar" && u.need === "ICU" && u.condition === "stroke patient" && u.lang === "kn", "Kannada script"],
  ["कोरमंगला में आईसीयू बेड", (u) => u.areaId === "koramangala", "Hindi area"],
  ["ಮಾರತಹಳ್ಳಿ", (u) => u.areaId === "marathahalli", "Kannada area"],
  ["व्हाइटफील्ड नहीं, मराठाहल्ली", (u) => u.areaId === "marathahalli" && u.rejectedAreaId === "whitefield", "Hindi script correction"],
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

// LLM-style phrasings the old phrase bank never produced, including traps that must never become AVAILABLE
REPLIES.push(
  ["We had a ventilator bed this morning but it's gone now.", 0.88, "MAIN", "ICU_VENTILATOR", ["FULL", "UNCLEAR"]],
  ["Not sure, honestly, the in-charge is on rounds.", 0.86, "MAIN", "ICU", ["UNCLEAR", "MAYBE"]],
  ["Still no bed, so I can't keep anything for you.", 0.9, "HOLD_BED", "ICU", "FULL"],
  ["Okay, we'll hold the bed for him, come fast.", 0.9, "HOLD_BED", "ICU", "AVAILABLE"],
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
for (const [text, check, label] of UNDERSTAND) {
  const u = understandRules(text, 0.9);
  const ok = check(u);
  ok ? pass++ : fail++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label.padEnd(16)} ${ok ? "" : JSON.stringify(u)}`);
}
console.log("\nNever guess below 0.6 confidence");
for (const [text, conf] of [["ICU bed near Whitefield", 0.5], ["Vaitfield", 0.45], ["Koramangala", 0.3]] as [string, number][]) {
  const u = understandRules(text, conf);
  const ok = u.lowConfidence && u.areaGuesses.length > 0;
  ok ? pass++ : fail++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${text} @ ${conf} -> asks again, guesses ${u.areaGuesses.map((g) => g.name).join(", ")}`);
}

console.log("\nLLM reading + rules safety check");
const fake = (intent: ReplyIntent) => ({ intent, certainty: 0.9, source: "llm" as const });
const SAFETY: [string, number, ReplyIntent, ReplyIntent[]][] = [
  ["Yes … one … bed …", 0.42, "AVAILABLE", ["UNCLEAR"]],
  ["Available? No, sorry, all full.", 0.9, "AVAILABLE", ["UNCLEAR"]],
  ["Yes, one ICU bed is free right now.", 0.9, "AVAILABLE", ["AVAILABLE"]],
  ["Full, sorry.", 0.45, "FULL", ["UNCLEAR"]],
];
for (const [text, conf, llmSays, want] of SAFETY) {
  const got = combine(fake(llmSays), text, conf, { expect: "MAIN", need: "ICU" }).intent;
  const ok = want.includes(got);
  if (got === "AVAILABLE" && !want.includes("AVAILABLE")) dangerous++;
  ok ? pass++ : fail++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  LLM said ${llmSays.padEnd(9)} -> ${got.padEnd(9)} ${text}`);
}
console.log(`\n${pass} passed, ${fail} failed, ${dangerous} dangerous false "Available"\n`);
if (dangerous > 0 || fail > 0) process.exitCode = 1;
