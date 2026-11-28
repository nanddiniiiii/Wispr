import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { HOSPITALS, areaById, hospitalById, type ClientToServer, type Lang, type ServerToClient } from "@swarm/shared";
import { listenOnce, stopListening, sttSupported } from "../voice/stt";
import { cancelSpeech, speak } from "../voice/tts";
import { MicButton } from "./MicButton";

type Line = { who: "ai" | "you"; text: string };
type Phase = "pick" | "waiting" | "ringing" | "oncall";

/**
 * Hospital desk: open this on any phone, pick a hospital, and answer the AI's call by voice.
 * Your spoken reply goes through the same classifier as the simulated hospitals.
 */
export function Desk({ initialId }: { initialId?: string }) {
  const [hospitalId, setHospitalId] = useState<string | undefined>(hospitalById(initialId ?? "") ? initialId : undefined);
  const [phase, setPhase] = useState<Phase>(hospitalId ? "waiting" : "pick");
  const [lines, setLines] = useState<Line[]>([]);
  const [micOn, setMicOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interim, setInterim] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  const [typed, setTyped] = useState("");
  const sock = useRef<Socket<ServerToClient, ClientToServer>>();
  const swarmRef = useRef<string>("");
  const ringAudio = useRef<{ stop: () => void }>();

  useEffect(() => {
    if (!hospitalId) return;
    const s: Socket<ServerToClient, ClientToServer> = io({ transports: ["websocket", "polling"] });
    sock.current = s;
    s.on("connect", () => s.emit("desk:join", { hospitalId }));
    s.on("desk:ring", ({ swarmId }) => {
      swarmRef.current = swarmId;
      setLines([]);
      setPhase("ringing");
      ringAudio.current = startRingtone();
      navigator.vibrate?.([400, 200, 400, 200, 400]);
    });
    s.on("desk:say", async ({ text }) => {
      setLines((l) => [...l, { who: "ai", text }]);
      setSpeaking(true);
      await speak(text, { lang: "en" });
      setSpeaking(false);
      void listenReply();
    });
    s.on("desk:hangup", () => {
      ringAudio.current?.stop();
      stopListening();
      cancelSpeech();
      setMicOn(false);
      setPhase("waiting");
    });
    window.history.replaceState(null, "", `/desk/${hospitalId}`);
    return () => {
      s.emit("desk:leave", { hospitalId });
      s.disconnect();
      ringAudio.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hospitalId]);

  const send = (text: string, confidence = 0.9) => {
    if (!hospitalId) return;
    sock.current?.emit("desk:reply", { swarmId: swarmRef.current, hospitalId, text, confidence });
    if (text) setLines((l) => [...l, { who: "you", text }]);
  };

  const listenReply = async () => {
    if (!sttSupported) return;
    setMicOn(true);
    setInterim("");
    try {
      const r = await listenOnce({ lang, silenceMs: 12_000, onInterim: setInterim });
      setMicOn(false);
      setInterim("");
      if (r) send(r.text, r.confidence);
    } catch {
      setMicOn(false);
    }
  };

  const answer = () => {
    ringAudio.current?.stop();
    setPhase("oncall");
    send("");
  };

  const h = hospitalId ? hospitalById(hospitalId) : undefined;

  if (phase === "pick" || !h) {
    return (
      <div className="mx-auto max-w-xl p-4">
        <h1 className="text-xl font-bold">Hospital desk</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Pick a hospital to play its front desk. When someone starts a search near it, this phone rings and the AI asks you about beds. Answer out loud, in any mix of English, Hindi or Kannada.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {HOSPITALS.map((x) => (
            <button
              key={x.id}
              onClick={() => {
                setHospitalId(x.id);
                setPhase("waiting");
              }}
              className="rounded-lg border border-line bg-card px-3 py-2 text-left text-sm hover:border-brand"
            >
              <span className="font-semibold">{x.name}</span>
              <span className="block text-xs text-ink-soft">{areaById(x.areaId)!.name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col p-4">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Front desk</p>
          <h1 className="text-lg font-bold">{h.name}</h1>
          <p className="text-xs text-ink-soft">{areaById(h.areaId)!.name}</p>
        </div>
        <div className="flex rounded-full border border-line p-0.5 text-xs font-semibold">
          {(["en", "hi", "kn"] as Lang[]).map((l) => (
            <button key={l} onClick={() => setLang(l)} className={`rounded-full px-2.5 py-1 ${lang === l ? "bg-brand text-white" : "text-ink-soft"}`}>
              {l === "en" ? "EN" : l === "hi" ? "हिं" : "ಕ"}
            </button>
          ))}
        </div>
      </header>

      {phase === "waiting" && (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-brand-soft text-4xl">☎</div>
          <p className="mt-4 font-semibold">Waiting for a call…</p>
          <p className="mt-1 max-w-xs text-sm text-ink-soft">Start a search near {areaById(h.areaId)!.name} in the main app. This phone will ring.</p>
          <button onClick={() => setPhase("pick")} className="mt-6 text-xs underline text-ink-soft">Change hospital</button>
        </div>
      )}

      {phase === "ringing" && (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="ringing flex h-28 w-28 items-center justify-center rounded-full bg-ok text-5xl text-white shadow-lg">☎</div>
          <p className="mt-5 text-lg font-bold">Incoming call</p>
          <p className="text-sm text-ink-soft">Swarm Caller AI, for a patient's family</p>
          <button onClick={answer} className="mt-6 w-48 rounded-full bg-ok py-3 font-bold text-white shadow">Answer</button>
        </div>
      )}

      {phase === "oncall" && (
        <div className="mt-4 flex flex-1 flex-col">
          <div className="flex-1 space-y-2 overflow-y-auto rounded-xl border border-line bg-card p-3" aria-live="polite">
            {lines.map((l, i) => (
              <p key={i} className={`rounded-lg px-3 py-2 text-sm ${l.who === "ai" ? "bg-brand-soft" : "ml-8 bg-paper"}`}>
                <span className="font-semibold">{l.who === "ai" ? "AI: " : "You: "}</span>
                {l.text}
              </p>
            ))}
            {micOn && interim && <p className="ml-8 rounded-lg bg-paper px-3 py-2 text-sm italic text-ink-soft">{interim}…</p>}
            {!lines.length && <p className="text-sm text-ink-soft">Connected. The AI is about to speak…</p>}
          </div>
          <div className="mt-4 flex justify-center">
            <MicButton
              micOn={micOn}
              speaking={speaking}
              onTap={() => {
                if (speaking) cancelSpeech();
                else if (micOn) {
                  stopListening();
                  setMicOn(false);
                } else void listenReply();
              }}
            />
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (typed.trim()) send(typed.trim());
              setTyped("");
            }}
            className="mt-3 flex gap-2"
          >
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Or type your reply…" className="min-w-0 flex-1 rounded-lg border border-line px-3 py-2 text-sm" />
            <button className="rounded-lg bg-brand px-3 text-sm font-semibold text-white">Send</button>
          </form>
          <p className="mt-2 text-center text-xs text-ink-soft">Try: “Yes, one ICU bed is free, ask for Dr. Rao” or “Ek minute hold kijiye”</p>
        </div>
      )}
    </div>
  );
}

/** Simple phone ringtone with Web Audio (no audio files needed). */
function startRingtone() {
  try {
    const ctx = new AudioContext();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.frequency.value = 440;
    o2.frequency.value = 480;
    o1.connect(gain);
    o2.connect(gain);
    o1.start();
    o2.start();
    let on = true;
    const t = setInterval(() => {
      gain.gain.setTargetAtTime(on ? 0.12 : 0, ctx.currentTime, 0.02);
      on = !on;
    }, 1000);
    return {
      stop() {
        clearInterval(t);
        o1.stop();
        o2.stop();
        ctx.close();
      },
    };
  } catch {
    return { stop() {} };
  }
}
