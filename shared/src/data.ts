import type { Area, Hospital } from "./types";

// Approximate centre coordinates of Bangalore localities.
export const AREAS: Area[] = [
  { id: "whitefield", name: "Whitefield", lat: 12.9698, lng: 77.75, aliases: ["white field", "vaitfield", "waitfield", "whitfield", "white feild", "vhitefield"] },
  { id: "marathahalli", name: "Marathahalli", lat: 12.9569, lng: 77.7011, aliases: ["marathalli", "marthahalli", "maratahalli", "marath halli", "marathahali"] },
  { id: "bellandur", name: "Bellandur", lat: 12.926, lng: 77.6762, aliases: ["belandur", "bellandoor", "bel andur", "bellendur"] },
  { id: "krpuram", name: "KR Puram", lat: 13.0076, lng: 77.695, aliases: ["k r puram", "kr puram", "krishnarajapuram", "k.r. puram", "kay are puram", "kr pura"] },
  { id: "indiranagar", name: "Indiranagar", lat: 12.9784, lng: 77.6408, aliases: ["indira nagar", "indranagar", "indra nagar", "indiranagara"] },
  { id: "koramangala", name: "Koramangala", lat: 12.9352, lng: 77.6245, aliases: ["kormangala", "koramangla", "kora mangala", "koramangalam"] },
  { id: "hsr", name: "HSR Layout", lat: 12.9116, lng: 77.6474, aliases: ["hsr", "h s r", "hsr layout", "h s r layout", "hsr lay out"] },
  { id: "jayanagar", name: "Jayanagar", lat: 12.925, lng: 77.5938, aliases: ["jaya nagar", "jainagar", "jayanagara", "jay nagar"] },
  { id: "hebbal", name: "Hebbal", lat: 13.0358, lng: 77.597, aliases: ["hebal", "hebbaal", "he bal", "hebbala"] },
  { id: "ecity", name: "Electronic City", lat: 12.8452, lng: 77.6602, aliases: ["electronics city", "e city", "ecity", "electronic city", "e-city", "electronicity"] },
];

