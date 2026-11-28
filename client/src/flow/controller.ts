import { io, type Socket } from "socket.io-client";
import {
  AREAS,
  areaById,
  hospitalById,
  type BedType,
  type CallState,
  type ClientToServer,
  type Lang,
  type RankedOption,
  type ServerToClient,
  type SwarmSummary,
  type TranscriptLine,
} from "@swarm/shared";
import { listenOnce, stopListening, sttSupported } from "../voice/stt";
import { cancelSpeech, speak, isSpeaking } from "../voice/tts";
import { startBargeIn, stopBargeIn } from "../voice/bargeIn";
import { playChime, playDialBurst, playTick, setSoundsEnabled } from "../voice/sounds";
import { SAY, summarySpeech } from "../lib/phrases";

export type Phase = "idle" | "listening" | "askArea" | "confirming" | "swarming" | "summary" | "holding" | "done";
type Ctx = "request" | "area" | "confirm" | "command" | "yesno" | "swarm";

export interface Understanding {
  bedType?: BedType;
  areaId?: string;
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
  bedType?: BedType;
  areaId?: string;
  condition?: string;
  patientAge?: number;
}

export interface UIState {
  phase: Phase;
  micOn: boolean;
  speaking: boolean;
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
  calls: Record<string, CallState>;
  order: string[];
  summary?: SwarmSummary;
  holdTarget?: RankedOption;
  holdResult?: { kept: boolean | null; transcript: TranscriptLine[] };
  panel?: "directions" | "share";
  panelHospitalId?: string;
  question?: "wider" | "callNext";
  nextOption?: RankedOption;
  error?: "mic-blocked" | "unsupported" | "network" | "server";
  testMode: boolean;
  interruptByVoice: boolean;
  wide: boolean;
  listeningInId?: string;
  desksOnline: string[];
  connected: boolean;
  sounds: boolean;
  /** Guided demo: scripted request, no microphone needed, auto "call the first one". */
  demo: boolean;
}

const initial = (): UIState => ({
  phase: "idle",
  micOn: false,
  speaking: false,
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
  desksOnline: [],
  connected: false,
  sounds: true,
  demo: false,
  error: sttSupported ? undefined : "unsupported",
});

export const DEMO_REQUEST = "I need an ICU bed with a ventilator near Whitefield, my father had a heart attack";

export class Controller {
  state: UIState = initial();
  private listeners = new Set<() => void>();
  private socket: Socket<ServerToClient, ClientToServer>;
  private token = 0;
  private silenceCount = 0;
  private holdWaiter?: (r: { kept: boolean | null; transcript: TranscriptLine[] }) => void;
  private countdownTimer?: number;

