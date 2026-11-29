import type { Lang } from "@swarm/shared";
import { getConfig } from "../lib/config";
import { getMic, micInfo, micLevel, micTrack, releaseMic, startCapture, stopCapture } from "./mic";

// Speech-to-text.
//  - Sarvam AI (when the server has a key): the utterance is recorded from the cleaned-up mic stream
//    (noise suppression + echo cancellation) and transcribed with automatic language detection, so
//    mixed English / Hindi / Kannada and Indian accents work without picking a language first.
//  - The browser's recogniser (Chrome / Edge) runs alongside for live captions, and is the fallback
//    when there is no Sarvam key.

export const LANG_CODE: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", kn: "kn-IN" };

type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(track?: MediaStreamTrack): void;
  stop(): void;
  abort(): void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
};

const Ctor: (new () => SR) | undefined =
  typeof window !== "undefined" ? (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition : undefined;

const canRecord = typeof window !== "undefined" && ("AudioContext" in window || "webkitAudioContext" in window);
export const browserSttSupported = Boolean(Ctor);
/** Can this browser take voice input at all (browser recogniser, or recording for Sarvam)? */
export const sttSupported = Boolean(Ctor) || canRecord;

export interface ListenResult {
  text: string;
  /** 0..1. Sarvam: its language probability. Browser: its confidence (0 from Chrome means unknown: 0.85). */
  confidence: number;
  lang?: Lang;
  via: "sarvam" | "browser";
}

export interface ListenOptions {
  lang: Lang;
  onInterim?: (text: string) => void;
  onSpeechStart?: () => void;
  /** Give up after this much silence before any speech (ms). */
  silenceMs?: number;
}

let abortCurrent: (() => void) | null = null;

export function stopListening() {
  abortCurrent?.();
  abortCurrent = null;
  finishCurrent = null;
}

let finishCurrent: (() => void) | null = null;
/** The user tapped "done": stop listening and use what they said (unlike stopListening, which discards it). */
export function finishListening() {
  if (finishCurrent) finishCurrent();
  else stopListening();
}

async function sarvamTranscribe(blob: Blob, diag?: Record<string, unknown>, lang?: Lang): Promise<{ text: string; lang: Lang; confidence: number | null } | null> {
  try {
    const headers: Record<string, string> = { "content-type": blob.type || "audio/wav" };
    if (diag) headers["x-diag"] = JSON.stringify(diag).slice(0, 600);
    if (lang) headers["x-lang"] = lang;
    const res = await fetch("/api/stt", { method: "POST", headers, body: blob });
    if (!res.ok) return null;
    const d = (await res.json()) as { text?: string; lang?: Lang; confidence?: number | null; error?: string };
    if (d.error || !d.text) return null;
    return { text: d.text, lang: d.lang ?? "en", confidence: d.confidence ?? null };
  } catch {
    return null;
  }
}

const isMobile = () =>
  typeof navigator !== "undefined" &&
  (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator as any).userAgentData?.mobile === true);

