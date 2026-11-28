/**
 * npm run demo:cli -- "I need an ICU bed with a ventilator near Whitefield, my father had a heart attack"
 * Runs one swarm in the terminal (no browser needed) so you can watch the calls happen.
 */
import { hospitalById, type CallState } from "@swarm/shared";
import { Swarm } from "../calls/swarm";
import { rulesClassifier } from "../classify";
import { understandRules } from "../nlu/extract";

const text = process.argv.slice(2).join(" ") || "I need an ICU bed with a ventilator near Whitefield, my father had a heart attack";
const seedArg = process.env.SEED ? Number(process.env.SEED) : undefined;

const u = understandRules(text, 0.9);
console.log(`\nYou said: "${text}"`);
console.log(`Understood: bed=${u.bedType ?? "ICU (default)"} area=${u.areaId ?? "?"} condition=${u.condition ?? "-"} lang=${u.lang}\n`);
if (!u.areaId) {
  console.log("Which area are you in? (no area found)");
  process.exit(0);
}

const shown = new Map<string, number>();
const colour = (s: string) =>
  s === "AVAILABLE" ? `\x1b[32m${s}\x1b[0m` : s === "MAYBE" ? `\x1b[33m${s}\x1b[0m` : s === "FULL" ? `\x1b[90m${s}\x1b[0m` : s === "NO_ANSWER" ? `\x1b[31m${s}\x1b[0m` : s;

const swarm = new Swarm(
  { bedType: u.bedType ?? "ICU", areaId: u.areaId, condition: u.condition, patientAge: u.patientAge, lang: u.lang, seed: seedArg },
  rulesClassifier,
  { speed: 0.25, retryWaitMs: 8000 },
  {
    onUpdate(c: CallState) {
      const name = hospitalById(c.hospitalId)!.name.padEnd(26);
      const from = shown.get(c.hospitalId) ?? 0;
      for (const l of c.transcript.slice(from)) console.log(`  ${name} ${l.speaker.padEnd(8)} ${l.text}`);
      shown.set(c.hospitalId, c.transcript.length);
      if (["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER"].includes(c.status)) console.log(`  ${name} => ${colour(c.status)}${c.note ? ` (${c.note})` : ""}`);
    },
    onFirstBed(id) {
      console.log(`\n  >>> Found one bed already (${hospitalById(id)!.name}), still checking others.\n`);
    },
    onDone() {},
  },
);

const summary = await swarm.run();
console.log(`\n${summary.replied} of ${summary.total} hospitals replied. Top options:`);
summary.options.forEach((o, i) => {
  const h = hospitalById(o.hospitalId)!;
  console.log(`  ${i + 1}. ${h.name}, ${o.distanceKm} km, ${colour(o.status)}${o.contact ? `, ask for ${o.contact}` : ""}${o.note ? `, ${o.note}` : ""}`);
});
if (!summary.options.length) console.log("  No ICU beds nearby. Search a bigger area?");
const first = summary.options.find((o) => o.status === "AVAILABLE");
if (first) {
  const res = await swarm.session(first.hospitalId)!.holdBed();
  console.log(`\nHolding the bed at ${hospitalById(first.hospitalId)!.name}:`);
  for (const l of res.transcript) console.log(`  ${l.speaker.padEnd(8)} ${l.text}`);
  console.log(res.kept ? "  => Bed is being kept." : res.kept === false ? "  => Bed is gone. Offer the next option." : "  => Couldn't confirm.");
}
