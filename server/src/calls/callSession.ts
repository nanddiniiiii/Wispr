import type { CallState, Lang, Place, SwarmRequest, TranscriptLine } from "@swarm/shared";
import type { Receptionist, Reply } from "../sim/receptionist";
import type { Classification, Expect } from "../classify/classifier";
import { detectLang } from "../nlu/extract";
import { agentSays, type AgentLine } from "./agentLines";

export interface Classifier {
  classify(text: string, confidence: number, ctx: { expect: Expect; need: SwarmRequest["need"]; needDetail?: string }): Promise<Classification>;
}

export interface Timing {
  /** Multiplier for all waits. 1 = demo pace, 0 = instant (eval). */
  speed: number;
  /** Wait before retrying a busy line. */
  retryWaitMs: number;
}

export class Cancelled extends Error {}

/**
 * One phone call to one hospital: dial, ask, handle hold / transfer / questions / bad lines,
 * classify the answer, and ask for a contact name if there's a bed.
 */
export class CallSession {
  readonly state: CallState;
  private lang: Lang = "en";
  private lastAgentText = "";
  private cancelled = false;

  constructor(
    readonly hospital: Place,
    private request: SwarmRequest,
    readonly receptionist: Receptionist,
    private classifier: Classifier,
    private timing: Timing,
    private onUpdate: (s: CallState) => void,
    private rng: () => number,
    base: { distanceKm: number; etaMin: number; byRoad: boolean; human?: boolean; recent?: CallState["recent"] },
  ) {
    this.state = { placeId: hospital.id, place: hospital, status: "QUEUED", transcript: [], ...base };
  }

  /** Answered from the shared availability memory: no call needed. */
  private skipped?: { status: CallState["status"]; note: string };
  skipWith(status: CallState["status"], note: string) {
    this.skipped = { status, note };
  }

  cancel() {
    this.cancelled = true;
    this.receptionist.end?.();
    if (!["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER"].includes(this.state.status)) {
      this.state.status = "CANCELLED";
      this.emit();
    }
  }

  private emit() {
    this.onUpdate({ ...this.state, transcript: [...this.state.transcript] });
  }

  private async wait(ms: number) {
    if (this.timing.speed > 0) await new Promise((r) => setTimeout(r, ms * this.timing.speed));
    if (this.cancelled) throw new Cancelled();
  }

  private jitter(lo: number, hi: number) {
    return lo + this.rng() * (hi - lo);
  }

  private line(speaker: TranscriptLine["speaker"], text: string, confidence?: number) {
    this.state.transcript.push({ speaker, text, confidence, at: Date.now() });
    this.emit();
  }

  private set(status: CallState["status"]) {
    this.state.status = status;
    this.emit();
  }

  private async agent(line: AgentLine) {
    const text = agentSays(line, this.lang, {
      need: this.request.need,
      detail: this.request.needDetail,
      age: this.request.patientAge,
      condition: this.request.condition,
      eta: this.state.etaMin,
    });
    this.line("agent", text);
    this.lastAgentText = text;
    await this.wait(this.jitter(600, 1400));
  }

  private async hear(act: Parameters<Receptionist["respond"]>[0]): Promise<Reply> {
    await this.wait(this.jitter(900, 3200));
    const reply = await this.receptionist.respond(act, this.lastAgentText);
    if (this.cancelled) throw new Cancelled();
    this.line("hospital", reply.text, reply.confidence);
    // If the desk mostly speaks Hindi or Kannada, the agent switches.
    if (reply.confidence >= 0.6) {
      const l = detectLang(reply.text);
      if (l !== "en") this.lang = l;
    }
    return reply;
  }

  /** The desk's line that settled the answer (shown as proof on the chart). */
  private decisive?: string;

  private async classify(reply: Reply, expect: Expect) {
    const c = await this.classifier.classify(reply.text, reply.confidence, { expect, need: this.request.need, needDetail: this.request.needDetail });
    if (expect !== "CONTACT" && ["AVAILABLE", "MAYBE", "DIFFERENT_BED", "FULL"].includes(c.intent)) this.decisive = reply.text;
    return c;
  }

