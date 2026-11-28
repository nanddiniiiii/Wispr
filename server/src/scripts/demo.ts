/**
 * npm run demo:cli -- "I need an ICU bed near Malleshwaram, my father had a heart attack"
 * Runs one search in the terminal (no browser needed): finds real places on OpenStreetMap,
 * gets road distances, and runs the parallel calls (simulated front desks).
 */
import type { CallState } from "@swarm/shared";
import { Swarm } from "../calls/swarm";
import { rulesClassifier } from "../classify";
import { geocode } from "../geo/osm";
import { planCalls } from "../geo/places";
import { areaById } from "@swarm/shared";
import { understandRules } from "../nlu/extract";

const text = process.argv.slice(2).join(" ") || "I need an ICU bed with a ventilator near Malleshwaram, my father had a heart attack";
const seedArg = process.env.SEED ? Number(process.env.SEED) : undefined;

const u = understandRules(text, 0.9);
console.log(`\nYou said: "${text}"`);
console.log(`Understood: need=${u.need ?? "ER (default)"}${u.needDetail ? ` (${u.needDetail})` : ""} area=${u.areaId ?? u.placeText ?? "?"} condition=${u.condition ?? "-"} lang=${u.lang}\n`);

const known = u.areaId ? areaById(u.areaId) : undefined;
const origin = known ? { lat: known.lat, lng: known.lng, label: known.name } : u.placeText ? await geocode(`${u.placeText}, Bengaluru`) : null;
if (!origin) {
  console.log("Which area are you in? (no place found)");
  process.exit(0);
}
const need = u.need ?? "ER";
const { calls: planned, source } = await planCalls(need, origin);
console.log(`Searching near ${origin.label} (${origin.lat.toFixed(4)}, ${origin.lng.toFixed(4)}): ${planned.length} ${source === "osm" ? "real places from OpenStreetMap" : "demo places"}\n`);

const shown = new Map<string, number>();
const colour = (s: string) =>
  s === "AVAILABLE" ? `\x1b[32m${s}\x1b[0m` : s === "MAYBE" ? `\x1b[33m${s}\x1b[0m` : s === "FULL" ? `\x1b[90m${s}\x1b[0m` : s === "NO_ANSWER" ? `\x1b[31m${s}\x1b[0m` : s;

const swarm = new Swarm(
  { need, needDetail: u.needDetail, origin, condition: u.condition, patientAge: u.patientAge, lang: u.lang, seed: seedArg },
  planned,
  rulesClassifier,
  { speed: 0.25, retryWaitMs: 8000 },
  {
    onUpdate(c: CallState) {
      const name = c.place.name.slice(0, 28).padEnd(28);
      const from = shown.get(c.placeId) ?? 0;
      for (const l of c.transcript.slice(from)) console.log(`  ${name} ${l.speaker.padEnd(8)} ${l.text}`);
      shown.set(c.placeId, c.transcript.length);
      if (["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER"].includes(c.status)) console.log(`  ${name} => ${colour(c.status)}${c.note ? ` (${c.note})` : ""}`);
    },
    onFirstBed(id: string) {
      console.log(`\n  >>> Found one already (${planned.find((p) => p.place.id === id)?.place.name}), still checking others.\n`);
    },
    onDone() {},
  },
);

const summary = await swarm.run();
console.log(`\n${summary.replied} of ${summary.total} replied. Top options:`);
summary.options.forEach((o, i) => {
  console.log(`  ${i + 1}. ${o.place.name} (${o.place.area}), ${o.distanceKm} km / ~${o.etaMin} min by road, ${colour(o.status)}${o.contact ? `, ask for ${o.contact}` : ""}${o.place.phone ? `, phone ${o.place.phone}` : ""}`);
});
if (!summary.options.length) console.log("  Nothing nearby. Search a bigger area?");
