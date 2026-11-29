// One shared microphone for the whole session, opened with the browser's noise suppression and
// echo cancellation ON (the brief asks for both). The recorder, the level meter for barge-in and,
// where Chrome supports it, the speech recogniser all read this one cleaned-up stream.

let stream: MediaStream | null = null;
let opening: Promise<MediaStream> | null = null;
let ctx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let buf: Float32Array | null = null;

export const micConstraints: MediaTrackConstraints = {
  noiseSuppression: true,
  echoCancellation: true,
  autoGainControl: true,
  channelCount: 1,
};

export async function getMic(): Promise<MediaStream> {
  if (stream && stream.getAudioTracks().some((t) => t.readyState === "live")) return stream;
  opening ??= navigator.mediaDevices
    .getUserMedia({ audio: micConstraints })
    .then((s) => {
      stream = s;
      try {
        ctx = new AudioContext();
        const src = ctx.createMediaStreamSource(s);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        src.connect(analyser);
        buf = new Float32Array(analyser.fftSize);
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
export function micLevel(): number {
  if (!analyser || !buf) return 0;
  if (ctx?.state === "suspended") void ctx.resume();
  analyser.getFloatTimeDomainData(buf);
  let sum = 0;
  for (const x of buf) sum += x * x;
  return Math.sqrt(sum / buf.length);
}

/** Turn the microphone fully off (the browser's mic indicator goes away). */
export function releaseMic() {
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
