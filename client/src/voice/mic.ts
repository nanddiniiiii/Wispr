// One shared microphone for the whole session, opened with the browser's noise suppression and
// echo cancellation ON (the brief asks for both). The recorder, the level meter for barge-in and,
// where Chrome supports it, the speech recogniser all read this one cleaned-up stream.

let stream: MediaStream | null = null;
let opening: Promise<MediaStream> | null = null;
let ctx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let buf: Float32Array | null = null;
// WAV capture for Sarvam (it doesn't accept the WebM that browsers record natively).
let proc: ScriptProcessorNode | null = null;
let pcm: Float32Array[] = [];
let capturing = false;

export const micConstraints: MediaTrackConstraints = {
  noiseSuppression: true,
  echoCancellation: true,
  autoGainControl: true,
  channelCount: 1,
};

export async function getMic(): Promise<MediaStream> {
  if (stream && stream.getAudioTracks().some((t) => t.readyState === "live")) return stream;
  opening ??= navigator.mediaDevices
    // Phones: echo cancellation / noise suppression switch Android into "call" audio mode, which can hand
    // the page near-silence (especially right after the app has played its own voice). Use the plain mic there.
    .getUserMedia({ audio: /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? { channelCount: 1, autoGainControl: true, echoCancellation: false, noiseSuppression: false } : micConstraints })
    .then((s) => {
      stream = s;
      try {
        ctx = new AudioContext();
        const src = ctx.createMediaStreamSource(s);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        src.connect(analyser);
        buf = new Float32Array(analyser.fftSize);
        // Raw samples for WAV. The processor must be connected to run; it writes nothing to the output.
        proc = ctx.createScriptProcessor(4096, 1, 1);
        proc.onaudioprocess = (e) => {
          if (capturing) pcm.push(new Float32Array(e.inputBuffer.getChannelData(0)));
        };
        src.connect(proc);
        proc.connect(ctx.destination);
        if (ctx.state === "suspended") void ctx.resume();
      } catch {
        analyser = null;
      }
      return s;
    })
    .finally(() => {
      opening = null;
    });
  return opening;
}

/** Current loudness (RMS, 0..1) of the cleaned-up mic signal; 0 when the mic is closed. */
/** For diagnostics: is audio actually flowing (context running, samples arriving)? */
export function micInfo() {
  const t = stream?.getAudioTracks()[0];
  const st = t?.getSettings?.() as MediaTrackSettings | undefined;
  return { ctxState: ctx?.state ?? "none", rate: ctx?.sampleRate ?? 0, chunks: pcm.length, capturing, hasProc: Boolean(proc), track: t ? `${t.readyState}${t.muted ? ",muted" : ""}` : "none", ec: st?.echoCancellation, ns: st?.noiseSuppression };
}

export function micLevel(): number {
  if (!analyser || !buf) return 0;
  if (ctx?.state === "suspended") void ctx.resume();
  analyser.getFloatTimeDomainData(buf);
  let sum = 0;
  for (const x of buf) sum += x * x;
  return Math.sqrt(sum / buf.length);
}

/** Start keeping the mic's samples (call after getMic). */
export function startCapture() {
  pcm = [];
  capturing = Boolean(proc);
  return capturing;
}

/** Stop keeping samples and return them as a 16 kHz mono 16-bit WAV, or null if nothing was captured. */
export function stopCapture(): Blob | null {
  capturing = false;
  const rate = ctx?.sampleRate ?? 48000;
  const total = pcm.reduce((n, c) => n + c.length, 0);
  if (!total) return null;
  // Downsample to 16 kHz by averaging (speech needs no more, and the upload stays small).
  const target = 16000;
  const ratio = rate / target;
  const outLen = Math.floor(total / ratio);
  const flat = new Float32Array(total);
  let o = 0;
  for (const c of pcm) {
    flat.set(c, o);
    o += c.length;
  }
  pcm = [];
  const out = new Int16Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(total, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = start; j < end; j++) sum += flat[j];
    const v = Math.max(-1, Math.min(1, sum / Math.max(1, end - start)));
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  const header = new ArrayBuffer(44);
  const d = new DataView(header);
  const str = (off: number, s: string) => [...s].forEach((ch, i) => d.setUint8(off + i, ch.charCodeAt(0)));
  str(0, "RIFF");
  d.setUint32(4, 36 + out.byteLength, true);
  str(8, "WAVE");
  str(12, "fmt ");
  d.setUint32(16, 16, true);
  d.setUint16(20, 1, true); // PCM
  d.setUint16(22, 1, true); // mono
  d.setUint32(24, target, true);
  d.setUint32(28, target * 2, true);
  d.setUint16(32, 2, true);
  d.setUint16(34, 16, true);
  str(36, "data");
  d.setUint32(40, out.byteLength, true);
  return new Blob([header, out.buffer], { type: "audio/wav" });
}

/** Turn the microphone fully off (the browser's mic indicator goes away). */
export function releaseMic() {
  capturing = false;
  pcm = [];
  try {
    proc?.disconnect();
  } catch {
    /* ignore */
  }
  proc = null;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  analyser = null;
  buf = null;
  ctx?.close().catch(() => {});
  ctx = null;
}

export function micTrack(): MediaStreamTrack | undefined {
  return stream?.getAudioTracks()[0];
}

/** What the browser actually applied (for the settings panel). */
export function appliedProcessing(): { noiseSuppression?: boolean; echoCancellation?: boolean } {
  const s = micTrack()?.getSettings() as MediaTrackSettings | undefined;
  return { noiseSuppression: s?.noiseSuppression, echoCancellation: s?.echoCancellation };
}
