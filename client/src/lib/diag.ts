/** Sends a voice-flow step to the server for debugging phones (step names and counts only, never words). */
export function diag(event: string) {
  try {
    const ua = /Android|iPhone|iPad/.test(navigator.userAgent) ? "phone" : "desktop";
    navigator.sendBeacon?.("/api/diag", `${ua} ${event}`.slice(0, 300));
  } catch {
    /* never let debugging break the app */
  }
}