  constructor() {
    this.socket = io({ transports: ["websocket", "polling"] });
    this.socket.on("connect", () => this.set({ connected: true }));
    this.socket.on("disconnect", () => this.set({ connected: false }));
    this.socket.on("desks:online", ({ hospitalIds }) => this.set({ desksOnline: hospitalIds }));
    this.socket.on("swarm:started", ({ swarmId, calls }) => {
      const map: Record<string, CallState> = {};
      for (const c of calls) map[c.hospitalId] = c;
      this.set({ swarmId, calls: map, order: calls.map((c) => c.hospitalId) });
      playDialBurst();
    });
    this.socket.on("call:update", ({ swarmId, call }) => {
      if (swarmId !== this.state.swarmId) return;
      const before = this.state.calls[call.hospitalId]?.status;
      if (before !== call.status && ["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER"].includes(call.status)) playTick(call.status === "AVAILABLE");
      this.set({ calls: { ...this.state.calls, [call.hospitalId]: call } });
    });
    this.socket.on("swarm:firstBed", ({ swarmId }) => {
      if (swarmId !== this.state.swarmId || this.state.phase !== "swarming") return;
      playChime();
      void this.say(SAY.firstBed[this.state.lang], { listenAfter: false });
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
  private async say(text: string, opts: { slow?: boolean; listenAfter?: boolean } = {}) {
    this.set({ appSaid: text, speaking: true });
    if (this.state.interruptByVoice) void startBargeIn(() => cancelSpeech());
    await speak(text, { lang: this.state.lang, rate: opts.slow ? 0.85 : 1.02 });
    stopBargeIn();
    this.set({ speaking: false });
  }

  private noMic() {
    return this.state.demo || this.state.error === "mic-blocked" || this.state.error === "unsupported";
  }

  /** Without a microphone, the confirm window still ends on time; other steps wait for typing or taps. */
  private async noMicFallback(ctx: Ctx, silenceMs: number, t: number) {
    if (ctx !== "confirm") return;
    await new Promise((r) => setTimeout(r, silenceMs));
    if (t === this.token && this.state.phase === "confirming") this.startSwarm();
  }

  private async listen(ctx: Ctx, silenceMs = 8000): Promise<void> {
    const t = this.token;
    if (this.noMic()) return this.noMicFallback(ctx, silenceMs, t);
    this.set({ micOn: true, interim: "" });
    try {
      const r = await listenOnce({
        lang: this.state.chipLang,
        silenceMs,
        onInterim: (text) => this.set({ interim: text }),
      });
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

  private async understand(text: string, confidence: number): Promise<Understanding | null> {
    try {
      const res = await fetch("/api/understand", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, confidence }),
      });
      if (!res.ok) throw new Error();
      return (await res.json()) as Understanding;
    } catch {
      this.set({ error: "server" });
      return null;
    }
  }

  // ---------- public actions (buttons, mic) ----------
  micTap = () => {
    if (isSpeaking()) {
      // Tap while the app talks = interrupt and listen.
      cancelSpeech();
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
   * (with live captions), Test Mode runs a repeatable swarm, then it holds the best bed.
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
      await new Promise((r) => setTimeout(r, 230));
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
    this.set({ draft: { ...this.state.draft, areaId }, areaButtons: [] });
    void this.confirm();
  };

  command = (cmd: NonNullable<Understanding["command"]>, optionIndex?: number) => {
    stopListening();
    cancelSpeech();
    void this.runCommand({ command: cmd, optionIndex } as Understanding);
  };

  setChipLang = (l: Lang) => this.set({ chipLang: l, lang: l });
  toggleTestMode = () => this.set({ testMode: !this.state.testMode });
  toggleInterrupt = () => this.set({ interruptByVoice: !this.state.interruptByVoice });
  closePanel = () => this.set({ panel: undefined });
  dismissEmergency = () => this.set({ emergency: false });

  reset = () => {
    this.token++;
    stopListening();
    cancelSpeech();
    clearInterval(this.countdownTimer);
    if (this.state.swarmId && this.state.phase === "swarming") this.socket.emit("swarm:stop", { swarmId: this.state.swarmId });
    const keep = { chipLang: this.state.chipLang, lang: this.state.chipLang, testMode: this.state.testMode, interruptByVoice: this.state.interruptByVoice, desksOnline: this.state.desksOnline, connected: this.state.connected, sounds: this.state.sounds };
    this.state = { ...initial(), ...keep };
    this.listeners.forEach((l) => l());
  };

  /** Hear one hospital's call read aloud, with two different voices. */
  listenIn = async (hospitalId: string) => {
    if (this.state.listeningInId === hospitalId) {
      cancelSpeech();
      this.set({ listeningInId: undefined });
      return;
    }
    stopListening();
    cancelSpeech();
    this.set({ listeningInId: hospitalId });
    const call = this.state.calls[hospitalId];
    for (const line of call?.transcript ?? []) {
      if (this.state.listeningInId !== hospitalId) return;
      if (line.speaker === "system") continue;
      await speak(line.text, { variant: line.speaker === "hospital" ? 1 : 0, pitch: line.speaker === "hospital" ? 1.25 : 0.95, rate: 1.05 });
    }
    if (this.state.listeningInId === hospitalId) this.set({ listeningInId: undefined });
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
    const prompt = ctx === "area" ? SAY.whichArea : ctx === "command" ? SAY.nextPrompt : ctx === "yesno" ? null : SAY.hint;
    if (this.silenceCount === 1) {
      const line = `${SAY.repeatSlow[this.state.lang]} ${prompt ? prompt[this.state.lang] : this.state.appSaid}`;
      await this.say(line, { slow: true });
      return this.listen(ctx);
    }
    this.silenceCount = 0;
    if (ctx === "area" && !this.state.areaButtons.length) this.set({ areaButtons: AREAS.map((a) => ({ id: a.id, name: a.name })) });
    await this.say(SAY.tapInstead[this.state.lang]);
  }

  private async handle(text: string, confidence: number, ctx: Ctx): Promise<void> {
    const u = await this.understand(text, confidence);
    if (!u) return;
    if (u.lang !== "en") this.set({ lang: u.lang });
    if (u.emergency && !this.state.emergency) {
      this.set({ emergency: true });
      await this.say(SAY.emergency[this.state.lang]);
    }

    if (u.command === "STOP" && (ctx === "swarm" || ctx === "confirm")) return this.stopSwarm(ctx);

    switch (ctx) {
      case "request":
      case "area":
        return this.takeRequest(u, ctx);
      case "confirm":
        if (u.command === "NO" && !u.areaId) {
          clearInterval(this.countdownTimer);
          this.set({ phase: "askArea", countdown: 0 });
          await this.say(SAY.whatChange[this.state.lang]);
          return this.listen("area");
        }
        if (u.areaId || u.bedType) {
          clearInterval(this.countdownTimer);
          this.mergeDraft(u);
          return this.confirm();
        }
        return this.startSwarm();
      case "swarm":
        if (u.areaId || u.bedType) {
          // A correction mid-search: stop and search again.
          this.socket.emit("swarm:stop", { swarmId: this.state.swarmId! });
          this.mergeDraft(u);
          return this.confirm();
        }
        return;
      case "command":
      case "yesno":
        if (!u.command && (u.areaId || u.bedType)) {
          this.mergeDraft(u);
          return this.confirm();
        }
        return this.runCommand(u);
    }
  }

  private mergeDraft(u: Understanding) {
    const d = this.state.draft;
    this.set({
      draft: {
        bedType: u.bedType ?? d.bedType,
        areaId: u.areaId ?? (u.rejectedAreaId === d.areaId ? undefined : d.areaId),
        condition: u.condition ?? d.condition,
        patientAge: u.patientAge ?? d.patientAge,
      },
    });
  }

  private async takeRequest(u: Understanding, ctx: Ctx): Promise<void> {
    this.mergeDraft(u);
    if (u.lowConfidence) {
      this.set({ phase: "askArea", areaButtons: u.areaGuesses.slice(0, 3) });
      await this.say(SAY.noisy[this.state.lang]);
      return this.listen("area");
    }
    if (!this.state.draft.areaId) {
      if (ctx === "area") {
        this.set({ areaButtons: u.areaGuesses.length ? u.areaGuesses.slice(0, 3) : AREAS.map((a) => ({ id: a.id, name: a.name })) });
        await this.say(SAY.noArea[this.state.lang]);
        return this.listen("area");
      }
      this.set({ phase: "askArea", areaButtons: [] });
      await this.say(SAY.whichArea[this.state.lang]);
      return this.listen("area");
    }
    this.set({ areaButtons: [] });
    return this.confirm();
  }

  private async confirm(): Promise<void> {
    const t = ++this.token;
    const d = this.state.draft;
    const bed = d.bedType ?? "ICU";
    const area = areaById(d.areaId!)!;
    this.set({ phase: "confirming", draft: { ...d, bedType: bed }, wide: false, swarmId: undefined, calls: {}, order: [], summary: undefined, holdResult: undefined, holdTarget: undefined, question: undefined });
    await this.say(SAY.confirm(this.state.lang, bed, area.name));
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
    this.set({ phase: "swarming", countdown: 0, wide, summary: undefined, question: undefined });
    this.socket.emit("swarm:start", {
      bedType: d.bedType ?? "ICU",
      areaId: d.areaId!,
      condition: d.condition,
      patientAge: d.patientAge,
      lang: this.state.lang,
      wide,
      seed: this.state.testMode ? 20261130 : undefined,
    });
    void this.swarmListenLoop();
  }

  /** While calls run, keep listening for "stop" (pausing while the app speaks). */
  private async swarmListenLoop() {
    const t = this.token;
    await new Promise((r) => setTimeout(r, 1200));
    while (this.state.phase === "swarming" && t === this.token && !this.noMic()) {
      if (isSpeaking() || this.state.listeningInId) {
        await new Promise((r) => setTimeout(r, 400));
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
    await this.say(ctx === "swarm" ? SAY.stopped[this.state.lang] : SAY.cancelled[this.state.lang]);
  }

  private optionSpeech(options: RankedOption[]) {
    return options.map((o) => {
      const h = hospitalById(o.hospitalId)!;
      return { name: h.name, area: areaById(h.areaId)!.name, km: o.distanceKm, status: o.status, contact: o.contact, timeHint: o.timeHint, note: o.note };
    });
  }

  private async onSwarmDone(summary: SwarmSummary): Promise<void> {
    this.token++;
    stopListening();
    const wasStopped = this.state.phase !== "swarming";
    this.set({ summary, phase: wasStopped ? this.state.phase : "summary" });
    if (wasStopped) return;
    const hasAny = summary.options.length > 0;
    await this.say(summarySpeech(this.state.lang, this.optionSpeech(summary.options)));
    if (this.state.demo) {
      // Guided demo: act as if the user said "call the first one" (or "search a bigger area").
      const best = summary.options.find((o) => o.status === "AVAILABLE");
      await new Promise((r) => setTimeout(r, 900));
      if (best) return this.hold(best);
      this.set({ demo: false });
      return this.searchWider();
    }
    if (!hasAny) {
      this.set({ question: "wider" });
      return this.listen("yesno");
    }
    await this.say(SAY.nextPrompt[this.state.lang]);
    return this.listen("command");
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
        this.set({ panel: "directions", panelHospitalId: target.hospitalId });
        await this.say(SAY.directions[s.lang]);
        return this.listen("command");
      }
      case "SHARE":
        this.set({ panel: "share" });
        await this.say(SAY.sharing[s.lang]);
        return;
      case "REPEAT":
        if (s.summary) return this.onSwarmDoneRepeat();
        return;
      default:
        await this.say(SAY.nextPrompt[s.lang], { slow: true });
        return this.listen(s.question ? "yesno" : "command");
    }
  }

  private async onSwarmDoneRepeat(): Promise<void> {
    await this.say(summarySpeech(this.state.lang, this.optionSpeech(this.state.summary!.options)), { slow: true });
    return this.listen("command");
  }

  private async searchWider(): Promise<void> {
    this.set({ question: undefined, wide: true });
    this.token++;
    this.startSwarm(true);
  }

  private async hold(option: RankedOption): Promise<void> {
    const h = hospitalById(option.hospitalId)!;
    this.set({ phase: "holding", holdTarget: option, holdResult: undefined, question: undefined });
    await this.say(SAY.holding(this.state.lang, h.name));
    const result = await new Promise<{ kept: boolean | null; transcript: TranscriptLine[] }>((resolve) => {
      this.holdWaiter = resolve;
      this.socket.emit("hold:request", { swarmId: this.state.swarmId!, hospitalId: option.hospitalId });
      // Never hang: if nothing comes back, treat it as "couldn't confirm".
      setTimeout(() => resolve({ kept: null, transcript: [] }), 45_000);
    });
    this.holdWaiter = undefined;
    const fresh = this.state.calls[option.hospitalId];
    if (fresh) this.set({ calls: { ...this.state.calls, [option.hospitalId]: { ...fresh, transcript: [...fresh.transcript, ...result.transcript] } } });
    const lostBed = result.kept === false;
    this.set({ holdResult: { kept: result.kept, transcript: result.transcript } });
    if (result.kept) {
      this.set({ phase: "done", panel: "directions", panelHospitalId: option.hospitalId, demo: false });
      await this.say(SAY.kept(this.state.lang, h.name, option.contact));
      return;
    }
    if (lostBed) {
      const options = this.state.summary?.options ?? [];
      const next = options.find((o) => o.hospitalId !== option.hospitalId && o.status === "AVAILABLE") ?? options.find((o) => o.hospitalId !== option.hospitalId);
      this.set({ question: next ? "callNext" : "wider", nextOption: next, phase: "summary" });
      await this.say(SAY.gone(this.state.lang, next ? hospitalById(next.hospitalId)!.name : undefined));
      if (this.state.demo) {
        await new Promise((r) => setTimeout(r, 700));
        if (next) return this.hold(next);
        this.set({ demo: false });
        return this.searchWider();
      }
      return this.listen("yesno");
    }
    this.set({ phase: "done", demo: false });
    await this.say(SAY.unconfirmed[this.state.lang]);
  }
}

export const controller = new Controller();
