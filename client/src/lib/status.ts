import type { CallStatus } from "@swarm/shared";

export const STATUS_UI: Record<CallStatus, { label: string; cls: string; dot: string; color: string }> = {
  QUEUED: { label: "Queued", cls: "bg-full-soft text-full", dot: "bg-full", color: "#94a3b8" },
  DIALING: { label: "Dialling", cls: "bg-call-soft text-call", dot: "bg-call", color: "#2563eb" },
  RINGING: { label: "Ringing", cls: "bg-call-soft text-call", dot: "bg-call", color: "#2563eb" },
  TALKING: { label: "Talking", cls: "bg-call-soft text-call", dot: "bg-call", color: "#2563eb" },
  ON_HOLD: { label: "On hold", cls: "bg-call-soft text-call", dot: "bg-call", color: "#2563eb" },
  RETRY_WAIT: { label: "Busy, retrying", cls: "bg-bad-soft text-bad", dot: "bg-bad", color: "#c0262d" },
  AVAILABLE: { label: "Available", cls: "bg-ok-soft text-ok", dot: "bg-ok", color: "#15803d" },
  MAYBE: { label: "Maybe", cls: "bg-maybe-soft text-maybe", dot: "bg-maybe", color: "#b45309" },
  FULL: { label: "Full", cls: "bg-full-soft text-full", dot: "bg-full", color: "#64748b" },
  NO_ANSWER: { label: "No answer", cls: "bg-bad-soft text-bad", dot: "bg-bad", color: "#c0262d" },
  CANCELLED: { label: "Cancelled", cls: "bg-full-soft text-full", dot: "bg-full", color: "#94a3b8" },
};

export const isLive = (s: CallStatus) => ["DIALING", "RINGING", "TALKING", "ON_HOLD", "RETRY_WAIT"].includes(s);
export const isFinal = (s: CallStatus) => ["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER", "CANCELLED"].includes(s);

export function directionsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}
