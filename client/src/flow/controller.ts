import { io, type Socket } from "socket.io-client";
import {
  AREAS,
  areaById,
  type CallState,
  type ClientToServer,
  type Lang,
  type LocateResult,
  type NeedKind,
  type Origin,
  type RankedOption,
  type ServerToClient,
  type SwarmSummary,
  type TranscriptLine,
} from "@swarm/shared";
import { listenOnce, stopListening, sttSupported } from "../voice/stt";
import { cancelSpeech, speak, speakPhrase, isSpeaking } from "../voice/tts";
import { startBargeIn, stopBargeIn } from "../voice/bargeIn";
import { playChime, playDialBurst, playTick, setSoundsEnabled } from "../voice/sounds";
import { SAY, join, shown, summaryPhrase, type Phrase } from "../lib/phrases";

export type Phase = "idle" | "listening" | "askNeed" | "askMedicine" | "askArea" | "confirming" | "swarming" | "summary" | "holding" | "done";
type Ctx = "request" | "need" | "medicine" | "area" | "confirm" | "command" | "yesno" | "swarm";

export interface Understanding {
  need?: NeedKind;
  needDetail?: string;
  areaId?: string;
  placeText?: string;
  placeNative?: string;
  nearMe: boolean;
  ambulance: boolean;
  rejectedAreaId?: string;
  condition?: string;
  patientAge?: number;
  emergency: boolean;
  command?: "STOP" | "CALL_FIRST" | "CALL_NUMBER" | "DIRECTIONS" | "WIDER" | "SHARE" | "YES" | "NO" | "REPEAT";
  optionIndex?: number;
  lang: Lang;
  lowConfidence: boolean;
  areaGuesses: { id: string; name: string }[];
}

export interface Draft {
  need?: NeedKind;
  needDetail?: string;
  origin?: Origin;
  condition?: string;
  patientAge?: number;
}

export interface UIState {
  phase: Phase;
  micOn: boolean;
  speaking: boolean;
  /** Looking up a place name or GPS position. */
  locating: boolean;
  interim: string;
  userSaid: string;
  appSaid: string;
  /** Recogniser language chosen by the user. */
  chipLang: Lang;
  /** Language the app replies in. */
  lang: Lang;
  draft: Draft;
  areaButtons: { id: string; name: string }[];
  emergency: boolean;
  countdown: number;
  swarmId?: string;
  /** Where the called places came from: real OpenStreetMap data or built-in demo places. */
  source?: "osm" | "demo";
  calls: Record<string, CallState>;
  order: string[];
  summary?: SwarmSummary;
  holdTarget?: RankedOption;
  holdResult?: { kept: boolean | null; transcript: TranscriptLine[] };
  /** Road route (lat, lng points) to the place being shown. */
  route?: { placeId: string; points: [number, number][] };
  panel?: "directions" | "share";
  panelPlaceId?: string;
  question?: "wider" | "callNext" | "reserve";
  /** A "Maybe" place being called again. */
  recheckingId?: string;
  /** Private code that pairs this device with its own desk-mode phone(s). */
  deskCode: string;
  nextOption?: RankedOption;
  error?: "mic-blocked" | "unsupported" | "network" | "server";
  testMode: boolean;
  interruptByVoice: boolean;
  wide: boolean;
  listeningInId?: string;
  desksOnline: number;
  connected: boolean;
  sounds: boolean;
  /** Guided demo: scripted request, no microphone needed, auto "call the first one". */
  demo: boolean;
}

const initial = (): UIState => ({
  phase: "idle",
  micOn: false,
  speaking: false,
  locating: false,
  interim: "",
  userSaid: "",
  appSaid: "",
  chipLang: "en",
  lang: "en",
  draft: {},
  areaButtons: [],
  emergency: false,
  countdown: 0,
  calls: {},
  order: [],
  testMode: false,
  interruptByVoice: false,
  wide: false,
  desksOnline: 0,
  connected: false,
  sounds: true,
  demo: false,
  deskCode: deskCodeOnce(),
  error: sttSupported ? undefined : "unsupported",
});

