import { useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Headphones, Navigation, Phone, Square } from "lucide-react";
import { type CallState, type Lang, type RankedOption, type SwarmEngine, type SwarmSummary } from "@swarm/shared";
import DecryptedText from "./DecryptedText";
import { SubtleNumber } from "./ui";
import { LIVE_DETAIL, STATUS_LABEL, UI, fmt } from "../lib/i18n";
import { cellKind, isFinal, isLive } from "../lib/status";

gsap.registerPlugin(useGSAP);

interface Props {
  lang: Lang;
  calls: Record<string, CallState>;
  order: string[];
  origin?: { lat: number; lng: number };
  summary?: SwarmSummary;
  preparedAt?: number;
  wide: boolean;
  searching: boolean;
  engine?: SwarmEngine;
  elapsed: number;
  holdId?: string;
  holding: boolean;
  holdKept?: boolean | null;
  listeningInId?: string;
  /** A "Maybe" hospital being called again. */
  recheckingId?: string;
  /** Family live-share: no Call / Directions / Listen buttons. */
  readOnly?: boolean;
  onCall?: (o: RankedOption) => void;
  onDirections?: (o: RankedOption) => void;
  onListen?: (placeId: string) => void;
}

const asOption = (c: CallState): RankedOption => ({
  placeId: c.placeId,
  place: c.place,
  status: c.status,
  distanceKm: c.distanceKm,
  etaMin: c.etaMin,
  contact: c.contact,
  note: c.note,
  timeHint: c.timeHint,
  proof: c.proof,
});

export function Chart(p: Props) {
  const L = p.lang;
  const scope = useRef<HTMLElement>(null);
  const calls = p.order.map((id) => p.calls[id]).filter(Boolean);
  const rankOf = useMemo(() => {
    const m = new Map<string, number>();
    p.summary?.options.forEach((o, i) => m.set(o.placeId, i));
    return m;
  }, [p.summary]);
  const rows = useMemo(() => {
    if (!p.summary) return calls;
    return [...calls].sort((a, b) => (rankOf.get(a.placeId) ?? 9) - (rankOf.get(b.placeId) ?? 9) || a.distanceKm - b.distanceKm);
  }, [calls, p.summary, rankOf]);

  const answered = calls.filter((x) => ["AVAILABLE", "MAYBE", "FULL"].includes(x.status)).length;
  const beds = calls.filter((x) => x.status === "AVAILABLE").length;

  // The authored moment: "Chart prepared" stamps in and the ranked numbers print, once per search.
  useGSAP(
    () => {
      if (!p.preparedAt) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline();
        tl.fromTo(".prepared-stamp", { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)", duration: 0.55, ease: "power3.out" });
        tl.fromTo(".rank-num", { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2.2)", stagger: 0.09 }, "-=0.25");
      });
      return () => mm.revert();
    },
    { scope, dependencies: [p.preparedAt] },
  );

  const title = p.order.length ? (p.wide ? UI.chartWide[L] : UI.chartNear[L]) : UI.chartBefore[L];

  return (
    <section ref={scope} aria-labelledby="chart-title" className="min-w-0 rounded-2xl border border-rule bg-paper">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-rule px-4 pb-3 pt-4 sm:px-5">
        <div className="min-w-0">
          <h2 id="chart-title" className="text-lg font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          {!p.order.length && <p className="mt-0.5 max-w-[52ch] text-sm text-ink-2">{UI.chartBeforeSub[L]}</p>}
          {p.engine && (
            <p className="mt-0.5 text-xs text-ink-3">{p.engine.receptionist === "gemini" ? `${UI.engineGemini[L]}${p.engine.model ? ` (${p.engine.model})` : ""}` : UI.engineGenerator[L]}</p>
          )}
        </div>
        {p.order.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" aria-live="polite">
            <Counter value={calls.length} label={UI.called[L]} />
            <Counter value={answered} label={UI.answered[L]} />
            <Counter value={beds} label={beds === 1 && L === "en" ? "bed" : UI.beds[L]} strong={beds > 0} />
            <span className="num text-ink-3">{fmt.clock(p.elapsed)}</span>
            {p.preparedAt ? (
              <span className="prepared-stamp num rounded-md border border-ink px-2 py-0.5 text-xs font-bold uppercase tracking-[0.06em] text-ink">
                {UI.prepared[L]} {fmt.time(new Date(p.preparedAt))}
              </span>
            ) : p.searching ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-2">
                <span className="print-dot" aria-hidden /> {UI.calling[L]}
              </span>
            ) : null}
          </div>
        )}
      </header>

      <div role="table" aria-label={title} className="text-base">
        <div role="row" className="hidden grid-cols-[3rem_minmax(0,1fr)_4.5rem_5rem_9rem] gap-3 border-b border-rule bg-sheet px-5 py-2 text-xs font-semibold uppercase tracking-[0.05em] text-ink-3 md:grid">
          <span role="columnheader">{UI.colNo[L]}</span>
          <span role="columnheader">{UI.colHospital[L]}</span>
          <span role="columnheader" className="text-right">{UI.colKm[L]}</span>
          <span role="columnheader" className="text-right">{UI.colEta[L]}</span>
          <span role="columnheader">{UI.colStatus[L]}</span>
        </div>
        {p.order.length
          ? rows.map((c, i) => (
              <Row
                key={c.placeId}
                lang={L}
                call={c}
                index={i}
                rank={rankOf.get(c.placeId)}
                isHold={p.holdId === c.placeId}
                holding={p.holding}
                holdKept={p.holdKept}
                listening={p.listeningInId === c.placeId}
                rechecking={p.recheckingId === c.placeId}
                readOnly={p.readOnly}
                onCall={() => p.onCall?.(asOption(c))}
                onDirections={() => p.onDirections?.(asOption(c))}
                onListen={() => p.onListen?.(c.placeId)}
              />
            ))
          : (
              <div role="row" className="px-4 py-6 text-sm text-ink-3 md:px-5">
                <span role="cell">{UI.chartEmpty[L]}</span>
              </div>
            )}
      </div>
    </section>
  );
}

