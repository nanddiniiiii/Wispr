import { useEffect, useMemo, useState } from "react";
import { AREAS, NEED_SHORT, type Lang, type NeedKind, type Place, type RankedOption, type RouteStep } from "@swarm/shared";
import { useController } from "../flow/useController";
import { MicButton } from "./MicButton";
import { SwarmMap } from "./SwarmMap";
import { HospitalCard } from "./HospitalCard";
import { STATUS_UI, directionsUrl } from "../lib/status";
import { useInstall } from "../lib/install";
import { stepPhrase } from "../lib/directions";
import { shown } from "../lib/phrases";
import { Handover } from "./Handover";
import { EXAMPLES, REAL_TABLE, SETTINGS, STATUS_LABEL, UI, conditionText, fmt, noteText, watchLine } from "../lib/i18n";
import { useTheme } from "../lib/theme";



export function Caller() {
  const { state: s, c } = useController();
  const L = s.chipLang;
  const [typed, setTyped] = useState("");
  const [deskHelp, setDeskHelp] = useState(false);
  const [showType, setShowType] = useState(false);
  const [startedAt, setStartedAt] = useState<number>();
  const [now, setNow] = useState(Date.now());

  const [endedAt, setEndedAt] = useState<number>();
  useEffect(() => {
    if (s.phase === "swarming") {
      setStartedAt((t) => (endedAt ? Date.now() : (t ?? Date.now())));
      setEndedAt(undefined);
    } else if (startedAt && !endedAt) setEndedAt(Date.now());
    if (s.phase === "confirming" || s.phase === "idle") {
      setStartedAt(undefined);
      setEndedAt(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.phase]);
  useEffect(() => {
    if (s.phase !== "swarming") return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [s.phase]);
  useEffect(() => {
    if (s.error === "unsupported" || s.error === "mic-blocked") setShowType(true);
  }, [s.error]);

  const calls = s.order.map((id) => s.calls[id]).filter(Boolean);
  const replied = calls.filter((x) => ["AVAILABLE", "MAYBE", "FULL"].includes(x.status)).length;
  const beds = calls.filter((x) => x.status === "AVAILABLE").length;
  const elapsed = startedAt ? Math.max(0, Math.floor(((endedAt ?? now) - startedAt) / 1000)) : 0;
  const rankOf = useMemo(() => {
    const m = new Map<string, number>();
    s.summary?.options.forEach((o, i) => m.set(o.placeId, i));
    return m;
  }, [s.summary]);
  const sortedCalls = useMemo(() => {
    if (!s.summary) return calls;
    return [...calls].sort((a, b) => (rankOf.get(a.placeId) ?? 99) - (rankOf.get(b.placeId) ?? 99) || a.etaMin - b.etaMin);
  }, [calls, s.summary, rankOf]);

  const origin = s.draft.origin;
  const busy = s.phase === "swarming" || s.phase === "holding";
  const panelPlace: Place | undefined = s.panelPlaceId ? s.calls[s.panelPlaceId]?.place : undefined;

  return (
    <div className="flex min-h-full flex-col">
      <Header lang={L} onLang={c.setChipLang} testMode={s.testMode} onTest={c.toggleTestMode} interrupt={s.interruptByVoice} onInterrupt={c.toggleInterrupt} sounds={s.sounds} onSounds={c.toggleSounds} connected={s.connected} desks={s.desksOnline} />

      {s.emergency && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 bg-bad px-4 py-3 text-white">
          <p className="font-semibold">{UI.emergency[L]}</p>
          <div className="flex gap-2">
            <a href="tel:108" className="rounded-lg bg-white px-4 py-2 font-bold text-[#c0262d] shadow">{UI.call108[L]}</a>
            <button onClick={c.dismissEmergency} className="rounded-lg border border-white/60 px-3 py-2 text-sm">{UI.dismiss[L]}</button>
          </div>
        </div>
      )}
      {s.error && <ErrorBar error={s.error} lang={L} />}

      <main className={`mx-auto grid w-full max-w-[1400px] flex-1 gap-4 p-4 lg:grid-cols-[420px_1fr] ${s.phase !== "idle" ? "pb-28 lg:pb-4" : ""}`}>
        {/* ---------- Conversation column ---------- */}
        <section className="flex flex-col gap-4">
          <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">
            <div className="min-h-[96px]" aria-live="polite">
              <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand">
                Swarm Caller
                <span className="rounded-full bg-paper px-2 py-0.5 normal-case tracking-normal text-ink-soft">📍 {UI.prototype[L]}</span>
                {s.demo && <span className="rounded-full bg-maybe-soft px-2 py-0.5 normal-case tracking-normal text-maybe">{UI.demoBadge[L]}</span>}
              </p>
              <p className="mt-1 text-lg font-semibold leading-snug">
                {s.appSaid || UI.intro[L]}
              </p>
              {(s.interim || s.userSaid) && (
                <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-sm text-ink-soft">
                  <span className="font-semibold text-ink">{UI.you[L]}: </span>
                  {s.micOn && s.interim ? <span className="italic">{s.interim}…</span> : `“${s.userSaid}”`}
                </p>
              )}
            </div>

            <div className="mt-4 flex justify-center">
              <MicButton lang={L} micOn={s.micOn} speaking={s.speaking} onTap={c.micTap} disabled={s.error === "unsupported"} />
            </div>

            {/* Request read-back chips */}
            {(origin || s.draft.need) && s.phase !== "idle" && (
              <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs">
                {s.draft.need && <Chip>{NEED_SHORT[s.draft.need][L]}{s.draft.needDetail ? `: ${s.draft.needDetail}` : ""}</Chip>}
                {origin && <Chip>📍 {origin.label}</Chip>}
                {s.locating && <Chip>📍 …</Chip>}
                {s.draft.condition && <Chip>{conditionText(s.draft.condition, L)}</Chip>}
                {s.draft.govtOnly && <Chip>{UI.govtChip[L]}</Chip>}
                {s.draft.patientAge && <Chip>{s.draft.patientAge} {L === "hi" ? "साल" : L === "kn" ? "ವರ್ಷ" : "yrs"}</Chip>}
              </div>
            )}

            {/* Context actions */}
            <div className="mt-4">
              {s.phase === "idle" && (
                <div className="space-y-2">
                  <button onClick={() => void c.runDemo()} className="flex w-full items-center justify-center gap-3 rounded-xl bg-[#0f1b2d] px-4 py-3 text-white shadow ring-1 ring-white/10 hover:bg-[#1b2a40]">
                    <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">▶</span>
                    <span className="text-left">
                      <span className="block text-sm font-semibold">{UI.demoTitle[L]}</span>
                      <span className="block text-xs text-white/70">{UI.demoSub[L]}</span>
                    </span>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={c.useMyLocation} className="rounded-xl border border-brand px-3 py-2.5 text-sm font-semibold text-brand hover:bg-brand-soft">
                      {UI.useLocation[L]}
                    </button>
                    <button onClick={() => setDeskHelp(true)} className="rounded-xl border border-brand px-3 py-2.5 text-left text-sm font-semibold text-brand hover:bg-brand-soft">
                      📱 {UI.deskTitle[L]}
                      <span className="block text-[11px] font-normal text-ink-soft">{UI.deskSub[L]}</span>
                    </button>
                  </div>
                  <button
                    onClick={c.toggleGovt}
                    role="switch"
                    aria-checked={Boolean(s.draft.govtOnly)}
                    className={`w-full rounded-xl border px-3 py-2 text-sm font-semibold ${s.draft.govtOnly ? "border-brand bg-brand text-white" : "border-line text-ink-soft hover:border-brand"}`}
                  >
                    {UI.govtToggle[L]} {s.draft.govtOnly ? "✓" : ""}
                  </button>
                  <p className="pt-2 text-center text-xs font-medium text-ink-soft">{UI.orSay[L]}</p>
                  {EXAMPLES[L].map((e) => (
                    <button key={e} onClick={() => c.submitText(e)} className="block w-full rounded-lg border border-line px-3 py-2 text-left text-sm hover:border-brand hover:bg-brand-soft">
                      “{e}”
                    </button>
                  ))}
                </div>
              )}

              {s.phase === "askNeed" && (
                <div>
                  <p className="mb-2 text-center text-xs font-medium text-ink-soft">{UI.whatNeedTitle[L]}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {(["ICU", "ICU_VENTILATOR", "ER", "NICU", "OXYGEN", "BLOOD", "MEDICINE"] as NeedKind[]).map((n) => (
                      <button key={n} onClick={() => c.pickNeed(n)} className="rounded-full border border-brand px-3 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft">
                        {NEED_SHORT[n][L]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {s.phase === "askMedicine" && (
                <div>
                  <p className="mb-2 text-center text-xs font-medium text-ink-soft">{SETTINGS.whichMedicine[L]}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {["EpiPen (adrenaline)", "Snake antivenom", "Insulin", "Rabies vaccine", "Salbutamol inhaler", "Paracetamol"].map((m) => (
                      <button key={m} onClick={() => c.submitText(m)} className="rounded-full border border-brand px-3 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft">
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {s.phase === "askArea" && (
                <div>
                  <p className="mb-2 text-center text-xs font-medium text-ink-soft">{UI.orAnyPlace[L]}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button onClick={c.useMyLocation} className="rounded-full bg-brand px-3 py-1.5 text-sm font-semibold text-white">
                      {UI.useLocation[L]}
                    </button>
                    {(s.areaButtons.length ? s.areaButtons : AREAS).map((a) => (
                      <button key={a.id} onClick={() => c.pickArea(a.id)} className="rounded-full border border-brand px-3 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft">
                        {a.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {s.phase === "confirming" && (
                <div className="flex items-center justify-center gap-3">
                  {s.countdown > 0 && (
                    <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-brand text-lg font-bold text-brand" aria-label={`${UI.startsIn[L]} ${s.countdown}`}>
                      {s.countdown}
                    </span>
                  )}
                  <button onClick={() => c.submitText("stop")} className="rounded-lg border border-bad px-4 py-2 text-sm font-semibold text-bad">{UI.stop[L]}</button>
                  <button onClick={() => c.submitText("no")} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">{UI.changeArea[L]}</button>
                </div>
              )}

              {s.phase === "swarming" && (
                <div className="flex items-center justify-between rounded-lg bg-call-soft px-3 py-2 text-sm">
                  <span>
                    <b>{fmt.replied(L, replied, calls.length)}</b> · <b className="text-ok">{fmt.beds(L, beds)}</b> · {elapsed}s
                  </span>
                  <span className="flex gap-2">
                    {s.swarmId && (
                      <button onClick={() => void c.shareLive()} className="rounded-md bg-card px-3 py-1 font-semibold text-brand shadow-sm">
                        {UI.shareLiveShort[L]}
                      </button>
                    )}
                    <button onClick={() => c.submitText("stop")} className="rounded-md bg-card px-3 py-1 font-semibold text-bad shadow-sm">{UI.stop[L]}</button>
                  </span>
                </div>
              )}

              {s.panel === "directions" && panelPlace && (
                <DirectionsCard
                  lang={L}
                  place={panelPlace}
                  contact={s.summary?.options.find((o) => o.placeId === s.panelPlaceId)?.contact}
                  steps={s.route?.placeId === s.panelPlaceId ? (s.route?.steps ?? []) : []}
                  guideIndex={s.guide?.placeId === s.panelPlaceId ? s.guide?.index : undefined}
                  guideMode={s.guide?.mode}
                  held={s.holdTarget?.placeId === s.panelPlaceId && s.holdResult?.kept === true}
                  onGuide={() => {
                    const o = s.summary?.options.find((x) => x.placeId === s.panelPlaceId);
                    if (o) void c.startGuide(o);
                  }}
                  onStop={c.stopGuide}
                  onCard={() => c.showHandover(s.summary?.options.find((x) => x.placeId === s.panelPlaceId))}
                  onClose={c.closePanel}
                />
              )}
              {s.watch && (
                <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-brand bg-brand-soft px-3 py-2 text-xs">
                  <span>
                    <b className="text-brand">{UI.watchOn[L]}</b> · {watchLine(L, s.watch.ids.length, Math.max(0, Math.ceil((s.watch.nextAt - Date.now()) / 1000)), s.watch.round)}
                  </span>
                  <button onClick={c.stopWatch} className="rounded-md bg-card px-2 py-1 font-semibold text-bad">
                    {UI.stopWatching[L]}
                  </button>
                </div>
              )}
              {!s.watch && s.phase === "summary" && s.summary?.options.some((o) => o.status === "MAYBE") && (
                <button onClick={c.startWatch} className="mb-2 w-full rounded-lg border border-brand px-3 py-2 text-xs font-semibold text-brand hover:bg-brand-soft">
                  {UI.watchStart[L]}
                </button>
              )}
              {(s.phase === "summary" || s.phase === "holding" || s.phase === "done") && s.summary && (
                <Summary
                  lang={L}
                  options={s.summary.options}
                  holdId={s.holdTarget?.placeId}
                  recheckingId={s.recheckingId}
                  onCallAgain={(o) => c.callAgain(o)}
                  holdResult={s.holdResult?.kept}
                  holding={s.phase === "holding"}
                  question={s.question}
                  nextName={s.nextOption?.place.name}
                  elapsed={elapsed}
                  replied={s.summary.replied}
                  total={s.summary.total}
                  onCall={(i) => c.command(i === 0 ? "CALL_FIRST" : "CALL_NUMBER", i)}
                  onDirections={(o) => c.showDirections(o)}
                  onShare={() => c.command("SHARE")}
                  onWider={() => c.command("WIDER")}
                  onYes={() => c.command("YES")}
                  onNo={() => c.command("NO")}
                />
              )}

              {(s.phase === "done" || s.phase === "summary") && (
                <button onClick={c.reset} className="mt-3 w-full rounded-lg border border-line py-2 text-sm font-medium hover:bg-paper">{UI.newSearch[L]}</button>
              )}
            </div>

            <div className="mt-4 border-t border-line pt-3">
              {showType ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    c.submitText(typed);
                    setTyped("");
                  }}
                  className="flex gap-2"
                >
                  <input
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    placeholder={UI.typePlaceholder[L]}
                    aria-label="Type instead of speaking"
                    className="min-w-0 flex-1 rounded-lg border border-line bg-card px-3 py-2 text-sm focus:border-brand focus:outline-none"
                  />
                  <button className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white">{UI.send[L]}</button>
                </form>
              ) : (
                <button onClick={() => setShowType(true)} className="w-full text-center text-xs text-ink-soft underline">
                  {UI.typeInstead[L]}
                </button>
              )}
            </div>
          </div>

          {s.phase === "idle" && <HowItWorks lang={L} />}
        </section>

        {/* ---------- Swarm column ---------- */}
        <section className="flex min-w-0 flex-col gap-4">
          <div className="relative h-[240px] overflow-hidden rounded-2xl sm:h-[300px] border border-line shadow-sm lg:h-[380px]">
            <SwarmMap
              origin={origin}
              calls={s.calls}
              order={s.order}
              highlightId={s.route?.placeId}
              route={s.route?.points}
              guidePoint={s.guide && s.route?.placeId === s.guide.placeId ? s.route.steps[s.guide.index]?.at : undefined}
              onPick={(id) => c.listenIn(id)}
            />
            {calls.length > 0 && (
              <div className="pointer-events-none absolute left-3 top-3 z-[500] rounded-lg bg-card/95 px-3 py-2 text-xs shadow">
                <p className="font-semibold">
                  {s.phase === "holding" && s.holdTarget
                    ? fmt.holdingAt(L, s.holdTarget.place.name)
                    : busy
                      ? fmt.calling(L, calls.length)
                      : fmt.called(L, calls.length)}
                </p>
                <p className="text-ink-soft">
                  {fmt.replied(L, replied, calls.length)} · {fmt.bedsFound(L, beds)}{elapsed ? ` · ${elapsed}s` : ""}
                </p>
              </div>
            )}
          </div>

          {s.phase === "swarming" && !calls.length && (
            <div className="rounded-2xl border border-line bg-card p-4 text-center text-sm text-ink-soft">
              <span className="mr-2 inline-block h-3 w-3 animate-spin rounded-full border-2 border-brand border-t-transparent align-middle" />
              {UI.finding[L]}
            </div>
          )}
          {calls.length > 0 && s.source && (
            <p className={`rounded-xl px-3 py-2 text-xs ${s.source === "osm" ? "bg-call-soft text-ink" : "bg-maybe-soft text-maybe"}`}>
              {s.source === "osm" ? `🗺 ${UI.realBanner[L]}` : UI.demoBanner[L]}
            </p>
          )}
          {calls.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {sortedCalls.map((call) => (
                <HospitalCard key={call.placeId} lang={L} call={call} rank={rankOf.get(call.placeId)} listening={s.listeningInId === call.placeId} onListen={() => c.listenIn(call.placeId)} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-card p-6 text-center text-sm text-ink-soft">
              {UI.callsPlaceholder[L]}
            </div>
          )}
        </section>
      </main>

      {s.handover && <Handover info={s.handover} lang={L} onClose={c.closeHandover} />}
      {deskHelp && <DeskHelp lang={L} code={s.deskCode} desks={s.desksOnline} onClose={() => setDeskHelp(false)} />}
      {s.panel === "share" && <SharePanel lang={L} options={s.summary?.options ?? []} liveUrl={c.liveUrl()} onClose={c.closePanel} />}

      {s.phase !== "idle" && (
        <div className="fixed inset-x-0 bottom-0 z-[1500] border-t border-line bg-card/95 px-4 py-3 shadow-[0_-4px_16px_rgba(15,27,45,0.08)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <MicButton lang={L} size="md" micOn={s.micOn} speaking={s.speaking} onTap={c.micTap} disabled={s.error === "unsupported"} compact />
            <p className="line-clamp-2 min-w-0 flex-1 text-sm font-medium" aria-hidden>
              {s.micOn && s.interim ? <span className="italic text-ink-soft">{s.interim}…</span> : s.appSaid}
            </p>
            {s.phase === "swarming" && (
              <button onClick={() => c.submitText("stop")} className="shrink-0 rounded-lg border border-bad px-3 py-2 text-sm font-semibold text-bad">{UI.stop[L]}</button>
            )}
          </div>
        </div>
      )}

      <footer className="px-4 pb-4 text-center text-xs text-ink-soft">
        {UI.footer[L]}
      </footer>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-brand-soft px-2.5 py-1 font-medium text-brand">{children}</span>;
}

function Header(p: { lang: Lang; onLang: (l: Lang) => void; testMode: boolean; onTest: () => void; interrupt: boolean; onInterrupt: () => void; sounds: boolean; onSounds: () => void; connected: boolean; desks: number }) {
  const [open, setOpen] = useState(false);
  const { canInstall, install } = useInstall();
  const { theme, toggle } = useTheme();
  return (
    <header className="sticky top-0 z-[1000] border-b border-line bg-card/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3">
        <a href="/" className="flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="h-8 w-8" />
          <span>
            <span className="block whitespace-nowrap font-bold leading-tight">Swarm Caller</span>
            <span className="hidden text-xs text-ink-soft sm:block">{UI.tagline[p.lang]}</span>
          </span>
        </a>
        <div className="flex items-center gap-2">
          {canInstall && (
            <button onClick={() => void install()} className="hidden rounded-lg bg-brand px-2.5 py-1.5 text-xs font-semibold text-white sm:block">
              {UI.install[p.lang]}
            </button>
          )}
          <span className="hidden text-xs font-medium text-ink-soft md:inline" title={UI.langHelp[p.lang]}>
            {UI.langLabel[p.lang]}
          </span>
          <div role="radiogroup" aria-label={`${UI.langLabel[p.lang]}: ${UI.langHelp[p.lang]}`} title={UI.langHelp[p.lang]} className="flex rounded-full border border-line p-0.5 text-xs font-semibold">
            {(["en", "hi", "kn"] as Lang[]).map((l) => (
              <button key={l} role="radio" aria-checked={p.lang === l} onClick={() => p.onLang(l)} className={`rounded-full px-2.5 py-1 ${p.lang === l ? "bg-brand text-white" : "text-ink-soft"}`}>
                {l === "en" ? "EN" : l === "hi" ? "हिं" : "ಕ"}
              </button>
            ))}
          </div>
          <button
            onClick={toggle}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-base"
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
          <span title={p.connected ? "Connected" : "Connecting…"} className={`h-2.5 w-2.5 rounded-full ${p.connected ? "bg-ok" : "bg-maybe"}`} />
          <div className="relative">
            <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={UI.settings[p.lang]} className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold">
              ⚙︎<span className="hidden sm:inline"> {UI.settings[p.lang]}</span>
            </button>
            {open && (
              <div className="absolute right-0 mt-2 w-72 space-y-3 rounded-xl border border-line bg-card p-4 text-sm shadow-lg">
                <Toggle on={p.testMode} onClick={p.onTest} title={SETTINGS.testTitle[p.lang]} desc={SETTINGS.testDesc[p.lang]} />
                <p className="rounded-lg bg-paper p-2 text-xs text-ink-soft">
                  <b className="text-ink">{UI.langLabel[p.lang]}:</b> {UI.langHelp[p.lang]}
                </p>
                <Toggle on={theme === "dark"} onClick={toggle} title={UI.theme[p.lang]} desc={SETTINGS.themeDesc[p.lang]} />
                <Toggle on={p.sounds} onClick={p.onSounds} title={SETTINGS.soundsTitle[p.lang]} desc={SETTINGS.soundsDesc[p.lang]} />
                {canInstall && (
                  <button onClick={() => void install()} className="w-full rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white">{SETTINGS.installLong[p.lang]}</button>
                )}
                <Toggle on={p.interrupt} onClick={p.onInterrupt} title={SETTINGS.interruptTitle[p.lang]} desc={SETTINGS.interruptDesc[p.lang]} />
                <p className="rounded-lg bg-brand-soft px-3 py-2 text-xs font-semibold text-brand">
                  📱 {UI.deskTitle[p.lang]} <span className="font-normal">({p.desks})</span>
                  <span className="block font-normal text-ink-soft">{UI.deskSub[p.lang]}</span>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

function Toggle({ on, onClick, title, desc }: { on: boolean; onClick: () => void; title: string; desc: string }) {
  return (
    <button onClick={onClick} role="switch" aria-checked={on} className="flex w-full items-start gap-3 text-left">
      <span className={`mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${on ? "bg-brand" : "bg-line"}`}>
        <span className={`h-4 w-4 rounded-full bg-white shadow transition ${on ? "translate-x-4" : ""}`} />
      </span>
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-xs text-ink-soft">{desc}</span>
      </span>
    </button>
  );
}


function ErrorBar({ error, lang }: { error: NonNullable<ReturnType<typeof useController>["state"]["error"]>; lang: Lang }) {
  const msg: Record<typeof error, Record<Lang, string>> = {
    unsupported: {
      en: "Voice input needs Chrome or Edge. You can still type below.",
      hi: "आवाज़ के लिए Chrome या Edge चाहिए। आप नीचे टाइप कर सकते हैं।",
      kn: "ಧ್ವನಿಗೆ Chrome ಅಥವಾ Edge ಬೇಕು. ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಬಹುದು.",
    },
    "mic-blocked": {
      en: "Microphone is blocked. Allow it in the address bar, or type below.",
      hi: "माइक बंद है। एड्रेस बार में अनुमति दें, या नीचे टाइप करें।",
      kn: "ಮೈಕ್ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. ಅಡ್ರೆಸ್ ಬಾರ್‌ನಲ್ಲಿ ಅನುಮತಿಸಿ, ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.",
    },
    network: {
      en: "Speech recognition lost its connection. Tap the mic to try again, or type below.",
      hi: "आवाज़ पहचान का कनेक्शन टूट गया। माइक फिर टैप करें, या नीचे टाइप करें।",
      kn: "ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಸಂಪರ್ಕ ಕಳೆದುಕೊಂಡಿದೆ. ಮತ್ತೆ ಮೈಕ್ ಟ್ಯಾಪ್ ಮಾಡಿ, ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.",
    },
    server: {
      en: "Can't reach the Swarm Caller server. If it was asleep, wait a few seconds and try again.",
      hi: "सर्वर से जुड़ नहीं पा रहे। कुछ सेकंड रुककर फिर कोशिश करें।",
      kn: "ಸರ್ವರ್ ತಲುಪಲಾಗುತ್ತಿಲ್ಲ. ಕೆಲವು ಸೆಕೆಂಡು ಕಾದು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    },
  };
  return <div className="bg-maybe-soft px-4 py-2 text-center text-sm font-medium text-maybe">{msg[error][lang]}</div>;
}

function Summary(p: {
  lang: Lang;
  options: RankedOption[];
  holdId?: string;
  holdResult?: boolean | null;
  holding: boolean;
  question?: "wider" | "callNext" | "reserve";
  recheckingId?: string;
  onCallAgain: (o: RankedOption) => void;
  nextName?: string;
  elapsed: number;
  replied: number;
  total: number;
  onCall: (i: number) => void;
  onDirections: (o: RankedOption) => void;
  onShare: () => void;
  onWider: () => void;
  onYes: () => void;
  onNo: () => void;
}) {
  const L = p.lang;
  return (
    <div className="space-y-2">
      <p className="text-xs text-ink-soft">{fmt.answered(L, p.replied, p.total, p.elapsed)}</p>
      {p.options.length === 0 && <p className="rounded-lg bg-full-soft p-3 text-sm">{UI.noBedsNear[L]}</p>}
      {p.options.map((o, i) => {
        const h = o.place;
        const ui = STATUS_UI[o.status];
        const isHold = p.holdId === o.placeId;
        return (
          <div key={o.placeId} className={`rounded-xl border p-3 ${o.status === "AVAILABLE" ? "border-ok bg-ok-soft/40" : "border-line"}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {i + 1}. {h.name}
                </p>
                <p className="text-xs text-ink-soft">
                  {h.area} · {fmt.kmMin(L, o.distanceKm, o.etaMin)}
                </p>
                <p className="mt-1 text-sm">
                  {o.status === "AVAILABLE"
                    ? `${UI.bedFree[L]}${o.contact ? ` ${UI.askFor[L]} ${o.contact}` : ""}`
                    : o.note
                      ? noteText(o.note, L)
                      : UI.mayLater[L]}
                </p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ui.cls}`}>{STATUS_LABEL[o.status][L]}</span>
            </div>
            {p.recheckingId === o.placeId && <p className="mt-2 text-sm font-semibold text-call">{SETTINGS.rechecking[L]}</p>}
            {isHold && (
              <p className={`mt-2 text-sm font-semibold ${p.holding ? "text-call" : p.holdResult ? "text-ok" : "text-bad"}`}>
                {p.holding ? UI.holdingNow[L] : p.holdResult ? UI.held[L] : p.holdResult === false ? UI.taken[L] : UI.unconfirmed[L]}
              </p>
            )}
            <div className="mt-2 flex gap-2">
              <button disabled={p.holding} onClick={() => (o.status === "AVAILABLE" ? p.onCall(i) : p.onCallAgain(o))} className="rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                {o.status === "AVAILABLE" ? UI.holdBed[L] : UI.callAgain[L]}
              </button>
              {h.phone && (
                <a href={`tel:${h.phone.replace(/[^+\d]/g, "")}`} className="rounded-md border border-line px-3 py-1.5 text-xs font-semibold">
                  📞 {h.phone}
                </a>
              )}
              <button onClick={() => p.onDirections(o)} className="rounded-md border border-line px-3 py-1.5 text-xs font-semibold">
                {UI.directions[L]}
              </button>
            </div>
          </div>
        );
      })}
      {p.question && (
        <div className="rounded-xl border border-brand bg-brand-soft p-3 text-sm">
          <p className="font-semibold">{p.question === "reserve" && p.nextName ? SETTINGS.reserveQ(L, p.nextName) : p.question === "callNext" && p.nextName ? fmt.callQ(L, p.nextName) : UI.widerQ[L]}</p>
          <div className="mt-2 flex gap-2">
            <button onClick={p.onYes} className="rounded-md bg-brand px-4 py-1.5 font-semibold text-white">
              {UI.yes[L]}
            </button>
            <button onClick={p.onNo} className="rounded-md border border-line bg-card px-4 py-1.5 font-semibold">
              {UI.no[L]}
            </button>
          </div>
        </div>
      )}
      <div className="flex gap-2">
        <button onClick={p.onWider} className="flex-1 rounded-lg border border-line py-2 text-xs font-semibold">
          {UI.wider[L]}
        </button>
        <button onClick={p.onShare} className="flex-1 rounded-lg border border-line py-2 text-xs font-semibold">
          {UI.share[L]}
        </button>
      </div>
    </div>
  );
}

const D = {
  title: { en: "Directions to", hi: "रास्ता:", kn: "ದಾರಿ:" },
  guide: { en: "🔊 Speak the way", hi: "🔊 रास्ता बोलकर बताओ", kn: "🔊 ದಾರಿ ಹೇಳಿ" },
  stop: { en: "■ Stop", hi: "■ रोकें", kn: "■ ನಿಲ್ಲಿಸಿ" },
  live: { en: "Live: follows your GPS and speaks each turn", hi: "लाइव: आपके GPS के साथ हर मोड़ बताता है", kn: "ಲೈವ್: ನಿಮ್ಮ GPS ಅನುಸರಿಸಿ ಪ್ರತಿ ತಿರುವು ಹೇಳುತ್ತದೆ" },
  preview: { en: "Preview: reading the route aloud", hi: "पूर्वावलोकन: रास्ता पढ़कर सुना रहे हैं", kn: "ಮುನ್ನೋಟ: ದಾರಿ ಓದಿ ಹೇಳುತ್ತಿದೆ" },
  card: { en: "🪪 Handover card", hi: "🪪 हैंडओवर कार्ड", kn: "🪪 ಹಸ್ತಾಂತರ ಕಾರ್ಡ್" },
  loading: { en: "Getting the road route…", hi: "सड़क का रास्ता ले रहे हैं…", kn: "ರಸ್ತೆ ದಾರಿ ಪಡೆಯುತ್ತಿದ್ದೇವೆ…" },
};

function DirectionsCard(p: {
  lang: Lang;
  place: Place;
  contact?: string;
  steps: RouteStep[];
  guideIndex?: number;
  guideMode?: "live" | "preview";
  held: boolean;
  onGuide: () => void;
  onStop: () => void;
  onCard: () => void;
  onClose: () => void;
}) {
  const L = p.lang;
  const guiding = p.guideIndex !== undefined;
  return (
    <div className="mb-3 rounded-xl border border-brand bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-brand">🧭 {D.title[L]}</p>
          <p className="truncate font-bold">{p.place.name}</p>
          <p className="text-xs text-ink-soft">
            {p.place.area}
            {p.contact ? ` · ${UI.askFor[L]} ${p.contact}` : ""}
          </p>
        </div>
        <button onClick={p.onClose} aria-label="Close" className="rounded-md px-2 text-lg leading-none text-ink-soft hover:bg-paper">
          ×
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {guiding ? (
          <button onClick={p.onStop} className="rounded-md border border-bad px-3 py-1.5 text-xs font-semibold text-bad">
            {D.stop[L]}
          </button>
        ) : (
          <button onClick={p.onGuide} disabled={!p.steps.length} className="rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
            {D.guide[L]}
          </button>
        )}
        <a href={directionsUrl(p.place.lat, p.place.lng)} target="_blank" rel="noreferrer" className="rounded-md border border-line px-3 py-1.5 text-xs font-semibold">
          Google Maps ↗
        </a>
        {p.place.phone && (
          <a href={`tel:${p.place.phone.replace(/[^+\d]/g, "")}`} className="rounded-md border border-line px-3 py-1.5 text-xs font-semibold">
            📞 {p.place.phone}
          </a>
        )}
        {p.held && (
          <button onClick={p.onCard} className="rounded-md border border-brand px-3 py-1.5 text-xs font-semibold text-brand">
            {D.card[L]}
          </button>
        )}
      </div>
      {guiding && p.guideMode && <p className="mt-2 text-[11px] font-semibold text-call">{p.guideMode === "live" ? D.live[L] : D.preview[L]}</p>}
      {p.steps.length ? (
        <ol className="mt-2 max-h-40 space-y-1 overflow-y-auto text-xs">
          {p.steps.map((st, i) => (
            <li key={i} className={`rounded px-2 py-1 ${i === p.guideIndex ? "bg-brand text-white" : i < (p.guideIndex ?? -1) ? "text-ink-soft line-through" : ""}`}>
              {i + 1}. {shown(stepPhrase(st, p.place.name), L)}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-xs text-ink-soft">{D.loading[L]}</p>
      )}
      {!p.place.real && <p className="mt-2 text-[11px] text-ink-soft">Demo place.</p>}
    </div>
  );
}

function SharePanel({ lang, options, liveUrl, onClose }: { lang: Lang; options: RankedOption[]; liveUrl?: string; onClose: () => void }) {
  const text =
    (liveUrl ? `Follow the search live: ${liveUrl}\n\n` : "") +
    (options.length ? "Swarm Caller search (prototype, answers simulated):\n" : "") +
    options
      .map((o, i) => {
        const h = o.place;
        return `${i + 1}. ${h.name}, ${h.area} (${o.distanceKm} km, ~${o.etaMin} min): ${o.status === "AVAILABLE" ? `available${o.contact ? `, ask for ${o.contact}` : ""}` : (o.note ?? `maybe ${o.timeHint ?? "later"}`)}${h.phone ? `, phone ${h.phone}` : ""}`;
      })
      .join("\n");
  return (
    <Modal onClose={onClose} title={liveUrl ? UI.shareLive[lang] : UI.share[lang]}>
      {liveUrl && (
        <div className="mb-3 rounded-lg border border-brand bg-brand-soft p-3 text-sm">
          <p className="font-semibold text-brand">📡 {liveUrl}</p>
          <p className="mt-1 text-xs text-ink-soft">{UI.liveLinkHelp[lang]}</p>
          <button onClick={() => void navigator.clipboard?.writeText(liveUrl)} className="mt-2 rounded-md border border-brand bg-card px-3 py-1 text-xs font-semibold text-brand">
            Copy link
          </button>
        </div>
      )}
      <pre className="whitespace-pre-wrap rounded-lg bg-paper p-3 text-xs">{text}</pre>
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="mt-4 block rounded-lg bg-[#1f9d55] py-3 text-center font-semibold text-white">
        WhatsApp ↗
      </a>
    </Modal>
  );
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-black/50 p-4 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="fade-in w-full max-w-md rounded-2xl border border-line bg-card p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-md px-2 text-xl leading-none text-ink-soft hover:bg-paper">
            ×
          </button>
        </div>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}

function HowItWorks({ lang }: { lang: Lang }) {
  const steps = [
    ["1", UI.how1[lang], UI.how1d[lang]],
    ["2", UI.how2[lang], UI.how2d[lang]],
    ["3", UI.how3[lang], UI.how3d[lang]],
  ];
  return (
    <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">
      <h2 className="text-sm font-bold">{UI.howTitle[lang]}</h2>
      <ol className="mt-3 space-y-3">
        {steps.map(([n, t, d]) => (
          <li key={n} className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{n}</span>
            <span>
              <span className="block text-sm font-semibold">{t}</span>
              <span className="block text-xs text-ink-soft">{d}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 rounded-xl bg-ok-soft/60 p-3">
        <p className="text-xs font-bold text-ok">{UI.testedTitle[lang]}</p>
        <p className="mt-1 text-xs text-ink">{UI.testedBody[lang]}</p>
        <a href="https://github.com/nanddiniiiii/Wispr/blob/main/docs/EVALUATION.md" target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-brand underline">
          {SETTINGS.evalLink[lang]}
        </a>
      </div>
      <details className="mt-3 rounded-xl border border-line p-3 text-xs">
        <summary className="cursor-pointer font-bold">{UI.underTitle[lang]}</summary>
        <table className="mt-2 w-full text-left">
          <tbody className="align-top [&_td]:py-1 [&_td]:pr-2">
            {REAL_TABLE.map((r) => (
              <tr key={r.stage.en}>
                <td className="font-semibold">{r.stage[lang]}</td>
                <td>{r.where[lang]}</td>
                <td className={r.real ? "text-ok" : "text-maybe"}>{r.real ? SETTINGS.real[lang] : SETTINGS.simulated[lang]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <a href="https://github.com/nanddiniiiii/Wispr/blob/main/docs/HOW_IT_WORKS.md" target="_blank" rel="noreferrer" className="mt-1 inline-block font-semibold text-brand underline">
          {SETTINGS.walkthrough[lang]}
        </a>
      </details>
    </div>
  );
}

function DeskHelp({ lang, code, desks, onClose }: { lang: Lang; code: string; desks: number; onClose: () => void }) {
  const url = `${window.location.origin}/desk/${code}`;
  const steps: Record<Lang, string[]> = {
    en: [
      `On a second phone, open ${url} in Chrome and allow the microphone. Keep it open.`,
      "On this device, ask for something, e.g. “ICU bed near Malleshwaram”.",
      "The second phone rings as the nearest hospital. Tap Answer and reply out loud, e.g. “Yes, one bed is free, ask for Dr. Rao”.",
      "Watch that hospital's card here turn green with your answer and contact name.",
    ],
    hi: [
      `दूसरे फ़ोन पर Chrome में ${url} खोलें और माइक की अनुमति दें। इसे खुला रखें।`,
      "इस डिवाइस पर कुछ माँगें, जैसे “मल्लेश्वरम के पास ICU बेड”।",
      "दूसरा फ़ोन सबसे पास के अस्पताल की तरह बजेगा। जवाब दें पर टैप करें और बोलकर जवाब दें, जैसे “हाँ जी, एक बेड खाली है, डॉक्टर राव से मिलिए”।",
      "यहाँ उस अस्पताल का कार्ड आपके जवाब के साथ हरा हो जाएगा।",
    ],
    kn: [
      `ಎರಡನೇ ಫೋನ್‌ನಲ್ಲಿ Chrome ನಲ್ಲಿ ${url} ತೆರೆಯಿರಿ, ಮೈಕ್ ಅನುಮತಿಸಿ. ಅದನ್ನು ತೆರೆದೇ ಇಡಿ.`,
      "ಈ ಸಾಧನದಲ್ಲಿ ಏನಾದರೂ ಕೇಳಿ, ಉದಾ “ಮಲ್ಲೇಶ್ವರಂ ಹತ್ತಿರ ICU ಬೆಡ್”.",
      "ಎರಡನೇ ಫೋನ್ ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆಯಾಗಿ ರಿಂಗ್ ಆಗುತ್ತದೆ. ಉತ್ತರಿಸಿ ಒತ್ತಿ, ಮಾತನಾಡಿ ಉತ್ತರಿಸಿ.",
      "ಇಲ್ಲಿ ಆ ಆಸ್ಪತ್ರೆಯ ಕಾರ್ಡ್ ನಿಮ್ಮ ಉತ್ತರದೊಂದಿಗೆ ಹಸಿರಾಗುತ್ತದೆ.",
    ],
  };
  return (
    <Modal onClose={onClose} title={`📱 ${UI.deskTitle[lang]}`}>
      <ol className="list-decimal space-y-2 pl-5 text-sm">
        {steps[lang].map((st) => (
          <li key={st}>{st}</li>
        ))}
      </ol>
      <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-center text-sm">
        Pairing code <b className="ml-1 font-mono text-lg tracking-widest">{code}</b>
        <span className="block text-xs text-ink-soft">Only your searches ring desks with this code.</span>
      </p>
      <p className={`mt-2 rounded-lg px-3 py-2 text-xs font-semibold ${desks ? "bg-ok-soft text-ok" : "bg-paper text-ink-soft"}`}>
        {desks ? `✓ ${desks} desk${desks > 1 ? "s" : ""} connected and ready` : "No desk connected yet"}
      </p>
      <div className="mt-3 flex gap-2">
        <button onClick={() => void navigator.clipboard?.writeText(url)} className="flex-1 rounded-lg border border-line py-2 text-sm font-semibold">
          Copy desk link
        </button>
        <a href={`/desk/${code}`} target="_blank" rel="noreferrer" className="flex-1 rounded-lg bg-brand py-2 text-center text-sm font-semibold text-white">
          Open desk here ↗
        </a>
      </div>
    </Modal>
  );
}
