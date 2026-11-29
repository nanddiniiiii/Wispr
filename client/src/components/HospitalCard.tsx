import { useEffect, useRef } from "react";
import type { CallState, Lang } from "@swarm/shared";
import { STATUS_LABEL, UI, fmt, noteText, recentText } from "../lib/i18n";
import { STATUS_UI, isLive } from "../lib/status";

interface Props {
  call: CallState;
  listening: boolean;
  onListen: () => void;
  rank?: number;
  lang: Lang;
}

export function HospitalCard({ call, listening, onListen, rank, lang }: Props) {
  const h = call.place;
  const ui = STATUS_UI[call.status];
  const live = isLive(call.status);
  const scroller = useRef<HTMLDivElement>(null);
  const lines = call.transcript;

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [lines.length]);

  return (
    <article
      className={`fade-in flex flex-col rounded-xl border bg-card p-3 shadow-sm transition ${
        call.status === "AVAILABLE" ? "border-ok ring-2 ring-ok/25" : "border-line"
      }`}
    >
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold" title={h.name}>
            {rank !== undefined && <span className="mr-1 text-ok">#{rank + 1}</span>}
            <span aria-hidden className="mr-1">{h.kind === "pharmacy" ? "💊" : h.kind === "blood_bank" ? "🩸" : "🏥"}</span>
            {h.name}
          </h3>
          <p className="text-xs text-ink-soft">
            {h.area} · {fmt.kmMin(lang, call.distanceKm, call.etaMin)}
            {call.byRoad && <span title="Real road distance and drive time"> 🛣</span>}
            {call.human && <span className="ml-1 rounded bg-brand-soft px-1 font-medium text-brand">{UI.livePerson[lang]}</span>}
          </p>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold ${ui.cls}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${ui.dot} ${live ? "animate-pulse" : ""}`} />
          {STATUS_LABEL[call.status][lang]}
        </span>
      </header>

      {call.recent && (
        <p className="mt-1 rounded-md bg-brand-soft px-2 py-1 text-[11px] font-medium text-brand" title="Shared availability memory: answers from the last 30 minutes">
          {recentText(call.recent, lang)}
        </p>
      )}
      <div ref={scroller} className="mt-2 h-24 space-y-1 overflow-y-auto rounded-lg bg-paper p-2 text-xs leading-snug" aria-live="polite">
        {lines.length === 0 && <p className="text-ink-soft">{call.status === "QUEUED" ? UI.waiting[lang] : UI.dialling[lang]}</p>}
        {lines.map((l, i) => (
          <p key={i} className={l.speaker === "system" ? "italic text-ink-soft" : ""}>
            {l.speaker !== "system" && (
              <span className={`mr-1 font-semibold ${l.speaker === "agent" ? "text-brand" : "text-ink"}`}>{l.speaker === "agent" ? "AI:" : "Desk:"}</span>
            )}
            {l.text}
            {l.speaker === "hospital" && l.confidence !== undefined && l.confidence < 0.6 && (
              <span className="ml-1 rounded bg-bad-soft px-1 text-[10px] font-semibold text-bad">bad line {Math.round(l.confidence * 100)}%</span>
            )}
          </p>
        ))}
      </div>

      {["AVAILABLE", "MAYBE", "FULL", "NO_ANSWER"].includes(call.status) && !call.human && (
        <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-soft">{UI.simulated[lang]}</p>
      )}
      <footer className="mt-2 flex items-center justify-between gap-2 text-xs">
        <p className="min-w-0 truncate text-ink-soft">
          {call.status === "AVAILABLE" && call.contact ? (
            <span className="font-medium text-ok">{UI.askFor[lang]} {call.contact}</span>
          ) : (
            call.note ? noteText(call.note, lang) : call.timeHint ? UI.mayLater[lang] : ""
          )}
        </p>
        {h.phone && (
          <a href={`tel:${h.phone.replace(/[^+\d]/g, "")}`} className="shrink-0 rounded-md border border-line px-2 py-1 font-medium hover:bg-paper" title={`Real number from OpenStreetMap: ${h.phone}`}>
            📞
          </a>
        )}
        <button
          type="button"
          onClick={onListen}
          disabled={!lines.length}
          className="shrink-0 rounded-md border border-line px-2 py-1 font-medium hover:bg-paper disabled:opacity-40"
          aria-pressed={listening}
        >
          {listening ? UI.stopListen[lang] : UI.listen[lang]}
        </button>
      </footer>
    </article>
  );
}
