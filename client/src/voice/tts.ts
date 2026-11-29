import type { Lang } from "@swarm/shared";
import { getConfig } from "../lib/config";
import { roman, shown, type Phrase } from "../lib/phrases";

// Text-to-speech.
//  - Sarvam AI (when the server has a key): real Indian English, Hindi and Kannada voices, played as audio.
//  - The device's own voices otherwise. Hindi / Kannada are spoken in their own script when the device
//    has that voice, else in romanised form by an Indian English voice.

let voices: SpeechSynthesisVoice[] = [];
const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
function loadVoices() {
  voices = synth?.getVoices() ?? [];
}
loadVoices();
if (synth) synth.onvoiceschanged = loadVoices;

const byPrefix = (p: string) => voices.filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith(p));
const prefer = (list: SpeechSynthesisVoice[]) => list.find((v) => /google|natural|neural/i.test(v.name)) ?? list[0];

/** Is there a native Hindi / Kannada browser voice on this device? */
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
  /** Language of the text (Sarvam voice, or the browser voice for native script). */
  lang?: Lang;
  /** Whose voice: the app, the calling agent, or the front desk (listen-in uses two voices). */
  role?: "app" | "agent" | "desk";
  rate?: number;
  pitch?: number;
}

let speaking = false;
let audio: HTMLAudioElement | null = null;
let endCurrent: (() => void) | null = null;
export const isSpeaking = () => speaking;

export function cancelSpeech() {
  synth?.cancel();
  if (audio) {
    audio.pause();
    audio.src = "";
    audio = null;
  }
  endCurrent?.();
  endCurrent = null;
  speaking = false;
}

const audioCache = new Map<string, string>();

async function sarvamAudio(text: string, lang: Lang, role: string, pace: number): Promise<string | null> {
  const key = `${lang}|${role}|${pace}|${text}`;
  const hit = audioCache.get(key);
  if (hit) return hit;
  try {
    const res = await fetch("/api/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, lang, role, pace }) });
    if (!res.ok) return null;
    const url = URL.createObjectURL(await res.blob());
    if (audioCache.size > 80) audioCache.clear();
    audioCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}

function browserSpeak(text: string, opts: SpeakOptions): Promise<void> {
  return new Promise((resolve) => {
    if (!synth || !text) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    const native = opts.lang && opts.lang !== "en" ? prefer(byPrefix(opts.lang)) : undefined;
    const v = native ?? englishVoice(opts.role === "desk" ? 1 : 0);
    if (v) u.voice = v;
    u.lang = v?.lang ?? (opts.lang === "hi" ? "hi-IN" : opts.lang === "kn" ? "kn-IN" : "en-IN");
    u.rate = opts.rate ?? 1.02;
    u.pitch = opts.pitch ?? (opts.role === "desk" ? 1.2 : 1);
    let finished = false;
    const end = () => {
      if (finished) return;
      finished = true;
      speaking = false;
      resolve();
    };
    endCurrent = end;
    u.onend = end;
    u.onerror = end;
    speaking = true;
    synth.speak(u);
    // Chrome sometimes never fires onend for long text; resolve on a generous timer.
    setTimeout(end, 1500 + text.length * 110);
  });
}

/** Speak text and resolve when finished (or cancelled). Uses Sarvam when available. */
export async function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  if (!text.trim()) return;
  cancelSpeech();
  const lang = opts.lang ?? "en";
  const cfg = await getConfig();
  if (cfg.sarvam) {
    speaking = true; // set early so barge-in and the listen loop wait for the audio
    const url = await sarvamAudio(text, lang, opts.role ?? "app", opts.rate ?? 1);
    if (url && speaking) {
      return new Promise<void>((resolve) => {
        const a = new Audio(url);
        audio = a;
        let finished = false;
        const end = () => {
          if (finished) return;
          finished = true;
          if (audio === a) audio = null;
          speaking = false;
          resolve();
        };
        endCurrent = end;
        a.onended = end;
        a.onerror = end;
        a.play().catch(end);
      });
    }
    speaking = false;
  }
  // Browser voice: Hindi/Kannada text in native script needs a native voice, else nothing is said.
  return browserSpeak(text, opts);
}

/** Speak a phrase in the user's language. */
export async function speakPhrase(ph: Phrase, lang: Lang, opts: Omit<SpeakOptions, "lang"> = {}) {
  const cfg = await getConfig();
  if (cfg.sarvam || lang === "en" || hasNativeVoice(lang)) return speak(shown(ph, lang), { ...opts, lang });
  return speak(roman(ph, lang), { ...opts, lang: "en" });
}
