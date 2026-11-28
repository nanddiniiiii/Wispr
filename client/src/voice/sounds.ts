// Small UI sounds made with Web Audio (no audio files): dialling, an answer tick, and a chime when a bed is found.

let ctx: AudioContext | null = null;
let enabled = true;

export const setSoundsEnabled = (on: boolean) => {
  enabled = on;
};

function ac() {
  if (!enabled) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freqs: number[], start: number, dur: number, vol = 0.05, type: OscillatorType = "sine") {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + start;
  const g = a.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
  g.gain.setValueAtTime(vol, t0 + dur - 0.05);
  g.gain.linearRampToValueAtTime(0, t0 + dur);
  g.connect(a.destination);
  for (const f of freqs) {
    const o = a.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.connect(g);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
}

/** A quick burst of dial beeps: many calls going out at once. */
export function playDialBurst() {
  [0, 0.09, 0.18, 0.3, 0.39, 0.5].forEach((t, i) => tone([700 + (i % 3) * 120], t, 0.07, 0.035, "square"));
}

/** Soft tick when a hospital answers with a final status. */
export function playTick(good = false) {
  tone([good ? 880 : 520], 0, 0.06, 0.03, "triangle");
}

/** Two-note chime: a bed was found. */
export function playChime() {
  tone([660, 990], 0, 0.18, 0.05);
  tone([880, 1320], 0.16, 0.32, 0.05);
}
