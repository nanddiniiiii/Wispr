/**
 * npm run eval
 * Runs ~1,000 simulated hospital calls at full speed and checks every final status
 * against the simulator's hidden truth, which the classifier never sees.
 */
import { AREAS, type CallStatus, type NeedKind } from "@swarm/shared";
import { planCalls } from "../geo/places";
import { Swarm } from "../calls/swarm";
import { rulesClassifier } from "../classify";
import { makeRng, pick } from "../lib/rng";
import { SimReceptionist } from "../sim/receptionist";

const TARGET = Number(process.argv.find((a) => a.startsWith("--n="))?.slice(4) ?? 1000);
const VERBOSE = process.argv.includes("--verbose");
const SEED = Number(process.argv.find((a) => a.startsWith("--seed="))?.slice(7) ?? 2026);

const expected = (truth: string): CallStatus =>
  truth === "AVAILABLE" ? "AVAILABLE" : truth === "FULL" ? "FULL" : truth === "MAYBE" || truth === "DIFFERENT_BED" ? "MAYBE" : "NO_ANSWER";

const STATUSES: CallStatus[] = ["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER"];

async function main() {
  const rng = makeRng(SEED);
  const confusion = new Map<string, number>();
  let calls = 0;
  let correct = 0;
  let falseAvailable = 0;
  let missedBedSafe = 0; // a real bed reported as MAYBE ("unclear, call to confirm")
  let missedBedWrong = 0; // a real bed reported as FULL / NO_ANSWER
  let holdChecks = 0;
  let holdCorrect = 0;
  let holdWrongKeep = 0;
  const failures: string[] = [];

  while (calls < TARGET) {
    const need = pick(rng, ["ICU", "ICU_VENTILATOR", "NICU", "ER", "OXYGEN", "BLOOD", "MEDICINE"] as NeedKind[]);
    const area = pick(rng, AREAS);
    const request = {
      need,
      needDetail: need === "BLOOD" ? pick(rng, ["O negative", "B positive", "AB negative"]) : need === "MEDICINE" ? pick(rng, ["adrenaline (EpiPen)", "snake antivenom", "insulin"]) : undefined,
      origin: { lat: area.lat, lng: area.lng, label: area.name },
      lang: "en" as const,
      condition: "heart patient",
      patientAge: 64,
      seed: Math.floor(rng() * 1e9),
    };
    // Offline: the eval uses the built-in demo places so it needs no network and is repeatable.
    const { calls: planned } = await planCalls(need, request.origin, false, true);
    const swarm = new Swarm(
      request,
      planned,
      rulesClassifier,
      { speed: 0, retryWaitMs: 0 },
      { onUpdate() {}, onFirstBed() {}, onDone() {} },
    );
    await swarm.run();
    for (const s of swarm.sessions) {
      const truth = (s.receptionist as SimReceptionist).truth;
      const want = expected(truth.kind);
      const got = s.state.status;
      calls++;
      const key = `${want}->${got}`;
      confusion.set(key, (confusion.get(key) ?? 0) + 1);
      if (want === got) correct++;
      else if (failures.length < 12) {
        failures.push(`[${truth.kind} -> ${got}] ${s.hospital.name}\n` + s.state.transcript.map((l) => `   ${l.speaker}: ${l.text}${l.confidence ? ` (${l.confidence})` : ""}`).join("\n"));
      }
      if (got === "AVAILABLE" && truth.kind !== "AVAILABLE") falseAvailable++;
      if (truth.kind === "AVAILABLE" && got !== "AVAILABLE") {
        if (got === "MAYBE") missedBedSafe++;
        else missedBedWrong++;
      }
      if (got === "AVAILABLE") {
        holdChecks++;
        const res = await s.holdBed();
        const want2 = truth.stillThereLater;
        if (res.kept === want2) holdCorrect++;
        if (res.kept === true && !want2) holdWrongKeep++;
      }
    }
  }

  const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(1)}%` : "n/a");
  console.log(`\nSwarm Caller eval: ${calls} simulated calls (seed ${SEED})\n`);
  console.log(`  Final status correct:          ${correct}/${calls}  (${pct(correct, calls)})`);
  console.log(`  FALSE "Available" (dangerous): ${falseAvailable}`);
  console.log(`  Real bed shown as "Maybe, call to confirm" (safe miss): ${missedBedSafe}`);
  console.log(`  Real bed shown as Full / No answer (wrong miss):         ${missedBedWrong}`);
  console.log(`  Hold-the-bed calls correct:    ${holdCorrect}/${holdChecks}  (${pct(holdCorrect, holdChecks)}), wrongly "kept": ${holdWrongKeep}`);
  console.log("\n  Confusion (truth -> app):");
  console.log("  " + ["truth \\ app", ...STATUSES].map((s) => s.padEnd(11)).join(""));
  for (const w of STATUSES) {
    console.log("  " + [w, ...STATUSES.map((g) => String(confusion.get(`${w}->${g}`) ?? 0))].map((s) => s.padEnd(11)).join(""));
  }
  if (VERBOSE && failures.length) {
    console.log("\n  Sample mismatches:\n");
    console.log(failures.join("\n\n"));
  }
  console.log("");
  if (falseAvailable > 0) process.exitCode = 1;
}

main();
