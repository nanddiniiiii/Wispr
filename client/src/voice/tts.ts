import type { Lang } from "@swarm/shared";

// Text-to-speech using the browser's built-in voices. No API key needed.

let voices: SpeechSynthesisVoice[] = [];
const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;

function loadVoices() {
  voices = synth?.getVoices() ?? [];
}
loadVoices();
if (synth) synth.onvoiceschanged = loadVoices;

export const ttsSupported = Boolean(synth);

/** Best available voice. Romanised Hindi/Kannada reads well with an Indian English voice. */
function pickVoice(lang: Lang, variant: 0 | 1 = 0): SpeechSynthesisVoice | undefined {
  const byLang = (p: string) => voices.filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(p));
  const enIN = byLang("en-in");
  const en = byLang("en");
  const pool = lang === "en" ? [...enIN, ...en] : [...enIN, ...en];
  if (!pool.length) return undefined;
  // variant 1 = a different voice, used for the hospital side in "listen in"
  if (variant === 1) {
    const other = pool.find((v, i) => i > 0 && v.name !== pool[0].name);
    return other ?? pool[0];
  }
  return pool.find((v) => /google|natural|neural/i.test(v.name)) ?? pool[0];
}

export interface SpeakOptions {
  lang?: Lang;
  rate?: number;
  pitch?: number;
  variant?: 0 | 1;
}

let speaking = false;
export const isSpeaking = () => speaking;

export function cancelSpeech() {
  synth?.cancel();
  speaking = false;
}

/** Speak and resolve when finished (or cancelled). */
export function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  return new Promise((resolve) => {
    if (!synth || !text) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(opts.lang ?? "en", opts.variant ?? 0);
    if (v) u.voice = v;
    u.lang = v?.lang ?? "en-IN";
    u.rate = opts.rate ?? 1.02;
    u.pitch = opts.pitch ?? 1;
    let finished = false;
    const end = () => {
      if (finished) return;
      finished = true;
      speaking = false;
      resolve();
    };
    u.onend = end;
    u.onerror = end;
    speaking = true;
    synth.speak(u);
    // Chrome sometimes never fires onend for long text; resolve on a generous timer.
    setTimeout(end, 1500 + text.length * 95);
  });
}
