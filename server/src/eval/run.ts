/**
 * npm run eval            ~1,000 simulated calls, offline (phrase generator + rules), instant.
 * npm run eval -- --llm --n=40   Gemini plays the receptionists and reads the replies (uses API quota).
 * Every final status is checked against the call's hidden truth, which the classifier never sees.
 */
import { config as loadEnv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { AREAS, NEEDS, type CallStatus } from "@swarm/shared";

loadEnv({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env") });
const { planCalls } = await import("../geo/places");
const { Swarm } = await import("../calls/swarm");
const { makeRng, pick } = await import("../lib/rng");
const { geminiEnabled, geminiModel } = await import("../llm/gemini");
type Sim = import("../sim/receptionist").SimReceptionist;

const LLM = process.argv.includes("--llm");
const TARGET = Number(process.argv.find((a) => a.startsWith("--n="))?.slice(4) ?? (LLM ? 40 : 1000));
const VERBOSE = process.argv.includes("--verbose");
const SEED = Number(process.argv.find((a) => a.startsWith("--seed="))?.slice(7) ?? 2026);

const expected = (truth: string): CallStatus =>
  truth === "AVAILABLE" ? "AVAILABLE" : truth === "FULL" ? "FULL" : truth === "BUSY" || truth === "NO_ANSWER" ? "NO_ANSWER" : "MAYBE";

const STATUSES: CallStatus[] = ["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER"];

async function main() {
  if (LLM && !geminiEnabled()) {
    console.log("No GEMINI_API_KEY in .env: run without --llm, or add the key.");
    process.exitCode = 1;
    return;
  }
  const rng = makeRng(SEED);
  const confusion = new Map<string, number>();
  const truthMix = new Map<string, number>();
  let calls = 0;
  let correct = 0;
  let falseAvailable = 0;
  let missedBedSafe = 0;
  let missedBedWrong = 0;
  let holdChecks = 0;
  let holdCorrect = 0;
  let holdWrongKeep = 0;
  let llmSearches = 0;
  let searches = 0;
  const failures: string[] = [];

  while (calls < TARGET) {
    const need = pick(rng, NEEDS);
    const area = pick(rng, AREAS);
    const request = {
      need,
      origin: { lat: area.lat, lng: area.lng, label: area.name, areaId: area.id },
      lang: "en" as const,
      condition: "heart patient",
      patientAge: 64,
      wide: true,
      seed: LLM ? undefined : Math.floor(rng() * 1e9),
    };
    const planned = planCalls(request.origin, true);
    const swarm = new Swarm(request, planned, { speed: 0, retryWaitMs: 0 }, { onUpdate() {}, onFirstBed() {}, onDone() {} }, undefined, { llm: LLM });
    await swarm.run(0);
    searches++;
    if (swarm.engine.receptionist === "gemini") llmSearches++;
    for (const s of swarm.sessions) {
      const truth = (s.receptionist as Sim).truth;
      truthMix.set(truth.kind, (truthMix.get(truth.kind) ?? 0) + 1);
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
        if (res.kept === truth.stillThereLater) holdCorrect++;
        if (res.kept === true && !truth.stillThereLater) holdWrongKeep++;
      }
    }
  }

  const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(1)}%` : "n/a");
  const mode = LLM ? `Gemini receptionists + Gemini reading (${await geminiModel()}), ${llmSearches}/${searches} searches written by the LLM` : "offline phrase generator + rules";
  console.log(`\nSwarm Caller eval: ${calls} simulated calls, ${mode} (seed ${SEED})\n`);
  console.log(`  Final status correct:          ${correct}/${calls}  (${pct(correct, calls)})`);
  console.log(`  FALSE "Available" (dangerous): ${falseAvailable}`);
  console.log(`  Real bed shown as "Maybe, call to confirm" (safe miss): ${missedBedSafe}`);
  console.log(`  Real bed shown as Full / No answer (wrong miss):         ${missedBedWrong}`);
  console.log(`  Keep-the-bed calls correct:    ${holdCorrect}/${holdChecks}  (${pct(holdCorrect, holdChecks)}), wrongly "kept": ${holdWrongKeep}`);
  const t = (k: string[]) => k.reduce((s, x) => s + (truthMix.get(x) ?? 0), 0);
  console.log(
    `\n  Hidden outcome mix (brief: 25 / 15 / 45 / 15): available ${pct(t(["AVAILABLE"]), calls)}, maybe ${pct(t(["LATER", "DIFFERENT_BED", "UNSURE"]), calls)}, full ${pct(t(["FULL"]), calls)}, busy or no answer ${pct(t(["BUSY", "NO_ANSWER"]), calls)}`,
  );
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

await main();
