// Types shared by the server and the browser client.

/** What the family needs. Beds come from hospitals; stock items also from pharmacies and blood banks. */
export type NeedKind = "ICU" | "ICU_VENTILATOR" | "NICU" | "ER" | "OXYGEN" | "BLOOD" | "MEDICINE";

export const NEED_KINDS: NeedKind[] = ["ICU", "ICU_VENTILATOR", "NICU", "ER", "OXYGEN", "BLOOD", "MEDICINE"];
export const BED_NEEDS: NeedKind[] = ["ICU", "ICU_VENTILATOR", "NICU", "ER"];
export const isBedNeed = (n: NeedKind) => BED_NEEDS.includes(n);

export type Lang = "en" | "hi" | "kn";

export type Persona = "patient" | "brisk" | "chatty" | "hindi" | "kannada";

export interface Area {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** Spoken variants and common mishearings, lowercase. */
  aliases: string[];
}

export type PlaceKind = "hospital" | "pharmacy" | "blood_bank";

/** A hospital, pharmacy or blood bank that gets called. Real ones come from OpenStreetMap. */
export interface Place {
  id: string;
  name: string;
  kind: PlaceKind;
  lat: number;
  lng: number;
  /** Locality, e.g. "Malleshwaram". */
  area: string;
  /** Real phone number from OpenStreetMap, when known. */
  phone?: string;
  persona: Persona;
  offers: NeedKind[];
  /** 0..1: how often it tends to be full / out of stock. Shapes, but never fixes, outcomes. */
  busyness: number;
  /** Names the front desk may give as a contact. */
  contacts: string[];
  /** true = a real place from OpenStreetMap; false = built-in demo place. */
  real: boolean;
  /** Government / ESI / public place: free care, Ayushman Bharat accepted. */
  freeCare?: boolean;
  /** Short display name. */
  short?: string;
}

/** Where the search is centred. */
export interface Origin {
  lat: number;
  lng: number;
  label: string;
}

/** Final status shown on a place card. */
export type CallStatus =
  | "QUEUED"
  | "DIALING"
  | "RINGING"
  | "TALKING"
  | "ON_HOLD"
  | "RETRY_WAIT"
  | "AVAILABLE"
  | "MAYBE"
  | "FULL"
  | "NO_ANSWER"
  | "CANCELLED";

export const FINAL_STATUSES: CallStatus[] = ["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER", "CANCELLED"];

export type Speaker = "agent" | "hospital" | "system";

export interface TranscriptLine {
  speaker: Speaker;
  text: string;
  /** Speech-to-text confidence for hospital lines (0..1). */
  confidence?: number;
  at: number;
}

export interface SwarmRequest {
  need: NeedKind;
  /** Blood group ("O negative") or medicine name ("adrenaline"). */
  needDetail?: string;
  origin: Origin;
  condition?: string;
  patientAge?: number;
  lang: Lang;
  /** Search a bigger radius. */
  wide?: boolean;
  /** Fixed seed for repeatable runs (Test Mode). */
  seed?: number;
  /** Private code that links this caller to their own desk-mode phone(s). */
  deskCode?: string;
  /** Guided demo: shorter waits so the whole demo fits in about a minute. */
  demo?: boolean;
  /** Only government / ESI hospitals (free or Ayushman Bharat), and Jan Aushadhi stores for medicines. */
  govtOnly?: boolean;
}

export interface CallState {
  placeId: string;
  place: Place;
  status: CallStatus;
  transcript: TranscriptLine[];
  contact?: string;
  note?: string;
  /** e.g. "in about 2 hours" */
  timeHint?: string;
  distanceKm: number;
  etaMin: number;
  /** true when distance/time come from real road routing. */
  byRoad: boolean;
  /** Was this place answered by a human at a desk page? */
  human?: boolean;
  /** What another search (or the place's own desk) heard recently, from the shared availability memory. */
  recent?: { status: "AVAILABLE" | "MAYBE" | "FULL"; minutesAgo: number; source: "call" | "desk"; skipped: boolean };
  /** The front desk's own words that settled the status (shown as proof on the chart). */
  proof?: string;
  startedAt?: number;
  endedAt?: number;
}

