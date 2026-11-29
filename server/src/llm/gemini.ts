/**
 * Google Gemini, used for three jobs that must return JSON:
 *  1. understanding the family's request (bed type, area, condition, commands),
 *  2. playing every hospital receptionist in a search (each call's lines, written for its hidden outcome),
 *  3. reading each receptionist line back WITHOUT the hidden outcome (classification).
 * Free-tier keys allow very few requests, so each search uses about three calls in total, and every
 * caller falls back to the offline rules / phrase generator when Gemini is missing, slow or out of quota.
 */

const API = "https://generativelanguage.googleapis.com/v1beta";

const key = () => (process.env.GEMINI_API_KEY ?? "").trim();
export const geminiEnabled = () => key().length > 0;

let chosenModel: string | undefined;
let modelPromise: Promise<string | undefined> | undefined;
/** After a quota error, skip Gemini until this time so the demo stays fast. */
let coolDownUntil = 0;
export const lastError = { message: "", at: 0 };

/** Rank model names: newest stable "flash" first, "lite" and previews after. */
function rankModel(name: string): number {
  const v = Number(name.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
  let score = v * 100;
  if (/lite/.test(name)) score -= 30;
  if (/preview|exp/.test(name)) score -= 10;
  return score;
}

/** Pick the model: GEMINI_MODEL if set, else the best "flash" model this key can use. */
export async function geminiModel(): Promise<string | undefined> {
  if (!geminiEnabled()) return undefined;
  if (process.env.GEMINI_MODEL) return process.env.GEMINI_MODEL;
  if (chosenModel) return chosenModel;
  modelPromise ??= (async () => {
    try {
      const res = await fetch(`${API}/models?pageSize=200`, { headers: { "x-goog-api-key": key() }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error(`${res.status}`);
      const data = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
      const names = (data.models ?? [])
        .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
        .map((m) => m.name.replace(/^models\//, ""))
        .filter((n) => /^gemini-[\d.]+-flash/.test(n) && !/(image|tts|audio|live|embedding|thinking|computer)/.test(n));
      names.sort((a, b) => rankModel(b) - rankModel(a));
      chosenModel = names[0] ?? "gemini-2.5-flash";
    } catch (e) {
      console.warn("Gemini model list failed:", (e as Error).message);
      chosenModel = "gemini-2.5-flash";
    }
    return chosenModel;
  })();
  return modelPromise;
}

export interface JsonCallOptions {
  /** OpenAPI-style schema for the JSON answer. */
  schema: Record<string, unknown>;
  temperature?: number;
  timeoutMs?: number;
  /** Same seed + same prompt gives a similar answer (Test Mode); not guaranteed by the API. */
  seed?: number;
  maxOutputTokens?: number;
}

/** One Gemini call that must return JSON matching `schema`. Returns null on any failure. */
export async function geminiJson<T>(system: string, prompt: string, opts: JsonCallOptions): Promise<T | null> {
  if (!geminiEnabled() || Date.now() < coolDownUntil) return null;
  const model = await geminiModel();
  if (!model) return null;
  const generationConfig: Record<string, unknown> = {
    responseMimeType: "application/json",
    responseSchema: opts.schema,
    temperature: opts.temperature ?? 0.2,
    maxOutputTokens: opts.maxOutputTokens ?? 8192,
  };
  if (opts.seed !== undefined) generationConfig.seed = opts.seed % 2147483647;
  // Thinking adds seconds of delay; these jobs don't need it (only 2.5 models accept a zero budget).
  if (/2\.5-flash/.test(model)) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig,
  };
  try {
    const res = await fetch(`${API}/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key() },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 20_000),
    });
    if (!res.ok) {
      const text = await res.text();
      if (res.status === 429) coolDownUntil = Date.now() + 60_000;
      throw new Error(`${res.status} ${text.slice(0, 240)}`);
    }
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    return JSON.parse(text) as T;
  } catch (e) {
    lastError.message = (e as Error).message;
    lastError.at = Date.now();
    console.warn(`Gemini (${model}) failed:`, lastError.message);
    return null;
  }
}
