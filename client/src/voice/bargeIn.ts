import { getMic, micLevel } from "./mic";

// Barge-in: while the app is talking, notice when the user starts speaking and stop talking.
// It reads the shared mic, which has echo cancellation on, and first measures how much of the app's
// own voice still leaks in (speakers, no earphones), so only a voice clearly louder than that counts.

let raf = 0;
let active = false;

export async function startBargeIn(onVoice: () => void) {
  stopBargeIn();
  try {
    await getMic();
  } catch {
    return;
  }
  active = true;
  const startedAt = performance.now();
  let baseline = 0;
  let samples = 0;
  let loudFrames = 0;
  const tick = () => {
    if (!active) return;
    const lvl = micLevel();
    const t = performance.now() - startedAt;
    if (t < 450) {
      // calibrate on the first moments of the app's own speech
      baseline = (baseline * samples + lvl) / (samples + 1);
      samples++;
    } else {
      const threshold = Math.max(0.06, baseline * 2.4);
      loudFrames = lvl > threshold ? loudFrames + 1 : Math.max(0, loudFrames - 1);
      // ~250 ms of sustained voice above the app's own echo
      if (loudFrames > 15) {
        stopBargeIn();
        onVoice();
        return;
      }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

export function stopBargeIn() {
  active = false;
  cancelAnimationFrame(raf);
}