  async run(): Promise<CallState> {
    this.state.startedAt = Date.now();
    if (this.skipped) {
      await this.wait(this.jitter(300, 900));
      this.line("system", this.skipped.note);
      return this.finish(this.skipped.status, { note: this.skipped.note });
    }
    try {
      await this.dialUntilAnswered();
      if (this.state.status === "NO_ANSWER") return this.state;

      this.set("TALKING");
      await this.agent("ask");
      let reply = await this.hear({ type: "ASK_AVAILABILITY" });
      let askedYesNo = false;

      for (let turn = 0; turn < 8; turn++) {
        const c = await this.classify(reply, askedYesNo ? "YESNO" : "MAIN");
        switch (c.intent) {
          case "HOLD":
            this.set("ON_HOLD");
            this.line("system", "On hold…");
            await this.wait(this.jitter(2500, 5000));
            this.set("TALKING");
            reply = await this.hear({ type: "AFTER_HOLD" });
            continue;
          case "TRANSFER":
            this.line("system", "Transferring…");
            await this.wait(this.jitter(1500, 3000));
            reply = await this.hear({ type: "AFTER_HOLD" });
            continue;
          case "GREETING":
            await this.agent("reask");
            reply = await this.hear({ type: "ASK_AVAILABILITY" });
            continue;
          case "QUESTION":
            await this.agent(c.question ?? "what");
            reply = await this.hear({ type: "ANSWERED_QUESTION" });
            continue;
          case "UNCLEAR":
            if (!askedYesNo) {
              askedYesNo = true;
              await this.agent("yesno");
              reply = await this.hear({ type: "ASK_YESNO" });
              continue;
            }
            return this.finish("MAYBE", { note: "Unclear reply, line was bad. Call to confirm." });
          case "AVAILABLE": {
            let contact = c.contact;
            if (!contact) {
              await this.agent("contact");
              const r = await this.hear({ type: "ASK_CONTACT" });
              const cc = await this.classify(r, "CONTACT");
              contact = cc.contact;
            }
            await this.agent("thanks");
            return this.finish("AVAILABLE", { contact });
          }
          case "DIFFERENT_BED":
            await this.agent("thanks");
            return this.finish("MAYBE", { note: c.note });
          case "MAYBE":
            await this.agent("thanks");
            return this.finish("MAYBE", { note: c.note, timeHint: c.hours ? `in about ${c.hours} hour${c.hours > 1 ? "s" : ""}` : "later" });
          case "FULL":
            await this.agent("thanks");
            return this.finish("FULL", {});
          case "CONTACT":
            reply = await this.hear({ type: "ASK_AVAILABILITY" });
            continue;
        }
      }
      return this.finish("MAYBE", { note: "Call went on too long without a clear answer." });
    } catch (e) {
      if (e instanceof Cancelled) return this.state;
      // Never let one broken call take down the search (or the server).
      console.error(`Call to ${this.hospital.name} failed:`, e);
      return this.finish("MAYBE", { note: "Call failed for a technical reason. Call them directly." });
    }
  }

  private finish(status: CallState["status"], extra: Partial<CallState>) {
    Object.assign(this.state, extra);
    this.state.endedAt = Date.now();
    if (status === "AVAILABLE" || status === "MAYBE" || status === "FULL") {
      if (this.decisive && !this.skipped) this.state.proof = this.decisive.slice(0, 140);
    }
    this.receptionist.end?.();
    this.set(status);
    return this.state;
  }

  private async dialUntilAnswered() {
    for (let attempt = 0; attempt < 2; attempt++) {
      this.set("DIALING");
      await this.wait(this.jitter(400, 1200));
      this.set("RINGING");
      await this.wait(this.jitter(1200, 4000));
      const result = await this.receptionist.connect(attempt);
      if (result === "ANSWERED") return;
      if (attempt === 0) {
        this.line("system", result === "BUSY" ? "Line busy. Retrying shortly." : "No answer. Retrying shortly.");
        this.set("RETRY_WAIT");
        await this.wait(this.timing.retryWaitMs);
      } else {
        this.line("system", result === "BUSY" ? "Still busy." : "Still no answer.");
      }
    }
    this.receptionist.end?.();
    this.set("NO_ANSWER");
  }

  /** Second call: tell the place the family is coming and ask them to keep it. */
  async holdBed(): Promise<{ kept: boolean | null; transcript: TranscriptLine[] }> {
    const start = this.state.transcript.length;
    try {
      this.line("system", "Calling again to hold it…");
      await this.wait(this.jitter(1500, 3000));
      await this.agent("hold");
      const reply = await this.hear({ type: "HOLD_BED" });
      const c = await this.classify(reply, "HOLD_BED");
      return { kept: c.intent === "AVAILABLE" ? true : c.intent === "FULL" ? false : null, transcript: this.state.transcript.slice(start) };
    } catch (e) {
      console.error(`Hold call to ${this.hospital.name} failed:`, e);
      return { kept: null, transcript: this.state.transcript.slice(start) };
    } finally {
      this.receptionist.end?.();
    }
  }

  /** "Call again" on a Maybe: ask once more whether it is available now. */
  async recheck(): Promise<CallState> {
    try {
      this.line("system", "Calling again to re-check…");
      await this.wait(this.jitter(1500, 3000));
      await this.agent("reask");
      const reply = await this.hear({ type: "RECHECK" });
      const c = await this.classify(reply, "YESNO");
      if (c.intent === "AVAILABLE") Object.assign(this.state, { status: "AVAILABLE", note: undefined, timeHint: undefined });
      else if (c.intent === "FULL") Object.assign(this.state, { status: "FULL", note: undefined, timeHint: undefined });
      else if (c.intent === "MAYBE" || c.intent === "DIFFERENT_BED") Object.assign(this.state, { status: "MAYBE", note: c.note ?? this.state.note });
      else Object.assign(this.state, { status: "MAYBE", note: "Unclear reply, line was bad. Call to confirm." });
      await this.agent("thanks");
    } catch (e) {
      console.error(`Re-check call to ${this.hospital.name} failed:`, e);
    } finally {
      this.receptionist.end?.();
    }
    return { ...this.state, transcript: [...this.state.transcript] };
  }
}