// Fictional hospitals, placed near their area centres.
export const HOSPITALS: Hospital[] = [
  { id: "sunrise", name: "Sunrise Hospital", areaId: "whitefield", lat: 12.9741, lng: 77.7468, persona: "patient", beds: ["ICU", "ICU_VENTILATOR", "NICU"], busyness: 0.45, contacts: ["Dr. Shah", "Sister Mary"] },
  { id: "whitecross", name: "White Cross Clinic", areaId: "whitefield", lat: 12.9652, lng: 77.7552, persona: "kannada", beds: ["ICU"], busyness: 0.6, contacts: ["Dr. Kiran", "Ravi at the front desk"] },
  { id: "lakeview", name: "Lakeview Multispeciality", areaId: "marathahalli", lat: 12.9592, lng: 77.6978, persona: "chatty", beds: ["ICU", "ICU_VENTILATOR"], busyness: 0.55, contacts: ["Dr. Rao", "Sister Anita"] },
  { id: "orchid", name: "Orchid Care", areaId: "marathahalli", lat: 12.9531, lng: 77.7062, persona: "hindi", beds: ["ICU", "ICU_VENTILATOR", "NICU"], busyness: 0.5, contacts: ["Dr. Verma", "Pooja at reception"] },
  { id: "lotus", name: "Lotus Hospital", areaId: "bellandur", lat: 12.9285, lng: 77.6721, persona: "brisk", beds: ["ICU", "ICU_VENTILATOR"], busyness: 0.65, contacts: ["Dr. Menon"] },
  { id: "bluebay", name: "Blue Bay Medical", areaId: "bellandur", lat: 12.9228, lng: 77.6805, persona: "patient", beds: ["ICU", "NICU"], busyness: 0.4, contacts: ["Dr. Fernandes", "Sister Lucy"] },
  { id: "unity", name: "Unity Hospital", areaId: "krpuram", lat: 13.0102, lng: 77.6913, persona: "kannada", beds: ["ICU", "ICU_VENTILATOR"], busyness: 0.6, contacts: ["Dr. Gowda", "Manju at the desk"] },
  { id: "silverline", name: "Silverline Hospital", areaId: "krpuram", lat: 13.0041, lng: 77.6996, persona: "brisk", beds: ["ICU"], busyness: 0.5, contacts: ["Dr. Iyer"] },
  { id: "greencross", name: "Green Cross Hospital", areaId: "indiranagar", lat: 12.9811, lng: 77.6382, persona: "chatty", beds: ["ICU", "ICU_VENTILATOR", "NICU"], busyness: 0.7, contacts: ["Dr. Kapoor", "Sister Rose"] },
  { id: "metroheart", name: "Metro Heart Centre", areaId: "indiranagar", lat: 12.9758, lng: 77.6441, persona: "hindi", beds: ["ICU", "ICU_VENTILATOR"], busyness: 0.55, contacts: ["Dr. Malhotra"] },
  { id: "carepoint", name: "CarePoint Hospital", areaId: "koramangala", lat: 12.9375, lng: 77.6209, persona: "patient", beds: ["ICU", "ICU_VENTILATOR", "NICU"], busyness: 0.5, contacts: ["Dr. Nair", "Sister Grace"] },
  { id: "starlife", name: "StarLife Clinic", areaId: "koramangala", lat: 12.9321, lng: 77.6279, persona: "brisk", beds: ["ICU"], busyness: 0.45, contacts: ["Dr. Joshi"] },
  { id: "harmony", name: "Harmony Hospital", areaId: "hsr", lat: 12.9139, lng: 77.6438, persona: "kannada", beds: ["ICU", "ICU_VENTILATOR"], busyness: 0.5, contacts: ["Dr. Hegde", "Shwetha at reception"] },
  { id: "maple", name: "Maple Health", areaId: "hsr", lat: 12.9089, lng: 77.6512, persona: "chatty", beds: ["ICU", "NICU"], busyness: 0.4, contacts: ["Dr. Thomas"] },
  { id: "parkside", name: "Parkside Hospital", areaId: "jayanagar", lat: 12.9277, lng: 77.5901, persona: "kannada", beds: ["ICU", "ICU_VENTILATOR", "NICU"], busyness: 0.6, contacts: ["Dr. Murthy", "Sister Kavya"] },
  { id: "riverstone", name: "Riverstone Medical", areaId: "jayanagar", lat: 12.9221, lng: 77.5975, persona: "patient", beds: ["ICU"], busyness: 0.5, contacts: ["Dr. Prasad"] },
  { id: "northside", name: "Northside Hospital", areaId: "hebbal", lat: 13.0384, lng: 77.5932, persona: "brisk", beds: ["ICU", "ICU_VENTILATOR"], busyness: 0.55, contacts: ["Dr. Reddy"] },
  { id: "hillcrest", name: "Hillcrest Care", areaId: "hebbal", lat: 13.0331, lng: 77.6011, persona: "hindi", beds: ["ICU", "NICU"], busyness: 0.45, contacts: ["Dr. Singh", "Neha at reception"] },
  { id: "techcity", name: "TechCity Hospital", areaId: "ecity", lat: 12.8478, lng: 77.6571, persona: "chatty", beds: ["ICU", "ICU_VENTILATOR", "NICU"], busyness: 0.5, contacts: ["Dr. Pillai", "Sister Jincy"] },
  { id: "meadows", name: "Meadows Hospital", areaId: "ecity", lat: 12.8425, lng: 77.6639, persona: "kannada", beds: ["ICU", "ICU_VENTILATOR"], busyness: 0.6, contacts: ["Dr. Shetty"] },
];

export const areaById = (id: string) => AREAS.find((a) => a.id === id);
export const hospitalById = (id: string) => HOSPITALS.find((h) => h.id === id);