/** A short private code for desk pairing, kept for this device so a desk link keeps working after reloads. */
function deskCodeOnce(): string {
  const make = () => Array.from({ length: 5 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
  try {
    const saved = localStorage.getItem("swarm-desk-code");
    if (saved && /^[A-Z0-9]{4,8}$/.test(saved)) return saved;
    const c = make();
    localStorage.setItem("swarm-desk-code", c);
    return c;
  } catch {
    return make();
  }
}

export const DEMO_REQUEST = "I need an ICU bed with a ventilator near Malleshwaram, my father had a heart attack";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function getPosition(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  });
}

export class Controller {
  state: UIState = initial();
  private listeners = new Set<() => void>();
  private socket: Socket<ServerToClient, ClientToServer>;
  private token = 0;
  private silenceCount = 0;
  private holdWaiter?: (r: { kept: boolean | null; transcript: TranscriptLine[] }) => void;
  private recheckWaiter?: (c: CallState | null) => void;
  private countdownTimer?: number;
  private lastPhrase?: Phrase;
  /** A place mentioned before we knew what was needed ("I need help near Jayanagar"). */
  private pendingPlace?: Pick<Understanding, "areaId" | "placeText" | "placeNative" | "nearMe">;

  constructor() {
    this.socket = io({ transports: ["websocket", "polling"] });
    this.socket.on("connect", () => {
      this.set({ connected: true });
      this.socket.emit("caller:hello", { deskCode: this.state.deskCode });
    });
    this.socket.on("disconnect", () => this.set({ connected: false }));
    this.socket.on("desks:online", ({ count }) => this.set({ desksOnline: count }));
    this.socket.on("swarm:started", ({ swarmId, calls, source }) => {
      const map: Record<string, CallState> = {};
      for (const c of calls) map[c.placeId] = c;
      this.set({ swarmId, source, calls: map, order: calls.map((c) => c.placeId) });
      playDialBurst();
    });
    this.socket.on("swarm:failed", () => {
      if (this.state.phase !== "swarming") return;
      this.set({ phase: "askArea", areaButtons: AREAS.map((a) => ({ id: a.id, name: a.name })) });
      void this.say(SAY.noPlaces).then(() => this.listen("area"));
    });
    this.socket.on("call:update", ({ swarmId, call }) => {
      if (swarmId !== this.state.swarmId) return;
      const before = this.state.calls[call.placeId]?.status;
      if (before !== call.status && ["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER"].includes(call.status)) playTick(call.status === "AVAILABLE");
      this.set({ calls: { ...this.state.calls, [call.placeId]: call } });
    });
    this.socket.on("swarm:firstBed", ({ swarmId }) => {
      if (swarmId !== this.state.swarmId || this.state.phase !== "swarming") return;
      playChime();
      void this.say(SAY.firstBed);
    });
    this.socket.on("swarm:done", (summary) => {
      if (summary.swarmId !== this.state.swarmId) return;
      void this.onSwarmDone(summary);
    });
    this.socket.on("hold:result", (r) => {
      if (r.swarmId === this.state.swarmId) this.holdWaiter?.(r);
    });
    this.socket.on("recheck:result", (r) => {
      if (r.swarmId === this.state.swarmId) this.recheckWaiter?.(r.call);
    });
  }

