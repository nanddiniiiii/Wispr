/**
 * npm test -w server
 * 1) Reply classifier on HELD-OUT phrasings that the simulator never generates
 *    (a fairer test than the eval, whose phrase bank was written alongside the classifier).
 * 2) Request understanding: areas, bed types, corrections, commands, emergencies.
 */
import type { BedType } from "@swarm/shared";
import { classifyRules, type Expect, type ReplyIntent } from "../classify/classifier";
import { understandRules } from "../nlu/extract";

type C = [text: string, conf: number, expect: Expect, bed: BedType, want: ReplyIntent | ReplyIntent[]];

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
  ["I need an ICU bed with a ventilator near Whitefield, my father had a heart attack", (u) => u.areaId === "whitefield" && u.bedType === "ICU_VENTILATOR" && u.condition === "heart patient", "full request"],
  ["ICU bed chahiye Koramangala ke paas, jaldi", (u) => u.areaId === "koramangala" && u.bedType === "ICU" && u.lang === "hi", "Hinglish"],
  ["nanna appa ge ICU beku Jayanagar hattira", (u) => u.areaId === "jayanagar" && u.lang === "kn", "Kannada-English"],
  ["need ventilator bed near vaitfield", (u) => u.areaId === "whitefield", "accent: vaitfield"],
  ["bed in e city please", (u) => u.areaId === "ecity", "e city"],
  ["near marathalli", (u) => u.areaId === "marathahalli", "marathalli"],
  ["not Whitefield, Marathahalli", (u) => u.areaId === "marathahalli" && u.rejectedAreaId === "whitefield", "correction"],
  ["Whitefield nahi, Bellandur", (u) => u.areaId === "bellandur" && u.rejectedAreaId === "whitefield", "Hindi correction"],
  ["my newborn baby needs a bed in HSR", (u) => u.bedType === "NICU" && u.areaId === "hsr", "NICU"],
  ["he is not breathing", (u) => u.emergency, "emergency"],
  ["stop", (u) => u.command === "STOP", "stop"],
  ["call the first one", (u) => u.command === "CALL_FIRST", "call first"],
  ["book the second one", (u) => u.command === "CALL_NUMBER" && u.optionIndex === 1, "call second"],
  ["show me directions", (u) => u.command === "DIRECTIONS", "directions"],
  ["search a bigger area", (u) => u.command === "WIDER", "wider"],
  ["yes please", (u) => u.command === "YES", "yes"],
  ["my mother is 72 years old, ICU in Hebbal", (u) => u.patientAge === 72 && u.areaId === "hebbal", "age"],
  ["I need a bed", (u) => !u.areaId, "missing area"],
];

let pass = 0;
let fail = 0;
let dangerous = 0;
console.log("\nReply classifier: held-out phrasings");
for (const [text, conf, expect, bed, want] of REPLIES) {
  const got = classifyRules(text, conf, { expect, bedType: bed }).intent;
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
console.log(`\n${pass} passed, ${fail} failed, ${dangerous} dangerous false "Available"\n`);
if (dangerous > 0) process.exitCode = 1;
