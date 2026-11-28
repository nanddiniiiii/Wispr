import { AREAS, type Area } from "@swarm/shared";

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

/** Similarity 0..1 */
export function similarity(a: string, b: string): number {
  const d = levenshtein(a, b);
  return 1 - d / Math.max(a.length, b.length, 1);
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export interface AreaMatch {
  area: Area;
  score: number;
}

/**
 * Find areas mentioned in free text. Slides windows of 1-3 words over the text and compares
 * them with each area name and alias, so "near vaitfield please" still finds Whitefield.
 */
export function matchAreas(text: string): AreaMatch[] {
  const words = norm(text).split(" ").filter(Boolean);
  const best = new Map<string, number>();
  for (let size = 1; size <= 3; size++) {
    for (let i = 0; i + size <= words.length; i++) {
      const chunk = words.slice(i, i + size).join(" ");
      const glued = chunk.replace(/ /g, "");
      if (glued.length < 3) continue;
      for (const area of AREAS) {
        const candidates = [area.name.toLowerCase(), ...area.aliases];
        for (const c of candidates) {
          const s = Math.max(similarity(chunk, c), similarity(glued, c.replace(/ /g, "")));
          // short tokens must match almost exactly
          const needed = c.replace(/ /g, "").length <= 4 ? 0.99 : 0.72;
          if (s >= needed && s > (best.get(area.id) ?? 0)) best.set(area.id, s);
        }
      }
    }
  }
  return [...best.entries()]
    .map(([id, score]) => ({ area: AREAS.find((a) => a.id === id)!, score }))
    .sort((a, b) => b.score - a.score);
}

/** Top-N area guesses for a noisy utterance (lower threshold), for "did you mean" buttons. */
export function guessAreas(text: string, n = 3): Area[] {
  const words = norm(text).split(" ").filter(Boolean);
  const scores = AREAS.map((area) => {
    let s = 0;
    for (const w of words) {
      for (const c of [area.name.toLowerCase(), ...area.aliases]) {
        s = Math.max(s, similarity(w, c.replace(/ /g, "")), similarity(w, c.split(" ")[0]));
      }
    }
    return { area, s };
  });
  return scores.sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.area);
}