  // ---------- store plumbing ----------
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getState = () => this.state;
  private set(patch: Partial<UIState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  // ---------- voice primitives ----------
  /** Show the phrase in the user's language and speak it (native voice if the device has one). */
  private async say(ph: Phrase, opts: { slow?: boolean } = {}) {
    this.lastPhrase = ph;
    // While calls run, the mic listens for "stop"; pause it so it doesn't hear the app's own voice.
    if (this.state.phase === "swarming" && this.state.micOn) stopListening();
    this.set({ appSaid: shown(ph, this.state.lang), speaking: true });
    if (this.state.interruptByVoice) void startBargeIn(() => cancelSpeech());
    await speakPhrase(ph, this.state.lang, { rate: opts.slow ? 0.85 : 1.02 });
    stopBargeIn();
    this.set({ speaking: false });
  }

  private noMic() {
    return this.state.demo || this.state.error === "mic-blocked" || this.state.error === "unsupported";
  }

  /** Without a microphone, the confirm window still ends on time; other steps wait for typing or taps. */
  private async noMicFallback(ctx: Ctx, silenceMs: number, t: number) {
    if (ctx !== "confirm") return;
    await sleep(silenceMs);
    if (t === this.token && this.state.phase === "confirming") this.startSwarm();
  }

  private async listen(ctx: Ctx, silenceMs = 8000): Promise<void> {
    const t = this.token;
    if (this.noMic()) return this.noMicFallback(ctx, silenceMs, t);
    this.set({ micOn: true, interim: "" });
    try {
      const r = await listenOnce({ lang: this.state.chipLang, silenceMs, onInterim: (text) => this.set({ interim: text }) });
      if (t !== this.token) return;
      this.set({ micOn: false });
      if (!r) return this.onSilence(ctx);
      this.silenceCount = 0;
      this.set({ userSaid: r.text, interim: "" });
      await this.handle(r.text, r.confidence, ctx);
    } catch (e) {
      this.set({ micOn: false });
      const msg = (e as Error).message;
      this.set({ error: msg === "mic-blocked" ? "mic-blocked" : msg === "unsupported" ? "unsupported" : "network" });
      if (ctx === "confirm") return this.noMicFallback(ctx, silenceMs, t);
    }
  }

  private async post<T>(url: string, body: unknown): Promise<T | null> {
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error();
      if (this.state.error === "server") this.set({ error: undefined });
      return (await res.json()) as T;
    } catch {
      this.set({ error: "server" });
      return null;
    }
  }

  // ---------- public actions (buttons, mic) ----------
  micTap = () => {
    if (isSpeaking()) {
      cancelSpeech(); // tap while the app talks = interrupt
      return;
    }
    if (this.state.micOn) {
      stopListening();
      this.set({ micOn: false });
      return;
    }
    const ctx = this.ctxForPhase();
    if (this.state.phase === "idle" || this.state.phase === "done") this.set({ phase: "listening" });
    void this.listen(ctx);
  };

  /** Typed input runs the exact same flow as speech. */
  submitText = (text: string) => {
    if (!text.trim()) return;
    stopListening();
    cancelSpeech();
    this.set({ userSaid: text, micOn: false });
    if (this.state.phase === "idle" || this.state.phase === "done") this.set({ phase: "listening" });
    void this.handle(text, 1, this.ctxForPhase());
  };

  /**
   * Guided demo for judges: no microphone needed. A second voice "speaks" the request
   * (with live captions), Test Mode runs a repeatable search, then it reserves the best option.
   */
  runDemo = async () => {
    this.reset();
    this.set({ demo: true, testMode: true, phase: "listening", lang: "en" });
    const t = this.token;
    const words = DEMO_REQUEST.split(" ");
    const said = speak(DEMO_REQUEST, { variant: 1, pitch: 1.15, rate: 1.05 });
    for (let i = 1; i <= words.length; i++) {
      if (t !== this.token) return;
      this.set({ micOn: true, interim: words.slice(0, i).join(" ") });
      await sleep(230);
    }
    await said;
    if (t !== this.token) return;
    this.set({ micOn: false, interim: "", userSaid: DEMO_REQUEST });
    await this.handle(DEMO_REQUEST, 0.93, "request");
  };

  toggleSounds = () => {
    setSoundsEnabled(!this.state.sounds);
    this.set({ sounds: !this.state.sounds });
  };

  pickArea = (areaId: string) => {
    stopListening();
    cancelSpeech();
    const a = areaById(areaId);
    if (!a) return;
    this.set({ draft: { ...this.state.draft, origin: { lat: a.lat, lng: a.lng, label: a.name } }, areaButtons: [] });
    void this.confirm();
  };

