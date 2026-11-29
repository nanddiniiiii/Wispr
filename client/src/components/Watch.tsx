import { useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { NEED_SHORT, type CallState, type ClientToServer, type Lang, type ServerToClient, type SwarmRequest, type SwarmSummary } from "@swarm/shared";
import { SwarmMap } from "./SwarmMap";
import { HospitalCard } from "./HospitalCard";
import { STATUS_LABEL, UI, fmt, noteText } from "../lib/i18n";
import { STATUS_UI } from "../lib/status";
import { playChime } from "../voice/sounds";

const W = {
  title: { en: "Live search", hi: "लाइव खोज", kn: "ಲೈವ್ ಹುಡುಕಾಟ" },
  sub: {
    en: "A family member is searching with Swarm Caller. You're watching the calls live.",
    hi: "परिवार का कोई सदस्य Swarm Caller से खोज रहा है। आप कॉल लाइव देख रहे हैं।",
    kn: "ಕುಟುಂಬದವರು Swarm Caller ಮೂಲಕ ಹುಡುಕುತ್ತಿದ್ದಾರೆ. ನೀವು ಕರೆಗಳನ್ನು ಲೈವ್ ಆಗಿ ನೋಡುತ್ತಿದ್ದೀರಿ.",
  },
  ended: { en: "This search has ended or the link has expired.", hi: "यह खोज ख़त्म हो गई या लिंक की अवधि समाप्त हो गई।", kn: "ಈ ಹುಡುಕಾಟ ಮುಗಿದಿದೆ ಅಥವಾ ಲಿಂಕ್ ಅವಧಿ ಮುಗಿದಿದೆ." },
  loading: { en: "Joining the search…", hi: "खोज से जुड़ रहे हैं…", kn: "ಹುಡುಕಾಟಕ್ಕೆ ಸೇರುತ್ತಿದ್ದೇವೆ…" },
  done: { en: "Search finished", hi: "खोज पूरी हुई", kn: "ಹುಡುಕಾಟ ಮುಗಿದಿದೆ" },
  calling: { en: "Calling now…", hi: "अभी कॉल हो रही हैं…", kn: "ಈಗ ಕರೆ ಮಾಡುತ್ತಿದೆ…" },
  best: { en: "Best options so far", hi: "अब तक के सबसे अच्छे विकल्प", kn: "ಇದುವರೆಗಿನ ಉತ್ತಮ ಆಯ್ಕೆಗಳು" },
  reserved: { en: "Demo reservation completed", hi: "डेमो रिज़र्वेशन पूरा", kn: "ಡೆಮೊ ಕಾಯ್ದಿರಿಸುವಿಕೆ ಪೂರ್ಣ" },
  open: { en: "Open Swarm Caller", hi: "Swarm Caller खोलें", kn: "Swarm Caller ತೆರೆಯಿರಿ" },
};

/** Family live-share: a read-only view of someone else's search, updating in real time. */
export function Watch({ swarmId }: { swarmId: string }) {
  const [lang, setLang] = useState<Lang>("en");
  const [state, setState] = useState<"loading" | "live" | "ended">("loading");
  const [request, setRequest] = useState<SwarmRequest>();
  const [calls, setCalls] = useState<Record<string, CallState>>({});
  const [order, setOrder] = useState<string[]>([]);
  const [summary, setSummary] = useState<SwarmSummary>();
  const [source, setSource] = useState<"osm" | "demo">();
  const [reservedId, setReservedId] = useState<string>();
  const sock = useRef<Socket<ServerToClient, ClientToServer>>();

  useEffect(() => {
    const s: Socket<ServerToClient, ClientToServer> = io({ transports: ["websocket", "polling"] });
    sock.current = s;
    s.on("connect", () => s.emit("watch:join", { swarmId }));
    s.on("watch:snapshot", (snap) => {
      if (!snap) return setState("ended");
      const map: Record<string, CallState> = {};
      for (const c of snap.calls) map[c.placeId] = c;
      setRequest(snap.request);
      setCalls(map);
      setOrder(snap.calls.map((c) => c.placeId));
      setSummary(snap.summary);
      setSource(snap.source);
      setLang(snap.request.lang);
      setState("live");
    });
    s.on("call:update", ({ swarmId: id, call }) => {
      if (id !== swarmId) return;
      setCalls((m) => ({ ...m, [call.placeId]: call }));
    });
    s.on("swarm:firstBed", ({ swarmId: id }) => id === swarmId && playChime());
    s.on("swarm:done", (sum) => sum.swarmId === swarmId && setSummary(sum));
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
    return () => {
      s.disconnect();
    };
  }, [swarmId]);

  const list = order.map((id) => calls[id]).filter(Boolean);
  const replied = list.filter((c) => ["AVAILABLE", "MAYBE", "FULL"].includes(c.status)).length;
  const found = list.filter((c) => c.status === "AVAILABLE").length;
  const rankOf = useMemo(() => new Map(summary?.options.map((o, i) => [o.placeId, i]) ?? []), [summary]);
  const sorted = summary ? [...list].sort((a, b) => (rankOf.get(a.placeId) ?? 99) - (rankOf.get(b.placeId) ?? 99) || a.etaMin - b.etaMin) : list;

  return (
    <div className="mx-auto flex min-h-full max-w-[1400px] flex-col gap-4 p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="h-8 w-8" />
          <div>
            <p className="flex items-center gap-2 font-bold">
              Swarm Caller · {W.title[lang]}
              {state === "live" && !summary && <span className="inline-flex items-center gap-1 rounded-full bg-bad px-2 py-0.5 text-xs font-semibold text-white"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />LIVE</span>}
            </p>
            <p className="text-xs text-ink-soft">{W.sub[lang]}</p>
          </div>
        </div>
        <div className="flex rounded-full border border-line p-0.5 text-xs font-semibold">
          {(["en", "hi", "kn"] as Lang[]).map((l) => (
            <button key={l} onClick={() => setLang(l)} className={`rounded-full px-2.5 py-1 ${lang === l ? "bg-brand text-white" : "text-ink-soft"}`}>
              {l === "en" ? "EN" : l === "hi" ? "हिं" : "ಕ"}
            </button>
          ))}
        </div>
      </header>

      {state === "loading" && <p className="rounded-xl bg-card p-6 text-center text-sm text-ink-soft">{W.loading[lang]}</p>}
      {state === "ended" && (
        <div className="rounded-xl bg-card p-6 text-center text-sm">
          <p>{W.ended[lang]}</p>
          <a href="/" className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 font-semibold text-white">{W.open[lang]}</a>
        </div>
      )}

      {state === "live" && request && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-brand-soft px-3 py-1 font-semibold text-brand">
              {NEED_SHORT[request.need][lang]}
              {request.needDetail ? `: ${request.needDetail}` : ""}
            </span>
            <span className="rounded-full bg-brand-soft px-3 py-1 font-semibold text-brand">📍 {request.origin.label}</span>
            {request.govtOnly && <span className="rounded-full bg-brand-soft px-3 py-1 font-semibold text-brand">{UI.govtChip[lang]}</span>}
            <span className="text-ink-soft">
              {summary ? W.done[lang] : W.calling[lang]} · {fmt.replied(lang, replied, list.length)} · {fmt.bedsFound(lang, found)}
            </span>
          </div>

          {summary && summary.options.length > 0 && (
            <div className="rounded-2xl border border-line bg-card p-4">
              <p className="mb-2 text-sm font-bold">{W.best[lang]}</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {summary.options.map((o, i) => (
                  <div key={o.placeId} className={`rounded-xl border p-3 text-sm ${o.status === "AVAILABLE" ? "border-ok bg-ok-soft/40" : "border-line"}`}>
                    <p className="font-semibold">
                      {i + 1}. {o.place.name}
                    </p>
                    <p className="text-xs text-ink-soft">
                      {o.place.area} · {fmt.kmMin(lang, o.distanceKm, o.etaMin)}
                    </p>
                    <p className="mt-1">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_UI[o.status].cls}`}>{STATUS_LABEL[o.status][lang]}</span>{" "}
                      {o.status === "AVAILABLE" ? (o.contact ? `${UI.askFor[lang]} ${o.contact}` : "") : noteText(o.note, lang)}
                    </p>
                    {reservedId === o.placeId && <p className="mt-1 text-xs font-semibold text-ok">✓ {W.reserved[lang]}</p>}
                    {o.place.phone && (
                      <a href={`tel:${o.place.phone.replace(/[^+\d]/g, "")}`} className="mt-1 inline-block text-xs font-semibold text-brand">
                        📞 {o.place.phone}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="relative h-[260px] overflow-hidden rounded-2xl border border-line sm:h-[360px]">
            <SwarmMap origin={request.origin} calls={calls} order={order} />
          </div>
          {source && (
            <p className={`rounded-xl px-3 py-2 text-xs ${source === "osm" ? "bg-call-soft" : "bg-maybe-soft text-maybe"}`}>{source === "osm" ? `🗺 ${UI.realBanner[lang]}` : UI.demoBanner[lang]}</p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {sorted.map((c) => (
              <HospitalCard key={c.placeId} lang={lang} call={c} rank={rankOf.get(c.placeId)} listening={false} onListen={() => {}} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
