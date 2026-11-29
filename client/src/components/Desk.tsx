import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type { ClientToServer, Lang, NeedKind, ServerToClient } from "@swarm/shared";
import { listenOnce, stopListening, sttSupported } from "../voice/stt";
import { cancelSpeech, speak } from "../voice/tts";
import { MicButton } from "./MicButton";

type Line = { who: "ai" | "you"; text: string };
type Phase = "waiting" | "ringing" | "oncall";

const T = {
  title: { en: "Front desk", hi: "रिसेप्शन डेस्क", kn: "ಫ್ರಂಟ್ ಡೆಸ್ಕ್" },
  waiting: { en: "Waiting for a call…", hi: "कॉल का इंतज़ार…", kn: "ಕರೆಗಾಗಿ ಕಾಯುತ್ತಿದೆ…" },
  waitingSub: {
    en: "Start a search in the main app. The nearest hospital's call will ring this phone, and you answer as its front desk.",
    hi: "मुख्य ऐप में खोज शुरू करें। सबसे पास के अस्पताल की कॉल इस फ़ोन पर आएगी, और आप उसका रिसेप्शन बनकर जवाब देंगे।",
    kn: "ಮುಖ್ಯ ಆ್ಯಪ್‌ನಲ್ಲಿ ಹುಡುಕಾಟ ಶುರು ಮಾಡಿ. ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆಯ ಕರೆ ಈ ಫೋನ್‌ಗೆ ಬರುತ್ತದೆ, ನೀವು ಅದರ ರಿಸೆಪ್ಷನ್ ಆಗಿ ಉತ್ತರಿಸಿ.",
  },
  incoming: { en: "Incoming call", hi: "इनकमिंग कॉल", kn: "ಒಳಬರುವ ಕರೆ" },
  answer: { en: "Answer", hi: "जवाब दें", kn: "ಉತ್ತರಿಸಿ" },
  youAre: { en: "You are the front desk of", hi: "आप इसके रिसेप्शन पर हैं:", kn: "ನೀವು ಇದರ ಫ್ರಂಟ್ ಡೆಸ್ಕ್:" },
  asks: { en: "The AI is asking for", hi: "AI पूछ रहा है:", kn: "AI ಕೇಳುತ್ತಿದೆ:" },
  typeReply: { en: "Or type your reply…", hi: "या जवाब टाइप करें…", kn: "ಅಥವಾ ಉತ್ತರ ಟೈಪ್ ಮಾಡಿ…" },
  send: { en: "Send", hi: "भेजें", kn: "ಕಳುಹಿಸಿ" },
  tryHint: {
    en: "Try: “Yes, one is available, ask for Dr. Rao” or “One minute, please hold”",
    hi: "जैसे: “हाँ जी, एक बेड खाली है, डॉक्टर राव से मिलिए” या “एक मिनट होल्ड कीजिए”",
    kn: "ಉದಾ: “ಹೌದು, ಒಂದು ಇದೆ, ಬನ್ನಿ” ಅಥವಾ “ಒಂದು ನಿಮಿಷ ಹೋಲ್ಡ್ ಮಾಡಿ”",
  },
  connected: { en: "Connected. The AI is about to speak…", hi: "जुड़ गए। AI बोलने वाला है…", kn: "ಸಂಪರ್ಕವಾಯಿತು. AI ಮಾತನಾಡಲಿದೆ…" },
  enterCode: { en: "Enter the pairing code shown on the caller's screen", hi: "कॉलर की स्क्रीन पर दिखा पेयरिंग कोड डालें", kn: "ಕಾಲರ್ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿರುವ ಪೇರಿಂಗ್ ಕೋಡ್ ನಮೂದಿಸಿ" },
  join: { en: "Join", hi: "जुड़ें", kn: "ಸೇರಿ" },
  paired: { en: "Paired with code", hi: "इस कोड से जुड़ा:", kn: "ಈ ಕೋಡ್‌ನೊಂದಿಗೆ ಜೋಡಿಸಲಾಗಿದೆ:" },
  updateTitle: { en: "Post an availability update", hi: "उपलब्धता अपडेट करें", kn: "ಲಭ್ಯತೆ ಅಪ್‌ಡೇಟ್ ಮಾಡಿ" },
  updateHint: {
    en: "Say it, e.g. “Two ICU beds free now” or “Oxygen is finished”. The next family's search sees it without calling.",
    hi: "बोलिए, जैसे “अभी दो ICU बेड खाली हैं” या “ऑक्सीजन ख़त्म है”। अगली खोज में बिना कॉल किए दिखेगा।",
    kn: "ಹೇಳಿ, ಉದಾ “ಈಗ ಎರಡು ICU ಬೆಡ್ ಖಾಲಿ ಇದೆ” ಅಥವಾ “ಆಕ್ಸಿಜನ್ ಮುಗಿದಿದೆ”. ಮುಂದಿನ ಹುಡುಕಾಟದಲ್ಲಿ ಕರೆ ಇಲ್ಲದೆ ಕಾಣುತ್ತದೆ.",
  },
  updated: { en: "Update saved:", hi: "अपडेट सेव हुआ:", kn: "ಅಪ್‌ಡೇಟ್ ಉಳಿಸಲಾಗಿದೆ:" },
  notUnderstood: { en: "Couldn't tell if it's available. Try “2 beds free” or “full”.", hi: "समझ नहीं आया। “2 बेड खाली” या “फुल” बोलिए।", kn: "ಅರ್ಥವಾಗಲಿಲ್ಲ. “2 ಬೆಡ್ ಖಾಲಿ” ಅಥವಾ “ಭರ್ತಿ” ಎನ್ನಿ." },
};