  /** Tap a need button ("Oxygen", "Blood", ...). */
  pickNeed = (need: NeedKind) => {
    stopListening();
    cancelSpeech();
    this.set({ draft: { ...this.state.draft, need, needDetail: undefined } });
    if (need === "MEDICINE") {
      this.set({ phase: "askMedicine" });
      void this.say(SAY.whichMedicine).then(() => this.listen("medicine"));
      return;
    }
    const place = this.pendingPlace;
    this.pendingPlace = undefined;
    if (place && (place.areaId || place.placeText || place.nearMe)) return void this.locateAndConfirm(place);
    if (this.state.draft.origin) return void this.confirm();
    this.set({ phase: "askArea", areaButtons: [] });
    void this.say(SAY.whichArea).then(() => this.listen("area"));
  };

  useMyLocation = () => {
    stopListening();
    cancelSpeech();
    if (this.state.phase === "idle" || this.state.phase === "done") this.set({ phase: "listening" });
    void this.locateAndConfirm({ nearMe: true });
  };

  command = (cmd: NonNullable<Understanding["command"]>, optionIndex?: number) => {
    stopListening();
    cancelSpeech();
    void this.runCommand({ command: cmd, optionIndex });
  };

  setChipLang = (l: Lang) => {
    const wasListening = this.state.micOn;
    this.set({ chipLang: l, lang: l, appSaid: this.lastPhrase ? shown(this.lastPhrase, l) : "" });
    if (wasListening) {
      // Restart the recogniser in the new language straight away.
      const ctx = this.ctxForPhase();
      this.token++;
      stopListening();
      setTimeout(() => void this.listen(ctx, ctx === "confirm" ? 3000 : 8000), 200);
    }
  };
  toggleTestMode = () => this.set({ testMode: !this.state.testMode });
  toggleInterrupt = () => this.set({ interruptByVoice: !this.state.interruptByVoice });
  closePanel = () => this.set({ panel: undefined });
  dismissEmergency = () => this.set({ emergency: false });

  showDirections = (o: RankedOption) => {
    this.set({ panel: "directions", panelPlaceId: o.placeId });
    void this.fetchRoute(o);
  };

  reset = () => {
    this.token++;
    stopListening();
    cancelSpeech();
    clearInterval(this.countdownTimer);
    if (this.state.swarmId && this.state.phase === "swarming") this.socket.emit("swarm:stop", { swarmId: this.state.swarmId });
    const s = this.state;
    this.pendingPlace = undefined;
    const keep = { chipLang: s.chipLang, lang: s.chipLang, testMode: s.testMode, interruptByVoice: s.interruptByVoice, desksOnline: s.desksOnline, connected: s.connected, sounds: s.sounds, deskCode: s.deskCode };
    this.state = { ...initial(), ...keep };
    this.listeners.forEach((l) => l());
  };

  /** Hear one call read aloud, with two different voices. */
  listenIn = async (placeId: string) => {
    if (this.state.listeningInId === placeId) {
      cancelSpeech();
      this.set({ listeningInId: undefined });
      return;
    }
    stopListening();
    cancelSpeech();
    this.set({ listeningInId: placeId });
    for (const line of this.state.calls[placeId]?.transcript ?? []) {
      if (this.state.listeningInId !== placeId) return;
      if (line.speaker === "system") continue;
      await speak(line.text, { variant: line.speaker === "hospital" ? 1 : 0, pitch: line.speaker === "hospital" ? 1.25 : 0.95, rate: 1.05 });
    }
    if (this.state.listeningInId === placeId) this.set({ listeningInId: undefined });
  };

  // ---------- flow ----------
  private ctxForPhase(): Ctx {
    switch (this.state.phase) {
      case "askNeed":
        return "need";
      case "askMedicine":
        return "medicine";
      case "askArea":
        return "area";
      case "confirming":
        return "confirm";
      case "swarming":
        return "swarm";
      case "summary":
      case "holding":
        return this.state.question ? "yesno" : "command";
      default:
        return "request";
    }
  }

