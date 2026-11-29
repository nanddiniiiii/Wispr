/**
 * Sarvam AI speech, used when SARVAM_API_KEY is set (the browser's own speech is the fallback):
 *  - speech-to-text (Saaras): Indian accents and mixed English / Hindi / Kannada, language auto-detected.
 *    Sarvam does not return a word confidence, so its language probability stands in for the
 *    recogniser's confidence in the brief's "below 0.6, never guess" rule.
 *  - text-to-speech (Bulbul): Indian English, Hindi and Kannada voices.
 */
import type { Lang } from "@swarm/shared";

const API = "https://api.sarvam.ai";
const key = () => (process.env.SARVAM_API_KEY ?? "").trim();
export const sarvamEnabled = () => key().length > 0;
/** Last failure, for /api/config diagnostics (never includes the key). */
export const sarvamLastError = { message: "", at: 0 };

const STT_MODEL = process.env.SARVAM_STT_MODEL ?? "saaras:v3";
const TTS_MODEL = process.env.SARVAM_TTS_MODEL ?? "bulbul:v3";
/** Voice per role. Bulbul v3 voices speak every supported language. */
const VOICES: Record<"app" | "agent" | "desk", string> = {
  app: process.env.SARVAM_VOICE_APP ?? "ritu",
  agent: process.env.SARVAM_VOICE_AGENT ?? "shubh",
  desk: process.env.SARVAM_VOICE_DESK ?? "kavya",
};
const LANG_CODE: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", kn: "kn-IN" };

export interface SttResult {
  text: string;
  lang: Lang;
  /** 0..1, from Sarvam's language probability; null when Sarvam gave none. */
  confidence: number | null;
}

export async function transcribe(audio: Buffer, mime: string, lang?: Lang): Promise<SttResult | null> {
  if (!sarvamEnabled()) return null;
  const ext = /ogg/.test(mime) ? "ogg" : /mp4|m4a|aac/.test(mime) ? "m4a" : /wav/.test(mime) ? "wav" : "webm";
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(audio)], { type: mime || "audio/webm" }), `speech.${ext}`);
  form.append("model", STT_MODEL);
  form.append("mode", "transcribe");
  // The language the user picked (EN / हिं / ಕ). Letting Sarvam guess turned accented English into
  // Hindi or Kannada script. Hindi and Kannada modes still handle words mixed with English.
  form.append("language_code", lang ? LANG_CODE[lang] : "unknown");
  try {
    const res = await fetch(`${API}/speech-to-text`, { method: "POST", headers: { "api-subscription-key": key() }, body: form, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
    const d = (await res.json()) as { transcript?: string; language_code?: string | null; language_probability?: number | null };
    const code = d.language_code ?? "";
    const lang: Lang = code.startsWith("hi") ? "hi" : code.startsWith("kn") ? "kn" : "en";
    return { text: (d.transcript ?? "").trim(), lang, confidence: typeof d.language_probability === "number" ? d.language_probability : null };
  } catch (e) {
    Object.assign(sarvamLastError, { message: `stt: ${(e as Error).message}`, at: Date.now() });
    console.warn("Sarvam speech-to-text failed:", (e as Error).message);
    return null;
  }
}

const ttsCache = new Map<string, Buffer>();

/** Speak text in a language with a role's voice. Returns WAV audio, or null (the browser voice takes over). */
export async function synthesize(text: string, lang: Lang, role: keyof typeof VOICES = "app", pace = 1): Promise<Buffer | null> {
  if (!sarvamEnabled() || !text.trim()) return null;
  const cacheKey = `${lang}|${role}|${pace}|${text}`;
  const hit = ttsCache.get(cacheKey);
  if (hit) return hit;
  try {
    const res = await fetch(`${API}/text-to-speech`, {
      method: "POST",
      headers: { "api-subscription-key": key(), "content-type": "application/json" },
      body: JSON.stringify({
        text: text.slice(0, 1500),
        target_language_code: LANG_CODE[lang],
        language_code: LANG_CODE[lang],
        speaker: VOICES[role],
        model: TTS_MODEL,
        pace: Math.min(2, Math.max(0.5, pace)),
        speech_sample_rate: 24000,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
    const d = (await res.json()) as { audios?: string[] };
    if (!d.audios?.[0]) throw new Error("no audio in response");
    const buf = Buffer.from(d.audios[0], "base64");
    if (ttsCache.size > 300) ttsCache.clear();
    ttsCache.set(cacheKey, buf);
    return buf;
  } catch (e) {
    Object.assign(sarvamLastError, { message: `tts: ${(e as Error).message}`, at: Date.now() });
    console.warn("Sarvam text-to-speech failed:", (e as Error).message);
    return null;
  }
}
