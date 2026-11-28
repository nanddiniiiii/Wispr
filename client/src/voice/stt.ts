import type { Lang } from "@swarm/shared";

// Speech-to-text using the browser's built-in recogniser (Chrome / Edge). No API key needed.

export const LANG_CODE: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", kn: "kn-IN" };

type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: any) => void) | null;
  onerror: ((e: any) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
};

const Ctor: (new () => SR) | undefined =
  typeof window !== "undefined" ? (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition : undefined;

export const sttSupported = Boolean(Ctor);

export interface ListenResult {
  text: string;
  /** 0..1; Chrome sometimes reports 0 for "unknown", which we treat as 0.85. */
  confidence: number;
}

export interface ListenOptions {
  lang: Lang;
  onInterim?: (text: string) => void;
  onSpeechStart?: () => void;
  /** Give up after this much silence (ms). */
  silenceMs?: number;
}

let active: SR | null = null;

export function stopListening() {
  try {
    active?.abort();
  } catch {
    /* ignore */
  }
  active = null;
}

/** Listen for one utterance. Resolves with null on silence, or rejects on errors like a blocked mic. */
export function listenOnce(opts: ListenOptions): Promise<ListenResult | null> {
  return new Promise((resolve, reject) => {
    if (!Ctor) return reject(new Error("unsupported"));
    stopListening();
    const rec = new Ctor();
    active = rec;
    rec.lang = LANG_CODE[opts.lang];
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalText = "";
    let confidence = 0;
    let heardSomething = false;
    let settled = false;
    const done = (v: ListenResult | null, err?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(silenceTimer);
      if (active === rec) active = null;
      err ? reject(err) : resolve(v);
    };
    const silenceTimer = setTimeout(() => {
      if (!heardSomething) {
        try {
          rec.abort();
        } catch {
          /* ignore */
        }
        done(null);
      }
    }, opts.silenceMs ?? 8000);

    rec.onspeechstart = () => {
      heardSomething = true;
      opts.onSpeechStart?.();
    };
    rec.onresult = (e: any) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          finalText += r[0].transcript;
          confidence = r[0].confidence;
        } else interim += r[0].transcript;
      }
      heardSomething = true;
      opts.onInterim?.((finalText + " " + interim).trim());
    };
    rec.onerror = (e: any) => {
      if (e.error === "no-speech" || e.error === "aborted") return done(null);
      if (e.error === "not-allowed" || e.error === "service-not-allowed") return done(null, new Error("mic-blocked"));
      if (e.error === "network") return done(null, new Error("network"));
      done(null);
    };
    rec.onend = () => {
      const text = finalText.trim();
      done(text ? { text, confidence: confidence > 0 ? confidence : 0.85 } : null);
    };
    try {
      rec.start();
    } catch (err) {
      done(null, err as Error);
    }
  });
}