  private async onSilence(ctx: Ctx): Promise<void> {
    if (ctx === "confirm") return this.startSwarm(); // nobody objected within 3 seconds
    if (ctx === "swarm") return; // quiet during calls is fine
    this.silenceCount++;
    const prompt = ctx === "area" ? SAY.whichArea : ctx === "need" ? SAY.whatNeed : ctx === "medicine" ? SAY.whichMedicine : ctx === "command" ? SAY.nextPrompt : ctx === "yesno" ? null : SAY.hint;
    if (this.silenceCount === 1) {
      await this.say(join(SAY.repeatSlow, prompt ?? this.lastPhrase ?? SAY.hint), { slow: true });
      return this.listen(ctx);
    }
    this.silenceCount = 0;
    if (ctx === "area" && !this.state.areaButtons.length) this.set({ areaButtons: AREAS.map((a) => ({ id: a.id, name: a.name })) });
    await this.say(SAY.tapInstead);
  }

  private async handle(text: string, confidence: number, ctx: Ctx): Promise<void> {
    // Tell the server what we just asked, so a bare reply ("Malleshwaram", "amlodipine") is read correctly.
    const expect = ctx === "medicine" ? "medicine" : ctx === "need" || ctx === "request" ? undefined : "area";
    const u = await this.post<Understanding>("/api/understand", { text, confidence, expect });
    if (!u) return;
    if (u.lang !== "en") this.set({ lang: u.lang });
    if (u.emergency && !this.state.emergency) {
      this.set({ emergency: true });
      await this.say(SAY.emergency);
    } else if (u.ambulance) {
      // We don't dispatch ambulances: point to 108 at once, then keep helping.
      this.set({ emergency: true });
      await this.say(SAY.ambulance);
      if (!u.need && !u.areaId && !u.placeText && !u.nearMe && !this.state.draft.need) {
        this.set({ phase: "askNeed" });
        await this.say(SAY.whatNeed);
        return this.listen("need");
      }
    }
    if (u.command === "STOP" && (ctx === "swarm" || ctx === "confirm")) return this.stopSwarm(ctx);

    const saysPlace = Boolean(u.areaId || u.placeText || u.nearMe);
    switch (ctx) {
      case "request":
      case "need":
      case "medicine":
      case "area":
        return this.takeRequest(u);
      case "confirm":
        clearInterval(this.countdownTimer);
        if (u.command === "NO" && !saysPlace) {
          this.set({ phase: "askArea", countdown: 0 });
          await this.say(SAY.whatChange);
          return this.listen("area");
        }
        if (saysPlace || u.need) return this.takeRequest(u);
        return this.startSwarm();
      case "swarm":
        if (saysPlace || u.need) {
          // A correction mid-search: stop and search again.
          this.socket.emit("swarm:stop", { swarmId: this.state.swarmId! });
          return this.takeRequest(u);
        }
        return;
      case "command":
      case "yesno":
        if (!u.command && (saysPlace || u.need)) return this.takeRequest(u);
        return this.runCommand(u);
    }
  }