const codeFromPath = () => {
  const c = (window.location.pathname.split("/")[2] ?? "").toUpperCase();
  return /^[A-Z0-9]{4,8}$/.test(c) ? c : "";
};

/**
 * Hospital desk: open /desk on any phone. When someone searches, the nearest place's call rings
 * here and you answer it by voice. Your reply goes through the same classifier as the simulator.
 */
export function Desk() {
  const [code, setCode] = useState(codeFromPath);
  const [codeInput, setCodeInput] = useState("");
  const [phase, setPhase] = useState<Phase>("waiting");
  const [call, setCall] = useState<{ swarmId: string; placeId: string; placeName: string; needText: string; need: NeedKind }>();
  const [updateMsg, setUpdateMsg] = useState("");
  const [updateMic, setUpdateMic] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [micOn, setMicOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interim, setInterim] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  const [typed, setTyped] = useState("");
  const sock = useRef<Socket<ServerToClient, ClientToServer>>();
  const callRef = useRef(call);
  callRef.current = call;
  const langRef = useRef(lang);
  langRef.current = lang;
  const ringAudio = useRef<{ stop: () => void }>();

  const send = (text: string, confidence = 0.9) => {
    const c = callRef.current;
    if (!c) return;
    sock.current?.emit("desk:reply", { swarmId: c.swarmId, placeId: c.placeId, text, confidence });
    if (text) setLines((l) => [...l, { who: "you", text }]);
  };

  const listenReply = async () => {
    if (!sttSupported) return;
    setMicOn(true);
    setInterim("");
    try {
      const r = await listenOnce({ lang: langRef.current, silenceMs: 12_000, onInterim: setInterim });
      setMicOn(false);
      setInterim("");
      if (r) send(r.text, r.confidence);
    } catch {
      setMicOn(false);
    }
  };

  useEffect(() => {
    if (!code) return;
    window.history.replaceState(null, "", `/desk/${code}`);
    const s: Socket<ServerToClient, ClientToServer> = io({ transports: ["websocket", "polling"] });
    sock.current = s;
    s.on("connect", () => s.emit("desk:join", { code }));
    s.on("desk:ring", (p) => {
      setCall(p);
      setLines([]);
      setPhase("ringing");
      ringAudio.current?.stop();
      ringAudio.current = startRingtone();
      navigator.vibrate?.([400, 200, 400, 200, 400]);
    });
    s.on("desk:say", async ({ text }) => {
      setLines((l) => [...l, { who: "ai", text }]);
      setSpeaking(true);
      await speak(text);
      setSpeaking(false);
      void listenReply();
    });
    s.on("desk:updated", ({ status }) => setUpdateMsg(status ?? "?"));
    s.on("desk:hangup", () => {
      ringAudio.current?.stop();
      stopListening();
      cancelSpeech();
      setMicOn(false);
      setPhase("waiting");
    });
    return () => {
      s.emit("desk:leave");
      s.disconnect();
      ringAudio.current?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const answer = () => {
    ringAudio.current?.stop();
    setPhase("oncall");
    send("");
  };

  if (!code) {
    return (
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center p-4 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand">Swarm Caller · {T.title[lang]}</p>
        <p className="mt-3 text-sm text-ink-soft">{T.enterCode[lang]}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const c = codeInput.trim().toUpperCase();
            if (/^[A-Z0-9]{4,8}$/.test(c)) setCode(c);
          }}
          className="mt-3 flex gap-2"
        >
          <input
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            maxLength={8}
            autoCapitalize="characters"
            aria-label="Pairing code"
            className="min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-2 text-center font-mono text-lg tracking-widest"
          />
          <button className="rounded-lg bg-brand px-4 font-semibold text-white">{T.join[lang]}</button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col p-4">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Swarm Caller · {T.title[lang]}</p>
          {call && phase !== "waiting" && <h1 className="text-lg font-bold">{call.placeName}</h1>}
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
          <p className="mt-4 font-semibold">{T.waiting[lang]}</p>
          <p className="mt-1 text-xs text-ink-soft">
            {T.paired[lang]} <b className="font-mono tracking-widest text-ink">{code}</b>
          </p>
          <p className="mt-1 max-w-xs text-sm text-ink-soft">{T.waitingSub[lang]}</p>
          {call && (
            <div className="mt-6 w-full rounded-xl border border-line bg-card p-4 text-left">
              <p className="text-sm font-bold">
                {T.updateTitle[lang]}: {call.placeName}
              </p>
              <p className="mt-1 text-xs text-ink-soft">{T.updateHint[lang]}</p>
              <div className="mt-3 flex items-center gap-3">
                <MicButton
                  lang={lang}
                  size="md"
                  compact
                  micOn={updateMic}
                  speaking={false}
                  onTap={async () => {
                    if (updateMic) {
                      stopListening();
                      return setUpdateMic(false);
                    }
                    setUpdateMic(true);
                    setUpdateMsg("");
                    try {
                      const r = await listenOnce({ lang, silenceMs: 10_000 });
                      if (r) sock.current?.emit("desk:update", { placeId: call.placeId, need: call.need, text: r.text });
                    } catch {
                      /* mic blocked: the typed box below still works */
                    }
                    setUpdateMic(false);
                  }}
                />
                <form
                  className="flex min-w-0 flex-1 gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = (e.currentTarget.elements.namedItem("u") as HTMLInputElement).value.trim();
                    if (v) sock.current?.emit("desk:update", { placeId: call.placeId, need: call.need, text: v });
                  }}
                >
                  <input name="u" placeholder="2 ICU beds free" className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-2 py-1.5 text-sm" />
                  <button className="rounded-lg bg-brand px-3 text-sm font-semibold text-white">{T.send[lang]}</button>
                </form>
              </div>
              {updateMsg && (
                <p className={`mt-2 text-xs font-semibold ${updateMsg === "?" ? "text-maybe" : "text-ok"}`}>{updateMsg === "?" ? T.notUnderstood[lang] : `✓ ${T.updated[lang]} ${updateMsg}`}</p>
              )}
            </div>
          )}
        </div>
      )}

      {phase === "ringing" && call && (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="ringing flex h-28 w-28 items-center justify-center rounded-full bg-ok text-5xl text-white shadow-lg">☎</div>
          <p className="mt-5 text-lg font-bold">{T.incoming[lang]}</p>
          <p className="mt-1 text-sm text-ink-soft">
            {T.youAre[lang]} <b className="text-ink">{call.placeName}</b>
          </p>
          <p className="text-sm text-ink-soft">
            {T.asks[lang]} <b className="text-ink">{call.needText}</b>
          </p>
          <button onClick={answer} className="mt-6 w-48 rounded-full bg-ok py-3 font-bold text-white shadow">
            {T.answer[lang]}
          </button>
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
            {!lines.length && <p className="text-sm text-ink-soft">{T.connected[lang]}</p>}
          </div>
          <div className="mt-4 flex justify-center">
            <MicButton
              lang={lang}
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
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={T.typeReply[lang]} className="min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-2 text-sm" />
            <button className="rounded-lg bg-brand px-3 text-sm font-semibold text-white">{T.send[lang]}</button>
          </form>
          <p className="mt-2 text-center text-xs text-ink-soft">{T.tryHint[lang]}</p>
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
        void ctx.close();
      },
    };
  } catch {
    return { stop() {} };
  }
}
