import type { Lang } from "@swarm/shared";
import { getConfig } from "../lib/config";
import { roman, shown, type Phrase } from "../lib/phrases";

// Text-to-speech.
//  - Sarvam AI (only when the server has SARVAM_API_KEY): natural Indian English, Hindi and Kannada voices.
//  - Otherwise the device's built-in voices (no key needed). Hindi/Kannada are spoken in their own
//    script when the device has that voice (most Android phones do), else romanised by an Indian English voice.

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
  /** Whose voice (Sarvam): the app, the calling agent or the front desk. */
  role?: "app" | "agent" | "desk";
}

let audio: HTMLAudioElement | null = null;
let endAudio: (() => void) | null = null;
const audioCache = new Map<string, string>();

async function sarvamAudio(text: string, lang: Lang, role: string, pace: number): Promise<string | null> {
  const key = `${lang}|${role}|${pace}|${text}`;
  const hit = audioCache.get(key);
  if (hit) return hit;
  try {
    const res = await fetch("/api/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, lang, role, pace }) });
    if (!res.ok) return null;
    const url = URL.createObjectURL(await res.blob());
    if (audioCache.size > 80) {
      for (const u of audioCache.values()) URL.revokeObjectURL(u);
      audioCache.clear();
    }
    audioCache.set(key, url);
    return url;
  } catch {
    return null;
  }
}

let speaking = false;
export const isSpeaking = () => speaking;

export function cancelSpeech() {
  synth?.cancel();
  if (audio) {
    audio.pause();
    audio = null;
  }
  endAudio?.();
  endAudio = null;
  speaking = false;
}

/** Speak plain text and resolve when finished (or cancelled). Sarvam voice when the server has a key. */
export async function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  if (!text.trim()) return;
  const cfg = await getConfig();
  if (cfg.sarvam) {
    cancelSpeech();
    speaking = true; // so barge-in and the listen loop wait for the audio
    const role = opts.role ?? (opts.variant === 1 ? "desk" : opts.pitch && opts.pitch < 1 ? "agent" : "app");
    const url = await sarvamAudio(text, opts.nativeLang ?? "en", role, opts.rate ?? 1);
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
        endAudio = end;
        a.onended = end;
        a.onerror = end;
        // Phones may block audio that starts without a tap: then use the device's own voice instead.
        a.play().catch(() => {
          if (finished) return;
          finished = true;
          if (audio === a) audio = null;
          speaking = false;
          void browserSpeak(text, opts).then(resolve);
        });
      });
    }
    if (!speaking) return; // cancelled while fetching
    speaking = false;
  }
  return browserSpeak(text, opts);
}

function browserSpeak(text: string, opts: SpeakOptions): Promise<void> {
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
export async function speakPhrase(ph: Phrase, lang: Lang, opts: Omit<SpeakOptions, "nativeLang"> = {}) {
  const cfg = await getConfig();
  if (lang !== "en" && (cfg.sarvam || hasNativeVoice(lang))) return speak(shown(ph, lang), { ...opts, nativeLang: lang });
  return speak(roman(ph, lang), opts);
}
