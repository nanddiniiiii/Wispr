/** Small seedable random number generator (mulberry32). Same seed -> same sequence. */
export type Rng = () => number;

export function makeRng(seed?: number): Rng {
  let a = (seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Derive an independent child RNG (so each call has its own stream). */
export function childRng(rng: Rng): Rng {
  return makeRng(Math.floor(rng() * 2 ** 31));
}

export const pick = <T>(rng: Rng, arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
export const chance = (rng: Rng, p: number) => rng() < p;
export const between = (rng: Rng, lo: number, hi: number) => lo + rng() * (hi - lo);
export const intBetween = (rng: Rng, lo: number, hi: number) => Math.floor(between(rng, lo, hi + 1));