/** Government / Ayushman Bharat hospital (the "free care only" filter). */
function FreeCare({ lang }: { lang: Lang }) {
  return <span className="shrink-0 rounded border border-ok-solid/50 px-1.5 text-[11px] font-semibold text-ok">{UI.freeCare[lang]}</span>;
}

function Counter({ value, label, strong }: { value: number; label: string; strong?: boolean }) {
  return (
    <span className={strong ? "font-semibold text-ok" : "text-ink-2"}>
      <SubtleNumber value={value} className={strong ? "font-bold" : "font-semibold text-ink"} /> {label}
    </span>
  );
}

function StatusCell({ call, lang }: { call: CallState; lang: Lang }) {
  const kind = cellKind(call.status);
  const label = STATUS_LABEL[call.status][lang];
  if (isLive(call.status) || call.status === "QUEUED") {
    return (
      <span className="flex flex-col items-start gap-0.5">
        <span className="status status-LIVE">
          {call.status !== "QUEUED" && <span className="print-dot" aria-hidden />}
          {label}
        </span>
        {LIVE_DETAIL[call.status] && <span className="num text-[11px] text-ink-3">{LIVE_DETAIL[call.status]![lang]}</span>}
      </span>
    );
  }
  return (
    <span className={`status status-${kind}`}>
      {/* The print head: the status prints in once, when the call resolves (React Bits DecryptedText). */}
      {lang === "en" ? (
        <DecryptedText key={call.status} text={label.toUpperCase()} animateOn="view" sequential revealDirection="start" speed={28} characters="ABCDEFGHIJKLMNOPQRSTUVWXYZ#" />
      ) : (
        label
      )}
    </span>
  );
}