export interface RankedOption {
  placeId: string;
  place: Place;
  status: CallStatus;
  distanceKm: number;
  etaMin: number;
  contact?: string;
  note?: string;
  timeHint?: string;
  proof?: string;
}

export interface SwarmSummary {
  swarmId: string;
  options: RankedOption[];
  replied: number;
  total: number;
  /** Who played the simulated desks: Gemini-written lines, or the offline phrase bank. */
  engine?: SwarmEngine;
}

/** The optional AI layers in use (all off without API keys). */
export interface SwarmEngine {
  /** "gemini": Gemini wrote every simulated desk's lines. "generator": the offline phrase bank. */
  receptionist: "gemini" | "generator";
  /** How replies were understood. */
  classifier: "gemini+rules" | "rules";
  model?: string;
}

/** What the server can do (GET /api/config). */
export interface ServerConfig {
  gemini: boolean;
  sarvam: boolean;
  model?: string;
}

/** One manoeuvre of a road route, for spoken turn-by-turn directions. */
export interface RouteStep {
  /** OSRM manoeuvre type: depart, turn, new name, continue, merge, fork, end of road, roundabout, rotary, arrive, ... */
  type: string;
  /** left, right, slight left, slight right, sharp left, sharp right, straight, uturn */
  modifier?: string;
  /** Road name after the manoeuvre (may be empty). */
  name: string;
  /** Metres to drive after this manoeuvre, until the next one. */
  distance: number;
  /** Where the manoeuvre happens: [lat, lng]. */
  at: [number, number];
  /** Roundabout exit number. */
  exit?: number;
}

export interface LocateResult {
  origin?: Origin;
  /** Close matches when nothing was found. */
  suggestions: { id: string; name: string }[];
}

// ---- Socket events ----

export interface ServerToClient {
  "swarm:started": (p: { swarmId: string; request: SwarmRequest; calls: CallState[]; source: "osm" | "demo"; engine?: SwarmEngine }) => void;
  "swarm:failed": (p: { reason: string }) => void;
  "call:update": (p: { swarmId: string; call: CallState }) => void;
  "swarm:firstBed": (p: { swarmId: string; placeId: string }) => void;
  "swarm:done": (p: SwarmSummary) => void;
  "hold:result": (p: { swarmId: string; placeId: string; kept: boolean | null; transcript: TranscriptLine[] }) => void;
  // Desk (a human playing a front desk)
  "desk:ring": (p: { swarmId: string; placeId: string; placeName: string; needText: string; need: NeedKind }) => void;
  "desk:say": (p: { swarmId: string; placeId: string; text: string }) => void;
  "desk:hangup": (p: { swarmId: string; placeId: string }) => void;
  /** Desks paired with this caller's code. */
  "desks:online": (p: { count: number }) => void;
  "desk:updated": (p: { placeId: string; status: "AVAILABLE" | "MAYBE" | "FULL" | null }) => void;
  "recheck:result": (p: { swarmId: string; placeId: string; call: CallState | null }) => void;
  /** Family live-share: everything a viewer needs to catch up on a search in progress (null = ended / unknown). */
  "watch:snapshot": (
    p: { swarmId: string; request: SwarmRequest; calls: CallState[]; source: "osm" | "demo"; engine?: SwarmEngine; summary?: SwarmSummary; startedAt: number } | null,
  ) => void;
}

export interface ClientToServer {
  "swarm:start": (req: SwarmRequest) => void;
  "swarm:stop": (p: { swarmId: string }) => void;
  "hold:request": (p: { swarmId: string; placeId: string }) => void;
  /** A caller announces its private desk code, to hear how many desks are paired. */
  "caller:hello": (p: { deskCode: string }) => void;
  "recheck:request": (p: { swarmId: string; placeId: string }) => void;
  /** Family live-share: follow someone's search read-only. */
  "watch:join": (p: { swarmId: string }) => void;
  "desk:join": (p: { code: string }) => void;
  "desk:leave": () => void;
  "desk:reply": (p: { swarmId: string; placeId: string; text: string; confidence?: number }) => void;
  /** A desk posts an availability update by voice ("two ICU beds free") for the place it answered for. */
  "desk:update": (p: { placeId: string; need: NeedKind; text: string }) => void;
}
