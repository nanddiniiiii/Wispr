import type { Area, Place } from "./types";

// The area list from the brief: eight Bangalore localities, approximate centre coordinates.
export const AREAS: Area[] = [
  { id: "whitefield", name: "Whitefield", lat: 12.9698, lng: 77.75, aliases: ["white field", "vaitfield", "waitfield", "whitfield", "white feild", "vhitefield", "vait field", "wait field", "whitefeild"] },
  { id: "marathahalli", name: "Marathahalli", lat: 12.9569, lng: 77.7011, aliases: ["marathalli", "marthahalli", "maratahalli", "marath halli", "marathahali", "maratha halli", "marathhalli"] },
  { id: "indiranagar", name: "Indiranagar", lat: 12.9784, lng: 77.6408, aliases: ["indira nagar", "indranagar", "indra nagar", "indiranagara", "indhiranagar"] },
  { id: "koramangala", name: "Koramangala", lat: 12.9352, lng: 77.6245, aliases: ["kormangala", "koramangla", "kora mangala", "koramangalam", "koramangalla", "kormangla"] },
  { id: "hsr", name: "HSR Layout", lat: 12.9116, lng: 77.6474, aliases: ["hsr", "h s r", "hsr layout", "h s r layout", "hsr lay out", "hsr leout", "hs r"] },
  { id: "jayanagar", name: "Jayanagar", lat: 12.925, lng: 77.5938, aliases: ["jaya nagar", "jainagar", "jayanagara", "jay nagar", "jaynagar"] },
  { id: "hebbal", name: "Hebbal", lat: 13.0358, lng: 77.597, aliases: ["hebal", "hebbaal", "he bal", "hebbala", "hebbel"] },
  { id: "ecity", name: "Electronic City", lat: 12.8452, lng: 77.6602, aliases: ["electronics city", "e city", "ecity", "electronic city", "e-city", "electronicity", "electronic sitty"] },
];

export const areaById = (id: string) => AREAS.find((a) => a.id === id);

// The eight fictional hospitals from the brief, one per area. Never real places or phone numbers.
const H = (id: string, name: string, short: string, areaId: string, lat: number, lng: number, contacts: string[]): Place => ({
  id,
  name,
  short,
  areaId,
  area: areaById(areaId)!.name,
  lat,
  lng,
  contacts,
});

export const HOSPITALS: Place[] = [
  H("sunrise", "Sunrise Hospital", "Sunrise", "whitefield", 12.9768, 77.7438, ["Dr. Shah", "Sister Mary"]),
  H("lakeview", "Lakeview Hospital", "Lakeview", "marathahalli", 12.9589, 77.6969, ["Dr. Rao", "Sister Anita"]),
  H("greencross", "Green Cross Hospital", "Green Cross", "indiranagar", 12.9811, 77.6382, ["Dr. Kapoor", "Sister Rose"]),
  H("unity", "Unity Hospital", "Unity", "koramangala", 12.9375, 77.6209, ["Dr. Nair", "Sister Grace"]),
  H("carepoint", "CarePoint Hospital", "CarePoint", "hsr", 12.9139, 77.6438, ["Dr. Hegde", "Sister Shwetha"]),
  H("metroheart", "Metro Heart Hospital", "Metro Heart", "jayanagar", 12.9277, 77.5901, ["Dr. Murthy", "Sister Kavya"]),
  H("northside", "Northside Hospital", "Northside", "hebbal", 13.0384, 77.5932, ["Dr. Reddy", "Sister Neha"]),
  H("techcity", "TechCity Hospital", "TechCity", "ecity", 12.8478, 77.6571, ["Dr. Pillai", "Sister Jincy"]),
];

export const hospitalById = (id: string) => HOSPITALS.find((h) => h.id === id);

/** "All hospitals within 10 km are called in parallel." */
export const SEARCH_RADIUS_KM = 10;