function Row(p: {
  lang: Lang;
  call: CallState;
  index: number;
  rank?: number;
  isHold: boolean;
  holding: boolean;
  holdKept?: boolean | null;
  listening: boolean;
  rechecking: boolean;
  readOnly?: boolean;
  onCall: () => void;
  onDirections: () => void;
  onListen: () => void;
}) {
  const L = p.lang;
  const c = p.call;
  const h = c.place;
  const [open, setOpen] = useState(false);
  const final = isFinal(c.status) && c.status !== "CANCELLED";
  const callable = c.status === "AVAILABLE" || c.status === "MAYBE";
  const ranked = p.rank !== undefined;
  const t0 = c.transcript[0]?.at ?? c.startedAt ?? 0;
  const detail =
    c.status === "AVAILABLE" ? (c.contact ? `${UI.askFor[L]} ${c.contact}` : undefined) : c.status === "MAYBE" ? (c.note ?? (c.timeHint ? `May have one ${c.timeHint}` : undefined)) : undefined;
  const tint = c.status === "AVAILABLE" ? "bg-ok-cell/35" : "";

  return (
    <div role="row" className={`t-acc border-b border-rule last:border-b-0 ${tint}`} data-open={String(open)}>
      <div className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-start gap-3 px-4 pb-2 pt-4 md:grid-cols-[3rem_minmax(0,1fr)_4.5rem_5rem_9rem] md:items-center md:px-5">
        <span role="cell" className="pt-0.5 md:pt-0">
          {ranked ? (
            <span className="rank-num num inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-base font-bold text-paper" aria-label={`Option ${p.rank! + 1}`}>
              {p.rank! + 1}
            </span>
          ) : (
            <span className="num text-sm text-ink-3">{String(p.index + 1).padStart(2, "0")}</span>
          )}
        </span>
        <span role="cell" className="min-w-0">
          <span className="flex items-center gap-2">
            <span className="line-clamp-2 font-semibold leading-snug" title={h.name}>
              {h.name}
            </span>
            {c.human && <span className="shrink-0 rounded bg-orange/20 px-1.5 text-[11px] font-semibold text-orange-ink">{UI.livePerson[L]}</span>}
            {h.freeCare && <FreeCare lang={L} />}
          </span>
          <span className="block text-sm text-ink-3">{h.area}</span>
          {/* Phone: the status stamp and distance on their own line, so the name keeps the full width. */}
          <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 md:hidden">
            <StatusCell call={c} lang={L} />
            <span className="num whitespace-nowrap text-sm text-ink-2">
              {fmt.km(c.distanceKm)} km · {c.etaMin} {UI.minutes[L]}
            </span>
          </span>
        </span>
        <span role="cell" className="num hidden text-right text-ink-2 md:block">{fmt.km(c.distanceKm)}</span>
        <span role="cell" className="num hidden text-right text-ink-2 md:block">
          {c.etaMin} <span className="text-xs text-ink-3">{UI.minutes[L]}</span>
        </span>
        <span role="cell" className="hidden md:block md:justify-self-start">
          <StatusCell call={c} lang={L} />
        </span>
      </div>

      {c.recent && !c.recent.skipped && !final && (
        <p className="pb-2 pl-[3.75rem] pr-4 text-xs text-ink-3 md:pl-[4.75rem] md:pr-5">
          {UI.recent[L]} <span className="font-semibold text-ink-2">{STATUS_LABEL[c.recent.status][L]}</span> {c.recent.minutesAgo} {UI.minAgo[L]}{" "}
          {c.recent.source === "desk" ? UI.fromDesk[L] : UI.fromSearch[L]}
        </p>
      )}
      {(final || c.transcript.length > 0) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3 pb-4 pl-[3.75rem] pr-4 md:pb-3 md:pl-[4.75rem] md:pr-5">
          {final && (detail || c.proof) && (
            <p className="min-w-0 flex-1 basis-full text-[0.9375rem] leading-snug md:basis-60">
              {detail && <span className={`font-semibold ${c.status === "AVAILABLE" ? "text-ok" : "text-maybe"}`}>{detail}. </span>}
              {c.proof && <span className="text-ink-2">“{c.proof}”</span>}
            </p>
          )}
          {p.rechecking && <p className="text-sm font-semibold text-ink-2">{UI.rechecking[L]}</p>}
          {p.isHold && (
            <p className={`text-sm font-semibold ${p.holding ? "text-ink-2" : p.holdKept ? "text-ok" : "text-bad"}`}>
              {p.holding ? UI.holdingNow[L] : p.holdKept ? UI.held[L] : p.holdKept === false ? (c.status === "AVAILABLE" ? UI.taken[L] : UI.notYet[L]) : UI.unconfirmed[L]}
            </p>
          )}
          <div className="row-actions grid w-full grid-cols-2 gap-2 md:ml-auto md:flex md:w-auto md:flex-wrap md:items-center">
            {callable && !p.readOnly && (
              <button type="button" className="btn btn-ink btn-sm" disabled={p.holding || p.rechecking} onClick={p.onCall}>
                <Phone aria-hidden className="h-4 w-4" /> {c.status === "AVAILABLE" ? UI.call[L] : UI.callAgain[L]}
              </button>
            )}
            {final && !p.readOnly && (
              <button type="button" className="btn btn-line btn-sm" onClick={p.onDirections}>
                <Navigation aria-hidden className="h-4 w-4" /> {UI.directions[L]}
              </button>
            )}
            {final && c.place.phone && !p.readOnly && (
              <a className="btn btn-line btn-sm" href={`tel:${c.place.phone.replace(/[^+\d]/g, "")}`}>
                <Phone aria-hidden className="h-4 w-4" /> {UI.callReal[L]}
              </a>
            )}
            <button type="button" className="t-acc-head btn btn-line btn-sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
              {UI.showCall[L]}
              <span className="t-acc-chevron" aria-hidden>
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M4 6.5L8 10.5L12 6.5" />
                </svg>
              </span>
            </button>
          </div>
        </div>
      )}

      <div className="t-acc-panel">
        <div className="t-acc-panel-inner">
          <div className="mx-4 mb-3 rounded-xl border border-rule bg-sheet p-3 md:ml-[4.75rem] md:mr-5">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-3">{UI.transcript[L]}</h3>
              <button type="button" className="btn btn-line btn-sm" onClick={p.onListen} disabled={!c.transcript.length} aria-pressed={p.listening}>
                {p.listening ? <Square aria-hidden className="h-3.5 w-3.5" /> : <Headphones aria-hidden className="h-4 w-4" />}
                {p.listening ? UI.stopListen[L] : UI.listen[L]}
              </button>
            </div>
            <ol className="max-h-64 space-y-1.5 overflow-y-auto text-sm leading-snug">
              {c.transcript.map((l, i) => (
                <li key={i} className="grid grid-cols-[3rem_minmax(0,1fr)] gap-2">
                  <span className="num pt-px text-xs text-ink-3">{fmt.clock(Math.max(0, Math.round((l.at - t0) / 1000)))}</span>
                  <span className={l.speaker === "system" ? "text-ink-3" : ""}>
                    {l.speaker !== "system" && <span className={`mr-1.5 font-semibold ${l.speaker === "agent" ? "text-orange-ink" : "text-ink"}`}>{l.speaker === "agent" ? "AI" : "Desk"}</span>}
                    {l.text}
                    {l.speaker === "hospital" && l.confidence !== undefined && l.confidence < 0.6 && (
                      <span className="num ml-1.5 rounded bg-bad-cell px-1 text-[11px] font-semibold text-bad">bad line {Math.round(l.confidence * 100)}%</span>
                    )}
                  </span>
                </li>
              ))}
              {!c.transcript.length && <li className="text-ink-3">{UI.waitingLine[L]}</li>}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
