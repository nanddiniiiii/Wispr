import type { CallStatus } from "@swarm/shared";

/** Map pin / call-line colour per status (the brief's: green, amber, grey, red; navy while calling). */
export const STATUS_COLOR: Record<CallStatus, string> = {
  QUEUED: "#8a92a3",
  DIALING: "#1b1a16",
  RINGING: "#1b1a16",
  TALKING: "#1b1a16",
  ON_HOLD: "#1b1a16",
  RETRY_WAIT: "#1b1a16",
  AVAILABLE: "#15803d",
  MAYBE: "#c98a00",
  FULL: "#8a92a3",
  NO_ANSWER: "#c81e26",
  CANCELLED: "#b9bfcf",
};

export const isLive = (s: CallStatus) => ["DIALING", "RINGING", "TALKING", "ON_HOLD", "RETRY_WAIT"].includes(s);
export const isFinal = (s: CallStatus) => ["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER", "CANCELLED"].includes(s);
/** CSS class suffix for a status cell. */
export const cellKind = (s: CallStatus) => (isLive(s) ? "LIVE" : s === "QUEUED" ? "LIVE" : s);

export function directionsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}
