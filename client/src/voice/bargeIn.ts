// Barge-in: while the app is talking, notice when the user starts speaking and stop talking.
// Uses the mic's volume level (Web Audio). Best with earphones, so the app doesn't hear itself.

let ctx: AudioContext | null = null;
let stream: MediaStream | null = null;
let raf = 0;

export async function startBargeIn(onVoice: () => void, threshold = 0.07) {
  stopBargeIn();
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
    });
  } catch {
    return;
  }
  ctx = new AudioContext();
  const src = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  src.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  let loudFrames = 0;
  const tick = () => {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const x of buf) sum += x * x;
    const rms = Math.sqrt(sum / buf.length);
    loudFrames = rms > threshold ? loudFrames + 1 : Math.max(0, loudFrames - 1);
    // ~250 ms of sustained voice
    if (loudFrames > 15) {
      stopBargeIn();
      onVoice();
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

export function stopBargeIn() {
  cancelAnimationFrame(raf);
  stream?.getTracks().forEach((t) => t.stop());
  ctx?.close().catch(() => {});
  ctx = null;
  stream = null;
}
