import type { ServerConfig } from "@swarm/shared";

// What the server can do (Sarvam speech, Gemini), fetched once.
let cfg: Promise<ServerConfig> | null = null;

export function getConfig(): Promise<ServerConfig> {
  cfg ??= fetch("/api/config")
    .then((r) => (r.ok ? (r.json() as Promise<ServerConfig>) : { sarvam: false, gemini: false }))
    .catch(() => ({ sarvam: false, gemini: false }));
  return cfg;
}
