/**
 * Which places to call for a need, near a point: real ones from OpenStreetMap, with real road
 * distances, falling back to the built-in demo places if the free map services are unreachable.
 */
import { DEMO_PLACES, etaMinutes, haversineKm, roadKm, type NeedKind, type Origin, type Persona, type Place, type PlaceKind } from "@swarm/shared";
import { roadTable, searchNearby, type FoundPlace } from "./osm";

export const CALL_COUNT = 12;

export interface PlannedCall {
  place: Place;
  distanceKm: number;
  etaMin: number;
  byRoad: boolean;
}

const QUERIES: Record<NeedKind, ("hospital" | "pharmacy" | "blood bank")[]> = {
  ICU: ["hospital"],
  ICU_VENTILATOR: ["hospital"],
  NICU: ["hospital"],
  ER: ["hospital"],
  OXYGEN: ["pharmacy", "hospital"],
  MEDICINE: ["pharmacy", "hospital"],
  BLOOD: ["blood bank", "hospital"],
};

/** Places that are not useful for a bed / blood / medicine request, by name. */
const NOT_ACUTE = /dental|dentist|denta|orthodont|diagnostic|scan|imaging|x-?ray|radiolog|telerad|rx ?dx|laborator|\blab\b|pathology|eye|optic|vision|netra|nethra|skin|derma|cosmetic|aesthetic|hair|ayurved|ayush|vaidya|vaidyashala|kottakkal|arya vaidya|homoeo|homeo|unani|siddha|panchakarma|physio|rehab|fertility|ivf|piles|fistula|varicose|dialysis cent|veterinar|\bvet\b|animal|\bpet\b|nursing college|medical college(?! hospital)|institute of dental|ent clinic|psychiatr|de-?addiction|wellness|spa\b|yoga|naturopath|slimming|sexolog|hearing|speech therapy|leprosy|sanatorium|hospice|palliative/i;
const NEONATAL = /child|children|kids|paediatric|pediatric|women|mother|maternity|matru|neonat|baby|motherhood|cloudnine|rainbow|multi|general|government|medical college hospital/i;

/**
 * Keep only providers that plausibly offer the service:
 * beds need a real hospital (not a clinic, lab, dental or eye centre); NICU prefers children's /
 * maternity / general hospitals; medicines and oxygen come from pharmacies and hospitals; blood from
 * blood banks and hospitals.
 */
function suits(f: FoundPlace, need: NeedKind): boolean {
  if (/veterinar|\bvet\b|animal|\bpet\b/i.test(f.name)) return false;
  if (f.category === "pharmacy") return need === "MEDICINE" || need === "OXYGEN";
  if (f.category === "blood_bank") return need === "BLOOD";
  // hospitals
  if (f.osmType !== "hospital") return false; // clinics / doctors' offices don't have ICU beds or blood stock
  if (NOT_ACUTE.test(f.name)) return false;
  if (need === "NICU") return NEONATAL.test(f.name) || !/clinic|centre|center|nursing home|cardio|cardiac|heart|cancer|onco|ortho|neuro|spine|kidney|nephro|uro|psych/i.test(f.name);
  // Adult ICU / emergency: not maternity or children's hospitals.
  if (need === "ICU" || need === "ICU_VENTILATOR" || need === "ER") return !/maternity|matru|children|child|kids|cradle|paediatric|pediatric|women|mother|motherhood|baby|neonat|fertility|cloud ?nine|rainbow|\bclinic\b/i.test(f.name);
  return true;
}

/** Government, ESI and public hospitals (free care / Ayushman Bharat), and Jan Aushadhi generic stores. */
const GOVT_PLACE = /government|govt|\bgovt\.?|general hospital|district hospital|taluk hospital|\besi\b|esic|employees.? state insurance|victoria hospital|bowring|lady curzon|k\.? ?c\.? general|vani vilas|minto|nimhans|kidwai|jayadeva|rajiv gandhi|indira gandhi institute|sanjay gandhi|primary health|\bphc\b|\bchc\b|community health|urban health|maternity home|railway hospital|military|command hospital|air force|corporation|bbmp|jan ?aushadhi|pmbjp|ayushman|public health|referral hospital|medical college hospital|bangalore medical college|mysore road|chest diseases|epidemic diseases/i;
export const isGovtPlace = (name: string) => GOVT_PLACE.test(name);

