import { io, type Socket } from "socket.io-client";
import {
  AREAS,
  areaById,
  type CallState,
  type ClientToServer,
  type Lang,
  type NeedKind,
  type Origin,
  type RankedOption,
  type ServerConfig,
  type ServerToClient,
  type SwarmEngine,
  type SwarmSummary,
  type TranscriptLine,
} from "@swarm/shared";
import { listenOnce, stopListening, sttSupported } from "../voice/stt";
import { cancelSpeech, speak, speakPhrase, isSpeaking } from "../voice/tts";
import { startBargeIn, stopBargeIn } from "../voice/bargeIn";
import { playChime, playDialBurst, playTick, setSoundsEnabled } from "../voice/sounds";
import { getConfig } from "../lib/config";
import { SAY, join, shown, summaryPhrase, type Phrase } from "../lib/phrases";

export type Phase = "idle" | "listening" | "askArea" | "confirming" | "swarming" | "summary" | "holding" | "done";
type Ctx = "request" | "area" | "confirm" | "command" | "yesno" | "swarm";

/** What the server understood from one utterance (mirrors server/src/nlu/extract.ts). */
export interface Understanding {
  need?: NeedKind;
  areaId?: string;
  unknownPlace?: string;
  nearMe: boolean;
  rejectedAreaId?: string;
  condition?: string;
  patientAge?: number;
  emergency: boolean;
  command?: "STOP" | "CALL_FIRST" | "CALL_NUMBER" | "DIRECTIONS" | "WIDER" | "YES" | "NO" | "REPEAT";
  optionIndex?: number;
  lang: Lang;
  lowConfidence: boolean;
  areaGuesses: { id: string; name: string }[];
}

export interface Draft {
  need?: NeedKind;
  origin?: Origin;
  condition?: string;
  patientAge?: number;
}

export interface UIState {
  phase: Phase;
  micOn: boolean;
  speaking: boolean;
  locating: boolean;
  interim: string;
  userSaid: string;
  appSaid: string;
  /** Interface language chosen with EN / हिं / ಕ. */
  chipLang: Lang;
  /** Language the app replies in: the one the user mostly used. */
  lang: Lang;
  draft: Draft;
  /** Tap buttons for the area step; "guess" = top-3 guesses after a noisy answer. */
  areaButtons: { id: string; name: string }[];
  areaButtonsKind: "all" | "guess";
  emergency: boolean;
  countdown: number;
  swarmId?: string;
  engine?: SwarmEngine;
  calls: Record<string, CallState>;
  order: string[];
  summary?: SwarmSummary;
  preparedAt?: number;
  holdTarget?: RankedOption;
  holdResult?: { kept: boolean | null };
  route?: { placeId: string; points: [number, number][] };
  panelPlaceId?: string;
  question?: "wider" | "callNext";
  nextOption?: RankedOption;
  error?: "mic-blocked" | "unsupported" | "network" | "server";
  /** Silence twice: point at the tap buttons. */
  tapHint: boolean;
  testMode: boolean;
  interruptByVoice: boolean;
  wide: boolean;
  listeningInId?: string;
  desksOnline: number;
  connected: boolean;
  sounds: boolean;
  /** Guided demo: scripted request, no microphone needed, auto "call the first one". */
  demo: boolean;
  config: ServerConfig;
  /** How the last utterance was transcribed. */
  heardVia?: "sarvam" | "browser" | "typed";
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
  areaButtonsKind: "all",
  emergency: false,
  countdown: 0,
  calls: {},
  order: [],
  tapHint: false,
  testMode: false,
  interruptByVoice: true,
  wide: false,
  desksOnline: 0,
  connected: false,
  sounds: true,
  demo: false,
  config: { sarvam: false, gemini: false },
  error: sttSupported ? undefined : "unsupported",
});

/** The brief's own example request. */
export const DEMO_REQUEST = "I need an ICU bed with a ventilator near Whitefield, my father had a heart attack";
/** Test Mode seed: from Whitefield it plays the brief's example (Sunrise has a bed, Lakeview maybe later). */
export const TEST_SEED = 20262995;

