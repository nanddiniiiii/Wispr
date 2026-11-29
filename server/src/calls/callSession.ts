import type { CallState, Lang, Place, SwarmRequest, TranscriptLine } from "@swarm/shared";
import type { AgentAct, Receptionist, Reply } from "../sim/receptionist";
import type { Classification, Expect } from "../classify/classifier";
import { detectLang } from "../nlu/extract";
import { agentSays, type AgentLine } from "./agentLines";

export interface Classifier {
  classify(text: string, confidence: number, ctx: { expect: Expect; need: SwarmRequest["need"] }): Promise<Classification>;
}

export interface Timing {
  /** Multiplier for all waits. 1 = real pace, 0 = instant (eval). */
  speed: number;
  /** Wait before retrying a busy line (the brief: 30 seconds). */
  retryWaitMs: number;
}

export class Cancelled extends Error {}

const hoursText = (h?: number) => (h ? `in about ${h} hour${h > 1 ? "s" : ""}` : "later");

/**
 * One phone call to one hospital: dial, ask, handle hold / transfer / questions / bad lines,
 * classify the answer, and ask once for a contact name if there's a bed.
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
    base: { distanceKm: number; etaMin: number; human?: boolean },
  ) {
    this.state = { placeId: hospital.id, place: hospital, status: "QUEUED", transcript: [], ...base };
  }

  cancel() {
    this.cancelled = true;
    this.receptionist.end?.();
    if (!["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER"].includes(this.state.status)) {
      this.state.status = "CANCELLED";
      this.state.endedAt = Date.now();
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
      age: this.request.patientAge,
      condition: this.request.condition,
      eta: this.state.etaMin,
    });
    this.line("agent", text);
    this.lastAgentText = text;
    await this.wait(this.jitter(600, 1400));
  }

  private async hear(act: AgentAct): Promise<Reply> {
    await this.wait(this.jitter(900, 3200));
    const reply = await this.receptionist.respond(act, this.lastAgentText);
    if (this.cancelled) throw new Cancelled();
    this.line("hospital", reply.text, reply.confidence);
    // If the desk speaks Hindi or Kannada, the agent switches.
    if (reply.confidence >= 0.6) {
      const l = detectLang(reply.text);
      if (l !== "en") this.lang = l;
    }
    return reply;
  }

  private classify(reply: Reply, expect: Expect) {
    return this.classifier.classify(reply.text, reply.confidence, { expect, need: this.request.need });
  }

  async run(): Promise<CallState> {
    try {
      this.state.startedAt = Date.now();
      await this.dialUntilAnswered();
      if (this.state.status === "NO_ANSWER") return this.state;

      this.set("TALKING");
      await this.agent("ask");
      let reply = await this.hear("ASK_AVAILABILITY");
      let askedYesNo = false;

      for (let turn = 0; turn < 8; turn++) {
        const c = await this.classify(reply, askedYesNo ? "YESNO" : "MAIN");
        switch (c.intent) {
          case "HOLD":
            this.set("ON_HOLD");
            this.line("system", "On hold…");
            await this.wait(this.jitter(2500, 5000));
            this.set("TALKING");
            reply = await this.hear("AFTER_HOLD");
            continue;
          case "TRANSFER":
            this.line("system", "Transferring…");
            await this.wait(this.jitter(1500, 3000));
            reply = await this.hear("AFTER_HOLD");
            continue;
          case "GREETING":
            await this.agent("reask");
            reply = await this.hear("ASK_AVAILABILITY");
            continue;
          case "QUESTION":
            await this.agent(c.question ?? "what");
            reply = await this.hear("ANSWERED_QUESTION");
            continue;
          case "UNCLEAR":
            if (!askedYesNo) {
              askedYesNo = true;
              await this.agent("yesno");
              reply = await this.hear("ASK_YESNO");
              continue;
            }
            // Still unclear after asking once: MAYBE with a note, never AVAILABLE.
            return this.finish("MAYBE", { note: c.note?.startsWith("Not sure") ? c.note : "Unclear reply, line was bad. Call to confirm.", proof: reply.text });
          case "AVAILABLE": {
            const proof = reply.text;
            let contact = c.contact;
            if (!contact) {
              await this.agent("contact");
              const r = await this.hear("ASK_CONTACT");
              const cc = await this.classify(r, "CONTACT");
              contact = cc.contact;
            }
            await this.agent("thanks");
            return this.finish("AVAILABLE", { contact, proof });
          }
          case "DIFFERENT_BED":
            await this.agent("thanks");
            return this.finish("MAYBE", { note: c.note, proof: reply.text });
          case "MAYBE":
            await this.agent("thanks");
            return this.finish("MAYBE", { note: c.note, timeHint: hoursText(c.hours), proof: reply.text });
          case "FULL":
            await this.agent("thanks");
            return this.finish("FULL", { proof: reply.text });
          case "CONTACT":
            // A name but no answer yet: ask again.
            await this.agent("reask");
            reply = await this.hear("ASK_AVAILABILITY");
            continue;
        }
      }
      return this.finish("MAYBE", { note: "Call went on too long without a clear answer." });
    } catch (e) {
      if (e instanceof Cancelled) return this.state;
      throw e;
    }
  }

  private finish(status: CallState["status"], extra: Partial<CallState>) {
    Object.assign(this.state, extra);
    this.state.endedAt = Date.now();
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
        this.line("system", result === "BUSY" ? "Line busy. Retrying in 30 seconds." : "No answer. Retrying in 30 seconds.");
        this.set("RETRY_WAIT");
        await this.wait(this.timing.retryWaitMs);
      } else {
        this.line("system", result === "BUSY" ? "Still busy." : "Still no answer.");
      }
    }
    this.receptionist.end?.();
    this.state.endedAt = Date.now();
    this.set("NO_ANSWER");
  }

  /** Second call: tell the hospital the patient is coming and ask them to keep the bed. */
  async holdBed(): Promise<{ kept: boolean | null; note?: string; transcript: TranscriptLine[] }> {
    this.cancelled = false;
    const start = this.state.transcript.length;
    this.line("system", "Calling again to keep the bed…");
    await this.wait(this.jitter(1500, 3000));
    await this.agent("hold");
    const reply = await this.hear("HOLD_BED");
    const c = await this.classify(reply, "HOLD_BED");
    const kept = c.intent === "AVAILABLE" ? true : c.intent === "FULL" || c.intent === "MAYBE" || c.intent === "DIFFERENT_BED" ? false : null;
    if (kept === false) this.line("system", "They can't keep a bed.");
    this.receptionist.end?.();
    return { kept, note: c.note, transcript: this.state.transcript.slice(start) };
  }
}
