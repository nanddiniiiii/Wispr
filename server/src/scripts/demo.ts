/**
 * npm run demo:cli -- "I need an ICU bed with a ventilator near Whitefield, my father had a heart attack"
 * One full search in the terminal, no browser: understands the sentence, calls every hospital within 10 km
 * in parallel (Gemini receptionists when GEMINI_API_KEY is set, else the offline generator), prints the answer.
 */
import { config as loadEnv } from "dotenv";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { areaById, type CallState } from "@swarm/shared";

loadEnv({ path: resolve(dirname(fileURLToPath(import.meta.url)), "../../../.env") });
const { Swarm } = await import("../calls/swarm");
const { planCalls } = await import("../geo/places");
const { understand } = await import("../nlu/understand");

const text = process.argv.slice(2).join(" ") || "I need an ICU bed with a ventilator near Whitefield, my father had a heart attack";
const seedArg = process.env.SEED ? Number(process.env.SEED) : undefined;

const u = await understand(text, 0.9);
console.log(`\nYou said: "${text}"`);
console.log(`Understood (${u.source}): bed=${u.need ?? "ICU (default)"} area=${u.areaId ?? u.unknownPlace ?? "?"} condition=${u.condition ?? "-"} lang=${u.lang}${u.emergency ? " EMERGENCY: call 108" : ""}\n`);

const area = u.areaId ? areaById(u.areaId) : undefined;
if (!area) {
  console.log("Which area are you in?");
  process.exit(0);
}
const origin = { lat: area.lat, lng: area.lng, label: area.name, areaId: area.id };
const planned = planCalls(origin, process.env.WIDE === "1");
console.log(`Calling ${planned.length} hospital(s) within 10 km of ${origin.label}: ${planned.map((p) => `${p.place.short} ${p.distanceKm} km`).join(", ")}\n`);

const shown = new Map<string, number>();
const colour = (s: string) =>
  s === "AVAILABLE" ? `\x1b[32m${s}\x1b[0m` : s === "MAYBE" ? `\x1b[33m${s}\x1b[0m` : s === "FULL" ? `\x1b[90m${s}\x1b[0m` : s === "NO_ANSWER" ? `\x1b[31m${s}\x1b[0m` : s;

const swarm = new Swarm(
  { need: u.need ?? "ICU", origin, condition: u.condition, patientAge: u.patientAge, lang: u.lang, seed: seedArg },
  planned,
  { speed: 0.25, retryWaitMs: 30_000 },
  {
    onUpdate(c: CallState) {
      const name = c.place.short.padEnd(12);
      const from = shown.get(c.placeId) ?? 0;
      for (const l of c.transcript.slice(from)) console.log(`  ${name} ${l.speaker.padEnd(8)} ${l.text}`);
      shown.set(c.placeId, c.transcript.length);
      if (["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER"].includes(c.status)) console.log(`  ${name} => ${colour(c.status)}${c.note ? ` (${c.note})` : ""}`);
    },
    onFirstBed() {
      console.log(`\n  >>> Found one bed already, still checking others.\n`);
    },
    onDone() {},
  },
);
console.log(`Receptionists: ${swarm.engine.receptionist}, reading: ${swarm.engine.classifier}\n`);

const summary = await swarm.run();
console.log(`\n${summary.replied} of ${summary.total} answered. Top options:`);
summary.options.forEach((o, i) => {
  console.log(`  ${i + 1}. ${o.place.short}, ${o.place.area}, ${o.distanceKm} km, ${colour(o.status)}${o.contact ? `, ask for ${o.contact}` : ""}${o.note ? ` (${o.note})` : ""}`);
});
if (!summary.options.length) console.log("  No ICU beds nearby. Search a bigger area?");
