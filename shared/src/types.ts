// Types shared by the server and the browser client.

export type BedType = "ICU" | "ICU_VENTILATOR" | "NICU";

export const BED_LABEL: Record<BedType, string> = {
  ICU: "an ICU bed",
  ICU_VENTILATOR: "an ICU bed with a ventilator",
  NICU: "a NICU bed",
};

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

export interface Hospital {
  id: string;
  name: string;
  areaId: string;
  lat: number;
  lng: number;
  persona: Persona;
  beds: BedType[];
  /** 0..1: how often this hospital tends to be full. Shapes, but never fixes, outcomes. */
  busyness: number;
  /** Names the front desk may give as a contact. */
  contacts: string[];
}

/** Final status shown on a hospital card. */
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
  bedType: BedType;
  areaId: string;
  condition?: string;
  patientAge?: number;
  lang: Lang;
  /** Search all hospitals instead of the nearest ones. */
  wide?: boolean;
  /** Fixed seed for repeatable runs (Test Mode). */
  seed?: number;
}

export interface CallState {
  hospitalId: string;
  status: CallStatus;
  transcript: TranscriptLine[];
  contact?: string;
  note?: string;
  /** e.g. "in about 2 hours" */
  timeHint?: string;
  distanceKm: number;
  etaMin: number;
  /** Was this hospital answered by a human at a desk page? */
  human?: boolean;
}

export interface RankedOption {
  hospitalId: string;
  status: CallStatus;
  distanceKm: number;
  etaMin: number;
  contact?: string;
  note?: string;
  timeHint?: string;
}

export interface SwarmSummary {
  swarmId: string;
  options: RankedOption[];
  replied: number;
  total: number;
}

// ---- Socket events ----

export interface ServerToClient {
  "swarm:started": (p: { swarmId: string; request: SwarmRequest; calls: CallState[] }) => void;
  "call:update": (p: { swarmId: string; call: CallState }) => void;
  "swarm:firstBed": (p: { swarmId: string; hospitalId: string }) => void;
  "swarm:done": (p: SwarmSummary) => void;
  "hold:result": (p: { swarmId: string; hospitalId: string; kept: boolean | null; transcript: TranscriptLine[] }) => void;
  // Desk (human receptionist) events
  "desk:ring": (p: { swarmId: string; hospitalId: string; question: string }) => void;
  "desk:say": (p: { swarmId: string; hospitalId: string; text: string }) => void;
  "desk:hangup": (p: { swarmId: string; hospitalId: string }) => void;
  "desks:online": (p: { hospitalIds: string[] }) => void;
}

export interface ClientToServer {
  "swarm:start": (req: SwarmRequest) => void;
  "swarm:stop": (p: { swarmId: string }) => void;
  "hold:request": (p: { swarmId: string; hospitalId: string }) => void;
  "desk:join": (p: { hospitalId: string }) => void;
  "desk:leave": (p: { hospitalId: string }) => void;
  "desk:reply": (p: { swarmId: string; hospitalId: string; text: string; confidence?: number }) => void;
}