/** Listen for one utterance. Resolves null on silence; rejects "mic-blocked" / "unsupported" / "network". */
export async function listenOnce(opts: ListenOptions): Promise<ListenResult | null> {
  stopListening();
  const cfg = await getConfig();
  const useSarvam = cfg.sarvam && canRecord;
  // Phones give the microphone to ONE listener at a time. If the page records (for Sarvam) while Chrome's
  // recogniser also listens, one of them hears nothing. So on a phone: Sarvam records alone when it's on,
  // otherwise Chrome's recogniser listens alone. Desktops can do both (live captions + Sarvam).
  const mobile = isMobile();
  const SRC = mobile && useSarvam ? undefined : Ctor;
  if (!SRC && !useSarvam) throw new Error("unsupported");
  let stream: MediaStream | null = null;
  if (useSarvam || !mobile) {
    try {
      stream = await getMic();
    } catch {
      throw new Error("mic-blocked");
    }
  }

  return new Promise<ListenResult | null>((resolve, reject) => {
    let settled = false;
    let heard = false;
    let srText = "";
    let srAll = ""; // everything shown so far, final + not-yet-final words
    let srConf = 0;
    let srEnded = !SRC;
    let recording = false;
    let rec: SR | null = null;
    let raf = 0;
    const started = Date.now();
    let loudSince = 0;
    let quietSince = 0;
    let lastActivity = 0;
    let noiseFloor = 0;
    let peak = 0;
    let heardByMeter = false;

    const cleanup = () => {
      cancelAnimationFrame(raf);
      clearTimeout(silenceTimer);
      clearTimeout(maxTimer);
      try {
        rec?.abort();
      } catch {
        /* ignore */
      }
      if (abortCurrent === abort) abortCurrent = null;
      finishCurrent = null;
    };
    const done = (v: ListenResult | null, err?: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (recording) stopCapture();
      recording = false;
      // One utterance per listen: switch the mic off so it never stays open in the background.
      releaseMic();
      err ? reject(err) : resolve(v);
    };
    const abort = () => done(null);
    abortCurrent = abort;
    // A tap on the key while listening means "I'm done": count it as speech so the recording is used.
    finishCurrent = () => {
      heard = true;
      finish();
    };

    // Finish: prefer Sarvam's transcript of the recorded audio, fall back to the browser's words.
    const finish = () => {
      if (settled) return;
      cancelAnimationFrame(raf);
      clearTimeout(silenceTimer);
      try {
        rec?.stop();
      } catch {
        /* ignore */
      }
      // If the user tapped "done" before the recogniser finalised, use the words it had already shown.
      const browserText = srText.trim() || srAll.trim();
      const browserResult = (): ListenResult | null => (browserText ? { text: browserText, confidence: srConf > 0 ? srConf : 0.85, via: "browser" } : null);
      if (!recording || !heard) return done(browserResult());
      recording = false;
      const info = micInfo();
      const blob = stopCapture();
      const diag = { mobile, peak: Math.round(peak * 1000) / 1000, floor: Math.round(noiseFloor * 1000) / 1000, heardByMeter, ...info, bytes: blob?.size ?? 0, ms: Date.now() - started, ua: navigator.userAgent.slice(0, 120) };
      void (async () => {
        // Near-silence (the mic delivered almost nothing): don't send it, or the speech model invents words.
        const tooQuiet = !heardByMeter && peak < 0.006;
        if (tooQuiet) void fetch("/api/diag", { method: "POST", body: `phone too-quiet peak=${diag.peak} track=${(diag as any).track}` }).catch(() => {});
        const s = blob && blob.size > 8000 && !tooQuiet ? await sarvamTranscribe(blob, diag, opts.lang) : null;
        if (settled) return;
        if (s?.text) {
          // Sarvam gives no word confidence, and its language probability is low for mixed speech (not noise),
          // so use the browser recogniser's confidence when it heard the same utterance, else a neutral 0.85.
          const confidence = srConf > 0 ? srConf : 0.85;
          opts.onInterim?.(s.text);
          return done({ text: s.text, confidence, lang: s.lang, via: "sarvam" });
        }
        done(browserResult());
      })();
    };

    // Nothing loud enough heard yet. When we're recording, don't trust the loudness check alone (phones
    // filter and quieten the mic): send what was recorded and let Sarvam decide if there were words.
    const silenceTimer = setTimeout(() => {
      if (heard) return;
      if (recording) {
        heard = true;
        finish();
      } else done(null);
    }, opts.silenceMs ?? 8000);
    // People pause mid-sentence ("ICU bed… near Jayanagar"): keep listening until they have been quiet
    // for a while after their last word, up to 25 seconds in all.
    const maxTimer = setTimeout(finish, 25_000);

    // Record WAV for Sarvam (it rejects the WebM that MediaRecorder produces).
    if (useSarvam && stream) recording = startCapture();

    if (SRC) {
      rec = new SRC();
      rec.lang = LANG_CODE[opts.lang];
      // Keep listening through pauses on desktop. Android's continuous mode is unreliable, so there the
      // recogniser stops at its own end-of-speech and we take that as the end.
      rec.continuous = !mobile;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onspeechstart = () => {
        heard = true;
        opts.onSpeechStart?.();
      };
      rec.onresult = (e: any) => {
        let interim = "";
        let final = "";
        for (let i = 0; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) {
            final += r[0].transcript;
            srConf = r[0].confidence;
          } else interim += r[0].transcript;
        }
        srText = final || srText;
        srAll = (final + " " + interim).trim() || srAll;
        heard = true;
        lastActivity = Date.now();
        opts.onInterim?.((final + " " + interim).trim());
      };
      rec.onerror = (e: any) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") return done(null, new Error("mic-blocked"));
        if (e.error === "network" && !useSarvam) return done(null, new Error("network"));
        // no-speech / aborted / network with Sarvam: let the level meter and the recorder decide
      };
      rec.onend = () => {
        // The recogniser can stop on its own; on desktop the pause timer below decides when the user is done.
        srEnded = true;
        if (mobile && heard) finish();
      };
      try {
        // Newer Chrome can listen to our cleaned-up track; older ones ignore the argument.
        const track = micTrack();
        track ? rec.start(track) : rec.start();
      } catch {
        try {
          rec.start();
        } catch {
          srEnded = true;
        }
      }
    }

    // End of speech: 1.8 s with no new words (from the recogniser), or, when there is no recogniser
    // or it has stopped, 1.8 s below speaking level on the mic. Background noise alone doesn't keep it open
    // while the recogniser is running, because only recognised words count then.
    const PAUSE_MS = 1800;
    const tick = () => {
      const lvl = micLevel();
      const now = Date.now();
      peak = Math.max(peak, lvl);
      const meterCounts = !SRC || srEnded;
      // Phones clean up and quieten the mic signal, so "speaking" is judged against this room's own
      // background level (measured in the first half second), not a fixed number.
      if (now - started < 500) noiseFloor = Math.max(noiseFloor, lvl);
      const speakingLevel = Math.max(0.012, Math.min(noiseFloor, 0.015) * 2.5); // capped: someone may start talking at once
      if (lvl > speakingLevel && now - started >= 500) {
        loudSince ||= now;
        quietSince = 0;
        if (now - loudSince > 180) {
          heard = true;
          heardByMeter = true;
          if (meterCounts) lastActivity = now;
        }
      } else {
        loudSince = 0;
        quietSince ||= now;
      }
      if (heard && lastActivity && now - lastActivity > PAUSE_MS && now - started > 800) return finish();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  });
}
