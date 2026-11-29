/**
 * OpenStreetMap services (free, no API key):
 *  - Nominatim: turn a spoken place name into coordinates, and find hospitals / pharmacies / blood banks.
 *  - OSRM: real road distance, drive time and route shape.
 * Nominatim asks for at most 1 request per second and a clear User-Agent, so calls are queued and cached.
 */
import type { Origin, RouteStep } from "@swarm/shared";

const UA = "SwarmCaller/1.0 (voice hackathon prototype)";
const NOMINATIM = "https://nominatim.openstreetmap.org";
const OSRM = "https://router.project-osrm.org";

/** Greater Bangalore: left, top, right, bottom. */
export const BLR_VIEWBOX = [77.35, 13.25, 77.88, 12.72] as const;

const cache = new Map<string, { at: number; value: unknown }>();
const TTL = 6 * 60 * 60_000;

async function cached<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value as T;
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  return value;
}

// One Nominatim request at a time, at least 1.1 s apart.
let chain: Promise<unknown> = Promise.resolve();
let last = 0;
function queued<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(async () => {
    const wait = last + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    try {
      return await fn();
    } finally {
      last = Date.now();
    }
  });
  chain = run.catch(() => {});
  return run;
}

async function getJson<T>(url: string, timeoutMs = 9000): Promise<T> {
  const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en" }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
  return (await res.json()) as T;
}

interface NomResult {
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  type: string;
  category?: string;
  osm_type: string;
  osm_id: number;
  extratags?: Record<string, string>;
  address?: Record<string, string>;
}

const shortLabel = (r: NomResult) => r.name || r.display_name.split(",")[0];

/** Locality name from a Nominatim address. */
export function localityOf(r: NomResult): string {
  const a = r.address ?? {};
  return a.suburb || a.neighbourhood || a.quarter || a.city_district || a.residential || a.road || r.display_name.split(",")[1]?.trim() || "Bengaluru";
}

/** Find a place in Bangalore by name ("Malleshwaram", "Manyata Tech Park", "BTM 2nd stage"). */
export async function geocode(text: string): Promise<Origin | null> {
  const q = text.trim();
  if (q.length < 2) return null;
  return cached(`geo:${q.toLowerCase()}`, () =>
    queued(async () => {
      const [l, t, r, b] = BLR_VIEWBOX;
      const url = `${NOMINATIM}/search?format=jsonv2&limit=1&countrycodes=in&bounded=1&viewbox=${l},${t},${r},${b}&q=${encodeURIComponent(q)}`;
      const results = await getJson<NomResult[]>(url);
      const best = results[0];
      return best ? { lat: Number(best.lat), lng: Number(best.lon), label: shortLabel(best) } : null;
    }),
  );
}

/** Name of the locality at a point (for "near me"). */
export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  const key = `rev:${lat.toFixed(3)},${lng.toFixed(3)}`;
  return cached(key, () =>
    queued(async () => {
      const r = await getJson<NomResult>(`${NOMINATIM}/reverse?format=jsonv2&zoom=16&addressdetails=1&lat=${lat}&lon=${lng}`);
      return localityOf(r);
    }),
  ).catch(() => "your location");
}

export interface FoundPlace {
  osmId: string;
  name: string;
  lat: number;
  lng: number;
  area: string;
  phone?: string;
  category: "hospital" | "pharmacy" | "blood_bank";
  /** OpenStreetMap type, e.g. "hospital", "clinic", "pharmacy". */
  osmType: string;
}