  private async takeRequest(input: Understanding): Promise<void> {
    let u = input;
    const d = this.state.draft;
    // Someone in distress with no specific need ("help, he collapsed"): an emergency room is the right first stop.
    if (!u.need && !d.need && u.emergency) u = { ...u, need: "ER" };
    const needChanged = u.need && u.need !== d.need;
    this.set({
      draft: {
        need: u.need ?? d.need,
        needDetail: needChanged ? u.needDetail : (u.needDetail ?? d.needDetail),
        origin: d.origin,
        condition: u.condition ?? d.condition,
        patientAge: u.patientAge ?? d.patientAge,
      },
    });
    // Couldn't hear clearly and nothing useful came through: ask to repeat, don't guess.
    if (u.lowConfidence && !u.need && !u.areaId && !u.placeText && !u.nearMe && !u.command) {
      await this.say(SAY.noisyAgain);
      return this.listen(this.ctxForPhase());
    }
    // Vague request ("I need help"): ask what is needed instead of guessing. Keep any place they gave.
    if (!this.state.draft.need) {
      if (u.areaId || u.placeText || u.nearMe) this.pendingPlace = { areaId: u.areaId, placeText: u.placeText, placeNative: u.placeNative, nearMe: u.nearMe };
      this.set({ phase: "askNeed" });
      await this.say(SAY.whatNeed);
      return this.listen("need");
    }
    // "Medicine" without a name: ask which one (keep the place for after).
    if (this.state.draft.need === "MEDICINE" && !this.state.draft.needDetail) {
      if (u.areaId || u.placeText || u.nearMe) this.pendingPlace = { areaId: u.areaId, placeText: u.placeText, placeNative: u.placeNative, nearMe: u.nearMe };
      this.set({ phase: "askMedicine" });
      await this.say(SAY.whichMedicine);
      return this.listen("medicine");
    }
    const place = u.areaId || u.placeText || u.nearMe ? u : this.pendingPlace;
    this.pendingPlace = undefined;
    if (u.lowConfidence && !u.placeText && !u.areaId) {
      this.set({ phase: "askArea", areaButtons: u.areaGuesses.slice(0, 3) });
      await this.say(SAY.noisy);
      return this.listen("area");
    }
    if (place && (place.areaId || place.placeText || place.nearMe)) return this.locateAndConfirm(place);
    if (this.state.draft.origin && !u.rejectedAreaId) return this.confirm();
    this.set({ phase: "askArea", areaButtons: [] });
    await this.say(SAY.whichArea);
    return this.listen("area");
  }

  /** Turn "near me" / a known area / any place name into map coordinates, then confirm. */
  private async locateAndConfirm(u: Pick<Understanding, "areaId" | "placeText" | "nearMe"> & { placeNative?: string }): Promise<void> {
    const t = ++this.token;
    this.set({ locating: true });
    let body: Record<string, unknown>;
    if (u.nearMe) {
      void this.say(SAY.locating);
      const pos = await getPosition();
      if (!pos) {
        this.set({ locating: false, phase: "askArea", areaButtons: [] });
        await this.say(SAY.locationOff);
        return this.listen("area");
      }
      body = pos;
    } else if (u.areaId) {
      body = { areaId: u.areaId };
    } else {
      void this.say(SAY.finding(u.placeText!));
      body = { text: u.placeText, native: u.placeNative };
    }
    const r = await this.post<LocateResult>("/api/locate", body);
    if (t !== this.token) return;
    this.set({ locating: false });
    if (!r?.origin) {
      this.set({ phase: "askArea", areaButtons: r?.suggestions ?? [] });
      await this.say(SAY.notFound(u.placeText ?? ""));
      return this.listen("area");
    }
    this.set({ draft: { ...this.state.draft, origin: r.origin }, areaButtons: [] });
    return this.confirm();
  }

  private async confirm(): Promise<void> {
    const t = ++this.token;
    const d = this.state.draft;
    const need = d.need!;
    this.set({ phase: "confirming", draft: { ...d, need }, wide: false, swarmId: undefined, source: undefined, calls: {}, order: [], summary: undefined, holdResult: undefined, holdTarget: undefined, route: undefined, question: undefined });
    await this.say(SAY.confirm(need, d.needDetail, d.origin!.label));
    if (t !== this.token) return;
    // 3 seconds to say "stop" or correct it.
    this.set({ countdown: 3 });
    clearInterval(this.countdownTimer);
    this.countdownTimer = window.setInterval(() => {
      const c = this.state.countdown - 1;
      this.set({ countdown: Math.max(0, c) });
      if (c <= 0) clearInterval(this.countdownTimer);
    }, 1000);
    await this.listen("confirm", 3000);
  }

  private startSwarm(wide = false) {
    if (this.state.phase === "swarming") return;
    clearInterval(this.countdownTimer);
    const d = this.state.draft;
    if (!d.origin) return;
    if (!d.need) return;
    this.set({ phase: "swarming", countdown: 0, wide, summary: undefined, question: undefined, route: undefined, calls: {}, order: [] });
    this.socket.emit("swarm:start", {
      need: d.need,
      needDetail: d.needDetail,
      origin: d.origin,
      condition: d.condition,
      patientAge: d.patientAge,
      lang: this.state.lang,
      wide,
      seed: this.state.testMode ? 20261130 : undefined,
      deskCode: this.state.deskCode,
      demo: this.state.demo,
    });
    void this.swarmListenLoop();
  }