/** "Sri Sathya Sai General Hospital & Research Centre" -> "Sri Sathya Sai General Hospital". */
function shortName(name: string): string {
  const s = name.replace(/\s*[(&,].*$/, "").replace(/\s+(and|&)\s+research.*$/i, "").trim();
  return s.length > 3 ? s : name;
}

/** Stable pseudo-random number 0..1 from a string (so a place keeps its personality). */
function hash01(s: string, salt = 0): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

const HOSPITAL_CONTACTS = ["Dr. Rao", "Dr. Shah", "Sister Mary", "Dr. Nair", "Sister Anita", "Dr. Gowda", "Dr. Iyer", "Dr. Reddy", "Ravi at the front desk", "Pooja at reception"];
const PHARMACY_CONTACTS = ["Suresh at the counter", "Manjunath at the counter", "the pharmacist", "Imran at the counter"];
const BLOOD_CONTACTS = ["Dr. Kumar", "the lab technician", "Sister Grace"];
const PERSONAS: Persona[] = ["patient", "brisk", "chatty", "hindi", "kannada"];

function toPlace(f: FoundPlace): Place {
  const r = (salt: number) => hash01(f.osmId, salt);
  const kind: PlaceKind = f.category;
  const offers: NeedKind[] =
    kind === "hospital"
      ? ["ICU", "ER", "OXYGEN", "MEDICINE", ...(r(1) < 0.7 ? (["ICU_VENTILATOR"] as NeedKind[]) : []), ...(r(2) < 0.45 ? (["NICU"] as NeedKind[]) : []), ...(r(3) < 0.4 ? (["BLOOD"] as NeedKind[]) : [])]
      : kind === "pharmacy"
        ? ["MEDICINE", ...(r(4) < 0.45 ? (["OXYGEN"] as NeedKind[]) : [])]
        : ["BLOOD"];
  const pool = kind === "hospital" ? HOSPITAL_CONTACTS : kind === "pharmacy" ? PHARMACY_CONTACTS : BLOOD_CONTACTS;
  return {
    id: `osm-${f.osmId.replace("/", "-")}`,
    name: f.name,
    kind,
    lat: f.lat,
    lng: f.lng,
    area: f.area,
    phone: f.phone,
    persona: PERSONAS[Math.floor(r(5) * PERSONAS.length)],
    offers,
    busyness: 0.35 + r(6) * 0.4,
    contacts: [pool[Math.floor(r(7) * pool.length)], pool[Math.floor(r(8) * pool.length)]],
    real: true,
    freeCare: isGovtPlace(f.name),
    short: shortName(f.name),
  };
}

/** Straight-line based estimate, used when road routing is unavailable. */
function estimate(origin: Origin, p: Place): PlannedCall {
  const km = roadKm(origin.lat, origin.lng, p.lat, p.lng);
  return { place: p, distanceKm: km, etaMin: etaMinutes(km), byRoad: false };
}

function demoPlaces(need: NeedKind, origin: Origin, wide: boolean): PlannedCall[] {
  const withNeed = DEMO_PLACES.filter((p) => p.offers.includes(need) || (need !== "BLOOD" && p.kind === "hospital"));
  return withNeed
    .map((p) => estimate(origin, p))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, wide ? 20 : CALL_COUNT);
}

/** The built-in demo places are in Bangalore; never offer them to someone far away. */
const BLR_CENTRE = { lat: 12.9716, lng: 77.5946 };
const nearBangalore = (o: Origin) => haversineKm(o.lat, o.lng, BLR_CENTRE.lat, BLR_CENTRE.lng) < 40;

async function findSuitable(need: NeedKind, origin: Origin, radius: number, govtOnly = false): Promise<FoundPlace[]> {
  const found: FoundPlace[] = [];
  for (const q of QUERIES[need]) found.push(...(await searchNearby(q, origin, radius)));
  if (govtOnly) {
    // Government hospitals only; blood banks are kept (most are government or charitable); pharmacies only if Jan Aushadhi.
    const g = found.filter((f) => f.category === "blood_bank" || isGovtPlace(f.name));
    found.length = 0;
    found.push(...g);
  }
  // De-duplicate (same name close together).
  const seen = new Set<string>();
  return found.filter((f) => suits(f, need)).filter((f) => {
    const key = f.name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 18);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Real places near the origin, nearest by road first. Never throws.
 * Too few nearby? Search a wider circle. Map service down? Built-in demo places, but only inside
 * Bangalore; elsewhere an empty list, so the app says it found nothing instead of inventing far places.
 */
export async function planCalls(need: NeedKind, origin: Origin, wide = false, offline = false, govtOnly = false): Promise<{ calls: PlannedCall[]; source: "osm" | "demo" }> {
  if (offline) return { calls: demoPlaces(need, origin, wide), source: "demo" };
  try {
    let unique: FoundPlace[] = [];
    for (const radius of wide ? [9, 15] : [4.5, 9, 15]) {
      unique = await findSuitable(need, origin, radius, govtOnly);
      if (unique.length >= (govtOnly ? 4 : 6)) break;
    }
    const limit = wide ? 20 : CALL_COUNT;
    const nearest = unique
      .map(toPlace)
      .sort((a, b) => haversineKm(origin.lat, origin.lng, a.lat, a.lng) - haversineKm(origin.lat, origin.lng, b.lat, b.lng))
      .slice(0, limit + 4);
    if (!nearest.length) return { calls: [], source: "osm" };

    let planned: PlannedCall[];
    try {
      const legs = await roadTable(origin, nearest);
      planned = nearest.map((p, i) => {
        const leg = legs[i];
        return leg ? { place: p, distanceKm: leg.km, etaMin: leg.min, byRoad: true } : estimate(origin, p);
      });
    } catch {
      planned = nearest.map((p) => estimate(origin, p));
    }
    return { calls: planned.sort((a, b) => a.etaMin - b.etaMin).slice(0, limit), source: "osm" };
  } catch (e) {
    console.warn("OpenStreetMap lookup failed:", (e as Error).message);
    return nearBangalore(origin) ? { calls: demoPlaces(need, origin, wide), source: "demo" } : { calls: [], source: "osm" };
  }
}
