import type { Lang } from "@swarm/shared";
import { getConfig } from "../lib/config";
import { getMic, micLevel, micTrack, releaseMic } from "./mic";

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

const canRecord = typeof window !== "undefined" && "MediaRecorder" in window;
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
}

function pickMime(): string | undefined {
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"]) {
    if ((window as any).MediaRecorder?.isTypeSupported?.(m)) return m;
  }
  return undefined;
}

async function sarvamTranscribe(blob: Blob): Promise<{ text: string; lang: Lang; confidence: number | null } | null> {
  try {
    const res = await fetch("/api/stt", { method: "POST", headers: { "content-type": blob.type || "audio/webm" }, body: blob });
    if (!res.ok) return null;
    const d = (await res.json()) as { text?: string; lang?: Lang; confidence?: number | null; error?: string };
    if (d.error || !d.text) return null;
    return { text: d.text, lang: d.lang ?? "en", confidence: d.confidence ?? null };
  } catch {
    return null;
  }
}

/** Listen for one utterance. Resolves null on silence; rejects "mic-blocked" / "unsupported" / "network". */
export async function listenOnce(opts: ListenOptions): Promise<ListenResult | null> {
  stopListening();
  const cfg = await getConfig();
  const useSarvam = cfg.sarvam && canRecord;
  if (!Ctor && !useSarvam) throw new Error("unsupported");
  let stream: MediaStream;
  try {
    stream = await getMic();
  } catch {
    throw new Error("mic-blocked");
  }

  return new Promise<ListenResult | null>((resolve, reject) => {
    let settled = false;
    let heard = false;
    let srText = "";
    let srConf = 0;
    let srEnded = !Ctor;
    let recorder: MediaRecorder | null = null;
    const chunks: Blob[] = [];
    let rec: SR | null = null;
    let raf = 0;
    const started = Date.now();
    let loudSince = 0;
    let quietSince = 0;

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
    };
    const done = (v: ListenResult | null, err?: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      try {
        if (recorder && recorder.state !== "inactive") recorder.stop();
      } catch {
        /* ignore */
      }
      // One utterance per listen: switch the mic off so it never stays open in the background.
      releaseMic();
      err ? reject(err) : resolve(v);
    };
    const abort = () => done(null);
    abortCurrent = abort;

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
      const browserResult = (): ListenResult | null => (srText.trim() ? { text: srText.trim(), confidence: srConf > 0 ? srConf : 0.85, via: "browser" } : null);
      if (!recorder || !heard) return done(browserResult());
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: recorder!.mimeType || "audio/webm" });
        const s = blob.size > 1500 ? await sarvamTranscribe(blob) : null;
        if (settled) return;
        if (s?.text) {
          // Sarvam gives no word confidence, and its language probability is low for mixed speech (not noise),
          // so use the browser recogniser's confidence when it heard the same utterance, else a neutral 0.85.
          const confidence = srConf > 0 ? srConf : 0.85;
          opts.onInterim?.(s.text);
          return done({ text: s.text, confidence, lang: s.lang, via: "sarvam" });
        }
        done(browserResult());
      };
      try {
        if (recorder.state !== "inactive") recorder.stop();
        else recorder.onstop?.(new Event("stop"));
      } catch {
        done(browserResult());
      }
    };

    const silenceTimer = setTimeout(() => {
      if (!heard) done(null);
    }, opts.silenceMs ?? 8000);
    const maxTimer = setTimeout(finish, 15_000);

    if (useSarvam) {
      try {
        const mime = pickMime();
        recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
        recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        recorder.start(250);
      } catch {
        recorder = null;
      }
    }

    if (Ctor) {
      rec = new Ctor();
      rec.lang = LANG_CODE[opts.lang];
      rec.continuous = false;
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
        heard = true;
        opts.onInterim?.((final + " " + interim).trim());
      };
      rec.onerror = (e: any) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") return done(null, new Error("mic-blocked"));
        if (e.error === "network" && !useSarvam) return done(null, new Error("network"));
        // no-speech / aborted / network with Sarvam: let the level meter and the recorder decide
      };
      rec.onend = () => {
        srEnded = true;
        if (heard) finish();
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

    // Level meter: notices speech (and its end) when the browser recogniser is missing or quiet.
    const tick = () => {
      const lvl = micLevel();
      const now = Date.now();
      if (lvl > 0.045) {
        loudSince ||= now;
        quietSince = 0;
        if (now - loudSince > 180) heard = true;
      } else {
        loudSince = 0;
        quietSince ||= now;
        if (heard && srEnded && now - quietSince > 1200 && now - started > 800) return finish();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  });
}