  /** While calls run, keep listening for "stop" (pausing while the app speaks). */
  private async swarmListenLoop() {
    const t = this.token;
    await sleep(1200);
    while (this.state.phase === "swarming" && t === this.token && !this.noMic()) {
      if (isSpeaking() || this.state.listeningInId) {
        await sleep(400);
        continue;
      }
      await this.listen("swarm", 10_000);
    }
  }

  private async stopSwarm(ctx: Ctx): Promise<void> {
    clearInterval(this.countdownTimer);
    if (ctx === "swarm" && this.state.swarmId) this.socket.emit("swarm:stop", { swarmId: this.state.swarmId });
    this.token++;
    stopListening();
    this.set({ phase: "done", countdown: 0 });
    await this.say(ctx === "swarm" ? SAY.stopped : SAY.cancelled);
  }

  private optionSpeech(options: RankedOption[]) {
    return options.map((o) => ({ name: o.place.name, area: o.place.area, km: o.distanceKm, min: o.etaMin, status: o.status, contact: o.contact, timeHint: o.timeHint, note: o.note }));
  }

  /** Real road route from the search point to a place, for the map. */
  private async fetchRoute(o: RankedOption) {
    const from = this.state.draft.origin;
    if (!from || this.state.route?.placeId === o.placeId) return;
    try {
      const q = new URLSearchParams({ fromLat: String(from.lat), fromLng: String(from.lng), toLat: String(o.place.lat), toLng: String(o.place.lng) });
      const res = await fetch(`/api/route?${q}`);
      const { points } = (await res.json()) as { points: [number, number][] | null };
      if (points?.length) this.set({ route: { placeId: o.placeId, points } });
    } catch {
      /* the map falls back to a straight line */
    }
  }

  private async onSwarmDone(summary: SwarmSummary): Promise<void> {
    this.token++;
    stopListening();
    const wasStopped = this.state.phase !== "swarming";
    this.set({ summary, phase: wasStopped ? this.state.phase : "summary" });
    if (wasStopped) return;
    if (summary.options[0]) void this.fetchRoute(summary.options[0]);
    await this.say(summaryPhrase(this.optionSpeech(summary.options)));
    if (this.state.demo) {
      // Guided demo: act as if the user said "call the first one" (or "search a bigger area").
      const best = summary.options.find((o) => o.status === "AVAILABLE");
      await sleep(900);
      if (best) return this.hold(best);
      this.set({ demo: false });
      return this.searchWider();
    }
    if (!summary.options.length) {
      this.set({ question: "wider" });
      return this.listen("yesno");
    }
    await this.say(SAY.nextPrompt);
    return this.listen("command");
  }

  private async runCommand(u: Pick<Understanding, "command" | "optionIndex">): Promise<void> {
    const s = this.state;
    const options = s.summary?.options ?? [];
    switch (u.command) {
      case "YES":
        if (s.question === "reserve" && s.nextOption) return this.hold(s.nextOption);
        if (s.question === "wider") return this.searchWider();
        if (s.question === "callNext" && s.nextOption) return this.hold(s.nextOption);
        if (options[0]) return this.hold(options[0]);
        return;
      case "NO":
      case "STOP":
        this.set({ question: undefined, phase: "done" });
        return;
      case "CALL_FIRST":
      case "CALL_NUMBER": {
        const o = options[u.optionIndex ?? 0] ?? options[0];
        if (o) return o.status === "AVAILABLE" ? this.hold(o) : this.recheck(o);
        return;
      }
      case "WIDER":
        return this.searchWider();
      case "DIRECTIONS": {
        const target = s.holdTarget ?? options.find((o) => o.status === "AVAILABLE") ?? options[0];
        if (!target) return;
        this.showDirections(target);
        await this.say(SAY.directions);
        return this.listen("command");
      }
      case "SHARE":
        this.set({ panel: "share" });
        await this.say(SAY.sharing);
        return;
      case "REPEAT":
        if (s.summary) {
          await this.say(summaryPhrase(this.optionSpeech(s.summary.options)), { slow: true });
          return this.listen("command");
        }
        return;
      default:
        await this.say(SAY.nextPrompt, { slow: true });
        return this.listen(s.question ? "yesno" : "command");
    }
  }

