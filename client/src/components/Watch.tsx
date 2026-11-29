import { useEffect, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { NEED_SHORT, type CallState, type ClientToServer, type Lang, type ServerToClient, type SwarmEngine, type SwarmRequest, type SwarmSummary } from "@swarm/shared";
import { Chart } from "./Chart";
import { SwarmMap } from "./SwarmMap";
import { LangTabs } from "./ui";
import { UI } from "../lib/i18n";
import { playChime } from "../voice/sounds";

// Family live-share (teammate's feature): a read-only view of someone's search, updating in real time.

const W = {
  title: { en: "Live search", hi: "लाइव खोज", kn: "ಲೈವ್ ಹುಡುಕಾಟ" },
  sub: {
    en: "A family member is searching with Swarm Caller. You are watching the calls live.",
    hi: "परिवार का कोई सदस्य Swarm Caller से खोज रहा है। आप कॉल लाइव देख रहे हैं।",
    kn: "ಕುಟುಂಬದವರು Swarm Caller ಮೂಲಕ ಹುಡುಕುತ್ತಿದ್ದಾರೆ. ನೀವು ಕರೆಗಳನ್ನು ಲೈವ್ ಆಗಿ ನೋಡುತ್ತಿದ್ದೀರಿ.",
  },
  ended: { en: "This search has ended or the link has expired.", hi: "यह खोज ख़त्म हो गई या लिंक की अवधि समाप्त हो गई।", kn: "ಈ ಹುಡುಕಾಟ ಮುಗಿದಿದೆ ಅಥವಾ ಲಿಂಕ್ ಅವಧಿ ಮುಗಿದಿದೆ." },
  loading: { en: "Joining the search…", hi: "खोज से जुड़ रहे हैं…", kn: "ಹುಡುಕಾಟಕ್ಕೆ ಸೇರುತ್ತಿದ್ದೇವೆ…" },
  reserved: { en: "Bed kept for them (demo)", hi: "उनके लिए बेड रखा गया (डेमो)", kn: "ಅವರಿಗಾಗಿ ಬೆಡ್ ಹಿಡಿದಿಡಲಾಗಿದೆ (ಡೆಮೊ)" },
  open: { en: "Open Swarm Caller", hi: "Swarm Caller खोलें", kn: "Swarm Caller ತೆರೆಯಿರಿ" },
  live: { en: "Live", hi: "लाइव", kn: "ಲೈವ್" },
};

export function Watch({ swarmId }: { swarmId: string }) {
  const [lang, setLang] = useState<Lang>("en");
  const [state, setState] = useState<"loading" | "live" | "ended">("loading");
  const [request, setRequest] = useState<SwarmRequest>();
  const [engine, setEngine] = useState<SwarmEngine>();
  const [calls, setCalls] = useState<Record<string, CallState>>({});
  const [order, setOrder] = useState<string[]>([]);
  const [summary, setSummary] = useState<SwarmSummary>();
  const [startedAt, setStartedAt] = useState(Date.now());
  const [doneAt, setDoneAt] = useState<number>();
  const [reservedId, setReservedId] = useState<string>();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const s: Socket<ServerToClient, ClientToServer> = io({ transports: ["websocket", "polling"] });
    s.on("connect", () => s.emit("watch:join", { swarmId }));
    s.on("watch:snapshot", (snap) => {
      if (!snap) return setState("ended");
      const map: Record<string, CallState> = {};
      for (const c of snap.calls) map[c.placeId] = c;
      setRequest(snap.request);
      setEngine(snap.engine);
      setCalls(map);
      setOrder(snap.calls.map((c) => c.placeId));
      setSummary(snap.summary);
      if (snap.summary) setDoneAt(Date.now());
      setStartedAt(snap.startedAt);
      setLang(snap.request.lang);
      setState("live");
    });
    s.on("call:update", ({ swarmId: id, call }) => id === swarmId && setCalls((m) => ({ ...m, [call.placeId]: call })));
    s.on("swarm:firstBed", ({ swarmId: id }) => id === swarmId && playChime());
    s.on("swarm:done", (sum) => {
      if (sum.swarmId !== swarmId) return;
      setSummary(sum);
      setDoneAt(Date.now());
    });
    s.on("recheck:result", ({ swarmId: id, call }) => {
      if (id !== swarmId || !call) return;
      setCalls((m) => ({ ...m, [call.placeId]: call }));
      setSummary((sum) => (sum ? { ...sum, options: sum.options.map((o) => (o.placeId === call.placeId ? { ...o, status: call.status, note: call.note, timeHint: call.timeHint } : o)) } : sum));
    });
    s.on("hold:result", ({ swarmId: id, placeId, kept, transcript }) => {
      if (id !== swarmId) return;
      setCalls((m) => (m[placeId] ? { ...m, [placeId]: { ...m[placeId], transcript: [...m[placeId].transcript, ...transcript] } } : m));
      if (kept) setReservedId(placeId);
    });
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(tick);
      s.disconnect();
    };
  }, [swarmId]);

  const elapsed = Math.max(0, Math.floor(((doneAt ?? now) - startedAt) / 1000));
  const reserved = reservedId ? calls[reservedId]?.place : undefined;

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-[1000] border-b border-rule bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-bold">
              Swarm Caller · {W.title[lang]}
              {state === "live" && !summary && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-bad-solid px-2 py-0.5 text-xs font-semibold text-white">
                  <span className="print-dot !bg-white" aria-hidden /> {W.live[lang]}
                </span>
              )}
            </p>
            <p className="truncate text-xs text-ink-3">{W.sub[lang]}</p>
          </div>
          <LangTabs lang={lang} onLang={setLang} />
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 py-4 sm:px-6">
        {state === "loading" && <p className="rounded-2xl border border-rule p-6 text-center text-ink-2">{W.loading[lang]}</p>}
        {state === "ended" && (
          <div className="rounded-2xl border border-rule p-6 text-center">
            <p className="text-ink-2">{W.ended[lang]}</p>
            <a href="/" className="btn btn-ink mt-4">{W.open[lang]}</a>
          </div>
        )}
        {state === "live" && request && (
          <>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-y border-rule py-2.5 text-sm">
              <span className="font-semibold">{request.needDetail ? `${NEED_SHORT[request.need][lang]}: ${request.needDetail}` : NEED_SHORT[request.need][lang]}</span>
              <span className="text-ink-3" aria-hidden>·</span>
              <span>{request.origin.label}</span>
              {request.condition && (
                <>
                  <span className="text-ink-3" aria-hidden>·</span>
                  <span className="text-ink-2">{request.condition}</span>
                </>
              )}
              {request.govtOnly && (
                <>
                  <span className="text-ink-3" aria-hidden>·</span>
                  <span className="font-semibold text-ok">{UI.govtToggle[lang]}</span>
                </>
              )}
            </p>
            {reserved && <p className="rounded-xl border border-ok-solid bg-ok-cell px-4 py-3 font-semibold text-ok">{W.reserved[lang]}: {reserved.name}</p>}
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
              <Chart lang={lang} calls={calls} order={order} origin={request.origin} summary={summary} preparedAt={doneAt} wide={Boolean(request.wide)} searching={!summary} engine={engine} elapsed={elapsed} holding={false} readOnly />
              <section aria-label={UI.map[lang]} className="relative h-[300px] overflow-hidden rounded-2xl border border-rule lg:h-auto lg:min-h-[480px]">
                <SwarmMap origin={request.origin} calls={calls} order={order} summary={summary} wide={Boolean(request.wide)} label={UI.map[lang]} />
              </section>
            </div>
          </>
        )}
      </main>
      <footer className="mx-auto w-full max-w-[1440px] px-4 pb-6 text-sm leading-snug text-ink-3 sm:px-6">{UI.footer[lang]}</footer>
    </div>
  );
}