/** Hospitals / pharmacies / blood banks within a box around a point. */
export async function searchNearby(query: "hospital" | "pharmacy" | "blood bank", at: { lat: number; lng: number }, radiusKm: number): Promise<FoundPlace[]> {
  const dLat = radiusKm / 111;
  const dLng = radiusKm / (111 * Math.cos((at.lat * Math.PI) / 180));
  const box = [at.lng - dLng, at.lat + dLat, at.lng + dLng, at.lat - dLat].map((x) => x.toFixed(4));
  const key = `near:${query}:${at.lat.toFixed(2)},${at.lng.toFixed(2)}:${radiusKm}`;
  return cached(key, () =>
    queued(async () => {
      const url = `${NOMINATIM}/search?format=jsonv2&limit=40&bounded=1&extratags=1&addressdetails=1&viewbox=${box.join(",")}&q=${encodeURIComponent(query)}`;
      const results = await getJson<NomResult[]>(url, 12000);
      const category = query === "blood bank" ? "blood_bank" : query;
      return results
        // Skip "Hospital Road" and similar: keep only actual healthcare places.
        .filter((r) => r.name && r.name.length > 2 && (r.category === "amenity" || r.category === "healthcare" || r.category === "shop") && /hospital|clinic|pharmacy|chemist|blood|doctors|medical/.test(r.type))
        .map((r) => ({
          osmId: `${r.osm_type}/${r.osm_id}`,
          name: r.name!,
          lat: Number(r.lat),
          lng: Number(r.lon),
          area: localityOf(r),
          phone: cleanPhone(r.extratags?.phone ?? r.extratags?.["contact:phone"]),
          category,
          osmType: r.type,
        }));
    }),
  );
}

/** Normalise to international format: "+91 80 2297 7213" (landline) or "+91 98450 12345" (mobile). */
export function cleanPhone(p?: string): string | undefined {
  if (!p) return undefined;
  let d = p.split(/[;,/]/)[0].replace(/\D/g, "");
  if (d.startsWith("0091")) d = d.slice(4);
  else if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 8) d = `80${d}`; // Bengaluru landline written without its area code
  if (d.length !== 10) return undefined;
  // Bengaluru landlines are 80 + 8 digits (the dialled number is the same either way; this only affects display).
  if (d.startsWith("80")) return `+91 80 ${d.slice(2, 6)} ${d.slice(6)}`;
  if (/^[6-9]/.test(d)) return `+91 ${d.slice(0, 5)} ${d.slice(5)}`;
  return `+91 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
}

export interface RoadLeg {
  km: number;
  min: number;
}

/** Road distance and drive time from one point to many (one OSRM request). */
export async function roadTable(from: { lat: number; lng: number }, to: { lat: number; lng: number }[]): Promise<(RoadLeg | null)[]> {
  if (!to.length) return [];
  const coords = [from, ...to].map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  const key = `table:${coords}`;
  return cached(key, async () => {
    const d = await getJson<{ code: string; distances: (number | null)[][]; durations: (number | null)[][] }>(
      `${OSRM}/table/v1/driving/${coords}?sources=0&annotations=duration,distance`,
      10000,
    );
    if (d.code !== "Ok") throw new Error(`OSRM ${d.code}`);
    return to.map((_, i) => {
      const m = d.distances[0][i + 1];
      const s = d.durations[0][i + 1];
      // OSRM assumes empty roads; Bangalore traffic is slower, so scale drive time up.
      return m == null || s == null ? null : { km: Math.round(m / 100) / 10, min: Math.max(3, Math.round((s / 60) * 1.6)) };
    });
  });
}

/** Road route shape for the map: [lat, lng] points. */
export async function roadRoute(from: { lat: number; lng: number }, to: { lat: number; lng: number }): Promise<{ points: [number, number][]; steps: RouteStep[] } | null> {
  const coords = `${from.lng.toFixed(5)},${from.lat.toFixed(5)};${to.lng.toFixed(5)},${to.lat.toFixed(5)}`;
  type OsrmStep = { distance: number; name: string; maneuver: { type: string; modifier?: string; location: [number, number]; exit?: number } };
  return cached(`route:${coords}`, async () => {
    const d = await getJson<{ code: string; routes: { geometry: { coordinates: [number, number][] }; legs: { steps: OsrmStep[] }[] }[] }>(
      `${OSRM}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`,
      10000,
    );
    if (d.code !== "Ok" || !d.routes[0]) return null;
    const r = d.routes[0];
    const steps: RouteStep[] = (r.legs[0]?.steps ?? [])
      // tiny "keep going on the renamed road" steps aren't worth announcing
      .filter((s, i, all) => !(s.maneuver.type === "new name" && s.distance < 60 && i < all.length - 1))
      .map((s) => ({
        type: s.maneuver.type,
        modifier: s.maneuver.modifier,
        name: s.name ?? "",
        distance: Math.round(s.distance),
        at: [s.maneuver.location[1], s.maneuver.location[0]],
        exit: s.maneuver.exit,
      }));
    return { points: r.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]), steps };
  }).catch(() => null);
}