  /** Public: the "Call again" button on a Maybe result. */
  callAgain = (o: RankedOption) => {
    stopListening();
    cancelSpeech();
    void (o.status === "AVAILABLE" ? this.hold(o) : this.recheck(o));
  };

  /** Call a "Maybe" place again and ask if it is available now. */
  private async recheck(option: RankedOption): Promise<void> {
    const name = option.place.name;
    this.set({ phase: "holding", recheckingId: option.placeId, question: undefined });
    await this.say(SAY.rechecking(name));
    const call = await new Promise<CallState | null>((resolve) => {
      this.recheckWaiter = resolve;
      this.socket.emit("recheck:request", { swarmId: this.state.swarmId!, placeId: option.placeId });
      setTimeout(() => resolve(null), 45_000);
    });
    this.recheckWaiter = undefined;
    this.set({ recheckingId: undefined, phase: "summary" });
    if (!call) {
      await this.say(SAY.unconfirmed);
      return this.listen("command");
    }
    const updated: RankedOption = { ...option, status: call.status, note: call.note, timeHint: call.timeHint, contact: call.contact ?? option.contact };
    const options = (this.state.summary?.options ?? []).map((o) => (o.placeId === option.placeId ? updated : o));
    this.set({ calls: { ...this.state.calls, [call.placeId]: call }, summary: this.state.summary ? { ...this.state.summary, options } : undefined });
    if (call.status === "AVAILABLE") {
      this.set({ question: "reserve", nextOption: updated });
      await this.say(SAY.nowAvailable(name));
      return this.listen("yesno");
    }
    await this.say(call.status === "FULL" ? SAY.nowFull(name) : SAY.stillMaybe(name));
    return this.listen("command");
  }

  private async searchWider(): Promise<void> {
    this.set({ question: undefined, wide: true });
    this.token++;
    this.startSwarm(true);
  }

  private async hold(option: RankedOption): Promise<void> {
    const name = option.place.name;
    this.set({ phase: "holding", holdTarget: option, holdResult: undefined, question: undefined });
    void this.fetchRoute(option);
    await this.say(SAY.holding(name));
    const result = await new Promise<{ kept: boolean | null; transcript: TranscriptLine[] }>((resolve) => {
      this.holdWaiter = resolve;
      this.socket.emit("hold:request", { swarmId: this.state.swarmId!, placeId: option.placeId });
      // Never hang: if nothing comes back, treat it as "couldn't confirm".
      setTimeout(() => resolve({ kept: null, transcript: [] }), 45_000);
    });
    this.holdWaiter = undefined;
    const fresh = this.state.calls[option.placeId];
    if (fresh) this.set({ calls: { ...this.state.calls, [option.placeId]: { ...fresh, transcript: [...fresh.transcript, ...result.transcript] } } });
    this.set({ holdResult: { kept: result.kept, transcript: result.transcript } });
    if (result.kept) {
      this.set({ phase: "done", panel: "directions", panelPlaceId: option.placeId, demo: false });
      await this.say(SAY.kept(name, option.contact));
      return;
    }
    if (result.kept === false) {
      const options = this.state.summary?.options ?? [];
      const next = options.find((o) => o.placeId !== option.placeId && o.status === "AVAILABLE") ?? options.find((o) => o.placeId !== option.placeId);
      this.set({ question: next ? "callNext" : "wider", nextOption: next, phase: "summary" });
      await this.say(SAY.gone(next?.place.name));
      if (this.state.demo) {
        await sleep(700);
        if (next) return this.hold(next);
        this.set({ demo: false });
        return this.searchWider();
      }
      return this.listen("yesno");
    }
    this.set({ phase: "done", demo: false });
    await this.say(SAY.unconfirmed);
  }
}

export const controller = new Controller();