const ALL_AREAS = AREAS.map((a) => ({ id: a.id, name: a.name }));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const HI_WORDS = /\b(hai|nahi|haan|ji|kijiye|boliye|abhi|ghante|chahiye|kya|aap|hoon|raha|wala|liye|theek|rakh)\b/i;
const KN_WORDS = /\b(ide|illa|haudu|banni|heli|sari|beku|eega|ideya|maadi|swalpa|idaare|avarannu|nimisha|aamele)\b/i;
const lineLang = (text: string): Lang => (/[ಀ-೿]/.test(text) || (KN_WORDS.exec(text)?.length ?? 0) > 0 ? "kn" : /[ऀ-ॿ]/.test(text) || HI_WORDS.test(text) ? "hi" : "en");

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
  private holdWaiter?: (r: { kept: boolean | null; note?: string; transcript: TranscriptLine[] }) => void;
  private countdownTimer?: number;
  private lastPhrase?: Phrase;
  private lastCtx: Ctx = "request";

  constructor() {
    this.socket = io({ transports: ["websocket", "polling"] });
    void getConfig().then((config) => this.set({ config }));
    this.socket.on("connect", () => this.set({ connected: true }));
    this.socket.on("disconnect", () => this.set({ connected: false }));
    this.socket.on("desks:online", ({ count }) => this.set({ desksOnline: count }));
    this.socket.on("swarm:started", ({ swarmId, calls, engine }) => {
      const map: Record<string, CallState> = {};
      for (const c of calls) map[c.placeId] = c;
      this.set({ swarmId, engine, calls: map, order: calls.map((c) => c.placeId) });
      playDialBurst();
    });
    this.socket.on("swarm:failed", ({ reason }) => {
      if (this.state.phase !== "swarming") return;
      if (reason === "busy") {
        this.set({ phase: "done" });
        void this.say(SAY.busy);
        return;
      }
      this.set({ phase: "summary", question: "wider", summary: { swarmId: "", options: [], replied: 0, total: 0, timedOut: false } });
      void this.say(SAY.noPlaces).then(() => this.listen("yesno"));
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
  /**
   * Show the phrase and speak it in the user's language. The mic stops while the app talks (so it
   * never hears itself), and barge-in listens for the user cutting in. Returns true if interrupted.
   */
  private async say(ph: Phrase, opts: { slow?: boolean } = {}): Promise<boolean> {
    this.lastPhrase = ph;
    stopListening();
    this.set({ appSaid: shown(ph, this.state.lang), speaking: true, micOn: false });
    let interrupted = false;
    if (this.state.interruptByVoice && !this.noMic()) {
      void startBargeIn(() => {
        interrupted = true;
        cancelSpeech();
      });
    }
    await speakPhrase(ph, this.state.lang, { rate: opts.slow ? 0.85 : 1 });
    stopBargeIn();
    this.set({ speaking: false });
    return interrupted;
  }

  /** After a closing line: if the user talked over it, listen to what they said. */
  private async sayLast(ph: Phrase) {
    const interrupted = await this.say(ph);
    if (interrupted) return this.listen(this.ctxForPhase());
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
    this.lastCtx = ctx;
    if (this.noMic()) return this.noMicFallback(ctx, silenceMs, t);
    this.set({ micOn: true, interim: "" });
    try {
      const r = await listenOnce({ lang: this.state.chipLang, silenceMs, onInterim: (text) => this.set({ interim: text }) });
      if (t !== this.token) return;
      this.set({ micOn: false });
      if (!r) return this.onSilence(ctx);
      this.silenceCount = 0;
      this.set({ userSaid: r.text, interim: "", heardVia: r.via, tapHint: false });
      await this.handle(r.text, r.confidence, ctx, r.lang);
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
      // tap while the app talks = interrupt, then listen
      cancelSpeech();
      stopBargeIn();
      this.set({ speaking: false });
      void this.listen(this.ctxForPhase());
      return;
    }
    if (this.state.micOn) {
      stopListening();
      this.set({ micOn: false });
      return;
    }
    if (this.state.phase === "idle" || this.state.phase === "done") this.set({ phase: "listening" });
    void this.listen(this.ctxForPhase());
  };

  /** Typed input runs the exact same flow as speech. */
  submitText = (text: string) => {
    if (!text.trim()) return;
    stopListening();
    cancelSpeech();
    this.set({ userSaid: text, micOn: false, heardVia: "typed", tapHint: false });
    if (this.state.phase === "idle" || this.state.phase === "done") this.set({ phase: "listening" });
    void this.handle(text, 1, this.ctxForPhase());
  };

  /**
   * Guided demo for judges: no microphone needed. A second voice "speaks" the brief's example request
   * (with live captions), Test Mode runs a repeatable search, then it keeps the best bed.
   */
  runDemo = async () => {
    this.reset();
    this.set({ demo: true, testMode: true, phase: "listening", lang: "en" });
    const t = this.token;
    const words = DEMO_REQUEST.split(" ");
    const said = speak(DEMO_REQUEST, { role: "desk", lang: "en" });
    for (let i = 1; i <= words.length; i++) {
      if (t !== this.token) return;
      this.set({ micOn: true, interim: words.slice(0, i).join(" ") });
      await sleep(230);
    }
    await said;
    if (t !== this.token) return;
    this.set({ micOn: false, interim: "", userSaid: DEMO_REQUEST, heardVia: "typed" });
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
    this.set({ draft: { ...this.state.draft, origin: { lat: a.lat, lng: a.lng, label: a.name, areaId: a.id } }, areaButtons: [], tapHint: false });
    void this.confirm();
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

  /** Call a specific option (a row's Call button). */
  callOption = (o: RankedOption) => {
    stopListening();
    cancelSpeech();
    void this.hold(o);
  };

  stopTap = () => {
    stopListening();
    cancelSpeech();
    void this.stopSwarm(this.state.phase === "swarming" ? "swarm" : "confirm");
  };

  changeArea = () => {
    stopListening();
    cancelSpeech();
    clearInterval(this.countdownTimer);
    this.token++;
    this.set({ phase: "askArea", countdown: 0, areaButtons: ALL_AREAS, areaButtonsKind: "all" });
    void this.say(SAY.whatChange).then(() => this.listen("area"));
  };

  setChipLang = (l: Lang) => this.set({ chipLang: l, lang: l, appSaid: this.lastPhrase ? shown(this.lastPhrase, l) : "" });
  toggleTestMode = () => this.set({ testMode: !this.state.testMode });
  toggleInterrupt = () => this.set({ interruptByVoice: !this.state.interruptByVoice });
  closePanel = () => this.set({ panelPlaceId: undefined });
  dismissEmergency = () => this.set({ emergency: false });

  showDirections = (o: { placeId: string; place: RankedOption["place"] }) => {
    this.set({ panelPlaceId: o.placeId });
    void this.fetchRoute(o);
  };

  reset = () => {
    this.token++;
    stopListening();
    cancelSpeech();
    stopBargeIn();
    clearInterval(this.countdownTimer);
    if (this.state.swarmId && this.state.phase === "swarming") this.socket.emit("swarm:stop", { swarmId: this.state.swarmId });
    const s = this.state;
    const keep = {
      chipLang: s.chipLang,
      lang: s.chipLang,
      testMode: s.testMode,
      interruptByVoice: s.interruptByVoice,
      desksOnline: s.desksOnline,
      connected: s.connected,
      sounds: s.sounds,
      config: s.config,
      error: s.error === "server" || s.error === "network" ? undefined : s.error,
    };
    this.state = { ...initial(), ...keep };
    this.listeners.forEach((l) => l());
  };

  /** Hear one call read aloud: the calling agent and the front desk in two different voices. */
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
      await speak(line.text.replace(/…/g, ", "), { role: line.speaker === "hospital" ? "desk" : "agent", lang: lineLang(line.text) });
    }
    if (this.state.listeningInId === placeId) this.set({ listeningInId: undefined });
  };

  // ---------- flow ----------
  private ctxForPhase(): Ctx {
    switch (this.state.phase) {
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
    // 8 seconds of silence: repeat once, slowly. Then tap buttons.
    if (this.silenceCount === 1) {
      const prompt = ctx === "area" ? SAY.whichArea : ctx === "command" ? SAY.nextPrompt : ctx === "yesno" ? (this.lastPhrase ?? SAY.hint) : SAY.hint;
      await this.say(join(SAY.repeatSlow, prompt), { slow: true });
      return this.listen(ctx);
    }
    this.silenceCount = 0;
    if (ctx === "request" || ctx === "area") this.set({ phase: "askArea", areaButtons: ALL_AREAS, areaButtonsKind: "all" });
    this.set({ tapHint: true });
    await this.say(SAY.tapInstead);
  }

  private async handle(text: string, confidence: number, ctx: Ctx, heardLang?: Lang): Promise<void> {
    const u = await this.post<Understanding>("/api/understand", { text, confidence, ctx });
    if (!u) return;
    // Reply in the language the user mostly used (a one-word answer doesn't switch it).
    const lang = heardLang && heardLang !== "en" ? heardLang : u.lang;
    if (text.trim().split(/\s+/).length >= 3 || lang !== "en") this.set({ lang });

    if (u.emergency && !this.state.emergency) {
      this.set({ emergency: true });
      await this.say(SAY.emergency);
    }
    if (u.command === "STOP" && (ctx === "swarm" || ctx === "confirm")) return this.stopSwarm(ctx);

    // Below 0.6 confidence: never guess.
    if (u.lowConfidence) {
      if (ctx === "swarm") return;
      if (ctx === "command" || ctx === "yesno") {
        await this.say(SAY.noisyCommand);
        return this.listen(ctx);
      }
      clearInterval(this.countdownTimer);
      this.token++;
      this.set({ phase: "askArea", countdown: 0, areaButtons: u.areaGuesses.length ? u.areaGuesses.slice(0, 3) : ALL_AREAS, areaButtonsKind: u.areaGuesses.length ? "guess" : "all" });
      await this.say(SAY.noisy);
      return this.listen("area");
    }

    const d = this.state.draft;
    switch (ctx) {
      case "request":
      case "area":
        return this.takeRequest(u);
      case "confirm":
        clearInterval(this.countdownTimer);
        if ((u.command === "NO" || u.rejectedAreaId) && !u.areaId && !u.nearMe) {
          this.token++;
          this.set({ phase: "askArea", countdown: 0, areaButtons: ALL_AREAS.filter((a) => a.id !== u.rejectedAreaId), areaButtonsKind: "all" });
          await this.say(SAY.whatChange);
          return this.listen("area");
        }
        if (u.areaId || u.nearMe || u.unknownPlace || (u.need && u.need !== d.need)) return this.takeRequest(u);
        return this.startSwarm();
      case "swarm": {
        // Only a real correction restarts the search: a new area or a different bed type.
        const newArea = u.areaId && u.areaId !== d.origin?.areaId;
        const newNeed = u.need && u.need !== d.need;
        if (newArea || newNeed) {
          this.socket.emit("swarm:stop", { swarmId: this.state.swarmId! });
          this.token++;
          return this.takeRequest(u);
        }
        return;
      }
      case "command":
      case "yesno":
        if (!u.command && (u.areaId || u.need || u.nearMe)) return this.takeRequest(u);
        return this.runCommand(u);
    }
  }

  private async takeRequest(u: Understanding): Promise<void> {
    const d = this.state.draft;
    this.set({
      draft: { need: u.need ?? d.need, origin: d.origin, condition: u.condition ?? d.condition, patientAge: u.patientAge ?? d.patientAge },
      question: undefined,
    });
    if (u.areaId || u.nearMe) return this.locateAndConfirm(u);
    if (u.unknownPlace) {
      // Not one of the eight areas: show the area list.
      this.token++;
      this.set({ phase: "askArea", areaButtons: ALL_AREAS, areaButtonsKind: "all" });
      await this.say(SAY.unknownArea(u.unknownPlace));
      return this.listen("area");
    }
    if (this.state.draft.origin && !u.rejectedAreaId) return this.confirm();
    this.token++;
    this.set({
      phase: "askArea",
      draft: { ...this.state.draft, origin: u.rejectedAreaId ? undefined : this.state.draft.origin },
      areaButtons: ALL_AREAS.filter((a) => a.id !== u.rejectedAreaId),
      areaButtonsKind: "all",
    });
    await this.say(SAY.whichArea);
    return this.listen("area");
  }

  /** A known area or the phone's GPS position becomes the search point, then confirm. */
  private async locateAndConfirm(u: Pick<Understanding, "areaId" | "nearMe">): Promise<void> {
    const t = ++this.token;
    let body: Record<string, unknown>;
    if (u.areaId) body = { areaId: u.areaId };
    else {
      this.set({ locating: true });
      void this.say(SAY.locating);
      const pos = await getPosition();
      if (t !== this.token) return;
      if (!pos) {
        this.set({ locating: false, phase: "askArea", areaButtons: ALL_AREAS, areaButtonsKind: "all" });
        await this.say(SAY.locationOff);
        return this.listen("area");
      }
      body = pos;
    }
    const r = await this.post<{ origin: Origin | null }>("/api/locate", body);
    if (t !== this.token) return;
    this.set({ locating: false });
    if (!r?.origin) {
      this.set({ phase: "askArea", areaButtons: ALL_AREAS, areaButtonsKind: "all" });
      await this.say(SAY.pickArea);
      return this.listen("area");
    }
    this.set({ draft: { ...this.state.draft, origin: r.origin }, areaButtons: [] });
    return this.confirm();
  }

  /** Read back bed type and area, then 3 seconds to say "stop" or correct it. */
  private async confirm(): Promise<void> {
    const t = ++this.token;
    const d = this.state.draft;
    const need = d.need ?? "ICU";
    this.set({
      phase: "confirming",
      draft: { ...d, need },
      wide: false,
      swarmId: undefined,
      engine: undefined,
      calls: {},
      order: [],
      summary: undefined,
      preparedAt: undefined,
      holdResult: undefined,
      holdTarget: undefined,
      route: undefined,
      question: undefined,
      tapHint: false,
    });
    const area = d.origin!.areaId ? (areaById(d.origin!.areaId)?.name ?? d.origin!.label) : d.origin!.label;
    const interrupted = await this.say(SAY.confirm(need, area));
    if (t !== this.token) return;
    this.set({ countdown: 3 });
    clearInterval(this.countdownTimer);
    this.countdownTimer = window.setInterval(() => {
      const c = this.state.countdown - 1;
      this.set({ countdown: Math.max(0, c) });
      if (c <= 0) clearInterval(this.countdownTimer);
    }, 1000);
    await this.listen("confirm", interrupted ? 6000 : 3000);
  }

  private startSwarm(wide = false) {
    if (this.state.phase === "swarming") return;
    clearInterval(this.countdownTimer);
    const d = this.state.draft;
    if (!d.origin) return;
    this.token++;
    this.set({ phase: "swarming", countdown: 0, wide, summary: undefined, preparedAt: undefined, question: undefined, route: undefined, calls: {}, order: [], engine: undefined, holdTarget: undefined, holdResult: undefined });
    this.socket.emit("swarm:start", {
      need: d.need ?? "ICU",
      origin: d.origin,
      condition: d.condition,
      patientAge: d.patientAge,
      lang: this.state.lang,
      wide,
      seed: this.state.testMode ? TEST_SEED : undefined,
    });
    void this.swarmListenLoop();
  }

  /** While calls run, keep listening for "stop" or a correction (never while the app speaks). */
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
    await this.sayLast(ctx === "swarm" ? SAY.stopped : SAY.cancelled);
  }

  private optionSpeech(options: RankedOption[]) {
    return options.map((o) => ({
      short: o.place.short,
      area: o.place.area,
      km: o.distanceKm,
      status: o.status,
      contact: o.contact,
      hours: Number(o.timeHint?.match(/\d+/)?.[0] ?? 0) || undefined,
      note: o.note,
    }));
  }

  /** Road route from the search point to a hospital, for the map. */
  private async fetchRoute(o: { placeId: string; place: RankedOption["place"] }) {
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
    this.set({ summary, preparedAt: Date.now(), phase: wasStopped ? this.state.phase : "summary" });
    if (wasStopped) return;
    const need = this.state.draft.need ?? "ICU";
    if (summary.options[0]) void this.fetchRoute(summary.options[0]);
    const spoken = summaryPhrase(this.optionSpeech(summary.options), need);
    await this.say(summary.timedOut ? join(SAY.timedOut, spoken) : spoken);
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
    const interrupted = await this.say(SAY.nextPrompt);
    return this.listen("command", interrupted ? 8000 : 8000);
  }

  private async runCommand(u: Pick<Understanding, "command" | "optionIndex">): Promise<void> {
    const s = this.state;
    const options = s.summary?.options ?? [];
    switch (u.command) {
      case "YES":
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
        if (o) return this.hold(o);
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
      case "REPEAT":
        if (s.summary) {
          await this.say(summaryPhrase(this.optionSpeech(s.summary.options), s.draft.need ?? "ICU"), { slow: true });
          return this.listen("command");
        }
        return;
      default:
        await this.say(SAY.nextPrompt, { slow: true });
        return this.listen(s.question ? "yesno" : "command");
    }
  }

  private async searchWider(): Promise<void> {
    this.set({ question: undefined, wide: true });
    this.startSwarm(true);
  }

  /** "Call the first one": call that hospital again and ask them to keep the bed. */
  private async hold(option: RankedOption): Promise<void> {
    const name = option.place.short;
    this.token++;
    this.set({ phase: "holding", holdTarget: option, holdResult: undefined, question: undefined });
    void this.fetchRoute(option);
    await this.say(SAY.holding(name));
    const result = await new Promise<{ kept: boolean | null; note?: string; transcript: TranscriptLine[] }>((resolve) => {
      this.holdWaiter = resolve;
      this.socket.emit("hold:request", { swarmId: this.state.swarmId!, placeId: option.placeId });
      // Never hang: if nothing comes back, treat it as "couldn't confirm".
      setTimeout(() => resolve({ kept: null, transcript: [] }), 45_000);
    });
    this.holdWaiter = undefined;
    const fresh = this.state.calls[option.placeId];
    if (fresh) this.set({ calls: { ...this.state.calls, [option.placeId]: { ...fresh, transcript: [...fresh.transcript, ...result.transcript] } } });
    this.set({ holdResult: { kept: result.kept } });
    if (result.kept) {
      this.set({ phase: "done", panelPlaceId: option.placeId, demo: false });
      await this.sayLast(SAY.kept(name, option.contact));
      return;
    }
    if (result.kept === false) {
      const options = this.state.summary?.options ?? [];
      const others = options.filter((o) => o.placeId !== option.placeId);
      const next = others.find((o) => o.status === "AVAILABLE") ?? others[0];
      this.set({ question: next ? "callNext" : "wider", nextOption: next, phase: "summary" });
      await this.say(option.status === "AVAILABLE" ? SAY.gone(next?.place.short) : SAY.notYet(name, next?.place.short));
      if (this.state.demo) {
        await sleep(700);
        if (next) return this.hold(next);
        this.set({ demo: false });
        return this.searchWider();
      }
      return this.listen("yesno");
    }
    this.set({ phase: "done", demo: false });
    await this.sayLast(SAY.unconfirmed);
  }
}

export const controller = new Controller();
