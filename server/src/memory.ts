/**
 * Availability memory: what each place said recently, shared across searches.
 * The more people search, the fewer calls are needed. A live registry that India doesn't have yet.
 * In this prototype the answers come from simulated calls (or a person in desk mode), and every
 * remembered answer is labelled with how old it is and where it came from.
 */
import type { CallStatus, NeedKind } from "@swarm/shared";

export interface Memo {
  status: Extract<CallStatus, "AVAILABLE" | "MAYBE" | "FULL">;
  note?: string;
  contact?: string;
  at: number;
  source: "call" | "desk";
}

const KEEP_MS = 30 * 60_000;
const store = new Map<string, Memo>();
const key = (placeId: string, need: NeedKind) => `${placeId}|${need}`;

export function remember(placeId: string, need: NeedKind, memo: Omit<Memo, "at">) {
  store.set(key(placeId, need), { ...memo, at: Date.now() });
  if (store.size > 5000) {
    // keep memory bounded: drop the oldest entries
    const oldest = [...store.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, 1000);
    for (const [k] of oldest) store.delete(k);
  }
}

export function recall(placeId: string, need: NeedKind): (Memo & { minutesAgo: number }) | undefined {
  const m = store.get(key(placeId, need));
  if (!m) return undefined;
  const age = Date.now() - m.at;
  if (age > KEEP_MS) {
    store.delete(key(placeId, need));
    return undefined;
  }
  return { ...m, minutesAgo: Math.max(0, Math.round(age / 60_000)) };
}

/** A place that said "full" this recently is not called again (it saves a call and the hospital's time). */
export const SKIP_IF_FULL_WITHIN_MIN = 10;
