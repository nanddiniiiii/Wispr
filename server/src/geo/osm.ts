/**
 * Road route shape for the "Directions" map, from the free OSRM demo server (no API key).
 * Only the drawing uses it: distances and arrival times come from map coordinates, as the brief asks.
 * If OSRM is unreachable the map draws a straight line.
 */

const UA = "SwarmCaller/2.0 (hackathon prototype)";
const OSRM = "https://router.project-osrm.org";

/** Greater Bangalore: left, top, right, bottom. */
export const BLR_VIEWBOX = [77.35, 13.25, 77.88, 12.72] as const;

const cache = new Map<string, [number, number][] | null>();

export async function roadRoute(from: { lat: number; lng: number }, to: { lat: number; lng: number }): Promise<[number, number][] | null> {
  const coords = `${from.lng.toFixed(5)},${from.lat.toFixed(5)};${to.lng.toFixed(5)},${to.lat.toFixed(5)}`;
  if (cache.has(coords)) return cache.get(coords)!;
  try {
    const res = await fetch(`${OSRM}/route/v1/driving/${coords}?overview=full&geometries=geojson`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(String(res.status));
    const d = (await res.json()) as { code: string; routes: { geometry: { coordinates: [number, number][] } }[] };
    const pts = d.code === "Ok" && d.routes[0] ? d.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number]) : null;
    if (cache.size > 500) cache.clear();
    cache.set(coords, pts);
    return pts;
  } catch {
    return null;
  }
}
