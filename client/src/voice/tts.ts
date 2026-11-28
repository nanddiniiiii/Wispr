import type { Lang } from "@swarm/shared";
import { roman, shown, type Phrase } from "../lib/phrases";

// Text-to-speech using the device's built-in voices. No API key needed.
// Hindi/Kannada are spoken in their own script when the device has that voice
// (most Android phones do), otherwise in romanised form by an Indian English voice.

let voices: SpeechSynthesisVoice[] = [];
const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;

function loadVoices() {
  voices = synth?.getVoices() ?? [];
}
loadVoices();
if (synth) synth.onvoiceschanged = loadVoices;

export const ttsSupported = Boolean(synth);

const byPrefix = (p: string) => voices.filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(p));
const prefer = (list: SpeechSynthesisVoice[]) => list.find((v) => /google|natural|neural/i.test(v.name)) ?? list[0];

/** Is there a native Hindi / Kannada voice on this device? */
export function hasNativeVoice(lang: Lang): boolean {
  if (lang === "en") return true;
  return byPrefix(lang === "hi" ? "hi" : "kn").length > 0;
}

function englishVoice(variant: 0 | 1): SpeechSynthesisVoice | undefined {
  const pool = [...byPrefix("en-in"), ...byPrefix("en")];
  if (!pool.length) return undefined;
  if (variant === 1) return pool.find((v, i) => i > 0 && v.name !== pool[0].name) ?? pool[0];
  return prefer(pool);
}

export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  variant?: 0 | 1;
  /** Language of the text when it's in native script. */
  nativeLang?: Lang;
}

let speaking = false;
export const isSpeaking = () => speaking;

export function cancelSpeech() {
  synth?.cancel();
  speaking = false;
}

/** Speak plain text and resolve when finished (or cancelled). */
export function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  return new Promise((resolve) => {
    if (!synth || !text) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    const native = opts.nativeLang && opts.nativeLang !== "en" ? prefer(byPrefix(opts.nativeLang)) : undefined;
    const v = native ?? englishVoice(opts.variant ?? 0);
    if (v) u.voice = v;
    u.lang = v?.lang ?? (opts.nativeLang === "hi" ? "hi-IN" : opts.nativeLang === "kn" ? "kn-IN" : "en-IN");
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
    setTimeout(end, 1500 + text.length * 110);
  });
}

/** Speak a phrase in the user's language, picking native script or romanised by available voices. */
export function speakPhrase(ph: Phrase, lang: Lang, opts: Omit<SpeakOptions, "nativeLang"> = {}) {
  if (lang !== "en" && hasNativeVoice(lang)) return speak(shown(ph, lang), { ...opts, nativeLang: lang });
  return speak(roman(ph, lang), opts);
}
