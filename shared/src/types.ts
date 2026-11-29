// Types shared by the server and the browser client.

/** The three bed types in the brief. */
export type NeedKind = "ICU" | "ICU_VENTILATOR" | "NICU";
export const NEEDS: NeedKind[] = ["ICU", "ICU_VENTILATOR", "NICU"];

export type Lang = "en" | "hi" | "kn";

export interface Area {
  id: string;
  name: string;
  lat: number;
  lng: number;
  /** Spoken variants and common mishearings, lowercase. */
  aliases: string[];
}

/** One of the eight fictional hospitals. Nothing here is a real hospital or phone number. */
export interface Place {
  id: string;
  /** Full name, e.g. "Sunrise Hospital". */
  name: string;
  /** Spoken short name, e.g. "Sunrise". */
  short: string;
  areaId: string;
  /** Locality, e.g. "Whitefield". */
  area: string;
  lat: number;
  lng: number;
  /** Names the front desk may give as a contact. */
  contacts: string[];
}

/** Where the search is centred. */
export interface Origin {
  lat: number;
  lng: number;
  label: string;
  areaId?: string;
}

/** Status shown on a hospital row. */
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
  origin: Origin;
  condition?: string;
  patientAge?: number;
  lang: Lang;
  /** "Search a bigger area": call all eight hospitals. */
  wide?: boolean;
  /** Fixed seed for repeatable runs (Test Mode). */
  seed?: number;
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
  /** The hospital's line that decided the status. */
  proof?: string;
  distanceKm: number;
  etaMin: number;
  startedAt?: number;
  endedAt?: number;
  /** Was this place answered by a human at a desk page? */
  human?: boolean;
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
  /** true when the 3-minute limit ended the search. */
  timedOut: boolean;
}

/** Who wrote and who read the calls in this search. */
export interface SwarmEngine {
  /** "gemini": an LLM played every receptionist. "generator": the offline phrase generator (no key, or the LLM failed). */
  receptionist: "gemini" | "generator";
  /** How replies were understood. */
  classifier: "gemini+rules" | "rules";
  model?: string;
}

/** What the server can do, for the client to pick its voice path. */
export interface ServerConfig {
  sarvam: boolean;
  gemini: boolean;
  model?: string;
}

// ---- Socket events ----

export interface ServerToClient {
  "swarm:started": (p: { swarmId: string; request: SwarmRequest; calls: CallState[]; engine: SwarmEngine }) => void;
  "swarm:failed": (p: { reason: "no-places" | "busy" }) => void;
  "call:update": (p: { swarmId: string; call: CallState }) => void;
  "swarm:firstBed": (p: { swarmId: string; placeId: string }) => void;
  "swarm:done": (p: SwarmSummary) => void;
  "hold:result": (p: { swarmId: string; placeId: string; kept: boolean | null; note?: string; transcript: TranscriptLine[] }) => void;
  // Desk (a human playing a front desk)
  "desk:ring": (p: { swarmId: string; placeId: string; placeName: string; needText: string }) => void;
  "desk:say": (p: { swarmId: string; placeId: string; text: string }) => void;
  "desk:hangup": (p: { swarmId: string; placeId: string }) => void;
  "desks:online": (p: { count: number }) => void;
}

export interface ClientToServer {
  "swarm:start": (req: SwarmRequest) => void;
  "swarm:stop": (p: { swarmId: string }) => void;
  "hold:request": (p: { swarmId: string; placeId: string }) => void;
  "desk:join": () => void;
  "desk:leave": () => void;
  "desk:reply": (p: { swarmId: string; placeId: string; text: string; confidence?: number }) => void;
}
