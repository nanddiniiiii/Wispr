import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Copy, IdCard, LocateFixed, Moon, Navigation, Phone, Play, Share2, SlidersHorizontal, Square, Sun, Volume2, X } from "lucide-react";
import QRCode from "qrcode";
import { NEED_KINDS, NEED_SHORT, type Lang, type Place, type RouteStep } from "@swarm/shared";
import { useController } from "../flow/useController";
import { MicButton } from "./MicButton";
import { SwarmMap } from "./SwarmMap";
import { Chart } from "./Chart";
import { Dropdown, LangTabs, TextSwap, Toggle } from "./ui";
import { directionsUrl } from "../lib/status";
import { useInstall } from "../lib/install";
import { EXAMPLES, UI, fmt } from "../lib/i18n";
import { useTheme } from "../lib/theme";
import { appliedProcessing } from "../voice/mic";
import { Handover } from "./Handover";
import { stepPhrase } from "../lib/directions";

export function Caller() {
  const { state: s, c } = useController();
  const L = s.chipLang;
  const [typed, setTyped] = useState("");
  const [showType, setShowType] = useState(false);
  const [startedAt, setStartedAt] = useState<number>();
  const [endedAt, setEndedAt] = useState<number>();
  const [now, setNow] = useState(Date.now());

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
  useEffect(() => {
    if (s.tapHint && s.phase === "idle") setShowType(true);
  }, [s.tapHint, s.phase]);
  // On a phone the map sits below the request card: bring it into view when the calls start, so the
  // call lines lighting up are visible. The bottom bar keeps the spoken text and the Stop button.
  useEffect(() => {
    if (s.phase !== "swarming" || window.innerWidth >= 1024) return;
    const id = setTimeout(() => document.getElementById("swarm-map")?.scrollIntoView({ behavior: "smooth", block: "start" }), 600);
    return () => clearTimeout(id);
  }, [s.phase]);

  const elapsed = startedAt ? Math.max(0, Math.floor(((endedAt ?? now) - startedAt) / 1000)) : 0;
  const origin = s.draft.origin;
  const panelPlace: Place | undefined = s.panel === "directions" && s.panelPlaceId ? (s.calls[s.panelPlaceId]?.place ?? s.holdTarget?.place) : undefined;
  const panelCall = s.panelPlaceId ? s.calls[s.panelPlaceId] : undefined;
  const caption = s.appSaid || UI.intro[L];
  const onPick = useMemo(() => (id: string) => c.listenIn(id), [c]);

  return (
    <div className="flex min-h-full flex-col">
      <Header lang={L} onLang={c.setChipLang} />

      {s.emergency && (
        <div role="alert" className="border-b border-bad-solid bg-bad-solid text-white">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <p className="flex items-center gap-2.5 text-lg font-bold">
              <AlertTriangle aria-hidden className="h-6 w-6 shrink-0" />
              <span>
                {UI.emergency[L]} <span className="font-medium opacity-90">{UI.emergencySub[L]}</span>
              </span>
            </p>
            <div className="flex gap-2">
              <a href="tel:108" className="btn min-h-[48px] bg-white px-5 text-lg font-bold text-[#a3141b]">
                <Phone aria-hidden className="h-5 w-5" /> {UI.call108[L]}
              </a>
              <button onClick={c.dismissEmergency} className="btn border-white/60 text-white" aria-label={UI.dismiss[L]}>
                <X aria-hidden className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}
      {s.error && <ErrorBar error={s.error} lang={L} />}

      <main className={`mx-auto grid w-full max-w-[1440px] flex-1 gap-4 px-4 py-4 sm:px-6 items-start lg:grid-cols-[380px_minmax(0,1fr)] wide:grid-cols-[380px_minmax(0,1fr)_minmax(0,1.15fr)] ${s.phase !== "idle" ? "pb-28 lg:pb-6" : ""}`}>
        {/* ---------- Conversation ---------- */}
        <section aria-label="Conversation" className="flex flex-col gap-4 lg:row-span-2 wide:row-span-1">
          <div className="rounded-2xl border border-rule bg-paper p-5 sm:p-6">
            <div className="min-h-[7.5rem]" aria-live="polite">
              {s.demo && <p className="mb-2 inline-flex rounded-md bg-orange/20 px-2 py-0.5 text-xs font-semibold text-orange-ink">{UI.demoBadge[L]}</p>}
              <p className="text-[1.375rem] font-semibold leading-[1.3] tracking-[-0.01em] sm:text-[1.5rem]">
                <TextSwap text={caption} />
              </p>
              {(s.interim || s.userSaid) && (
                <p className="mt-3 text-[0.9375rem] leading-snug text-ink-2">
                  <span className="font-semibold text-ink">{UI.you[L]}: </span>
                  {s.micOn && s.interim ? <span>{s.interim}…</span> : `“${s.userSaid}”`}
                  {s.heardVia === "sarvam" && !s.micOn && <span className="num ml-1.5 text-[11px] text-ink-3">Sarvam</span>}
                </p>
              )}
            </div>

            {(s.draft.need || origin) && s.phase !== "idle" && (
              <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-y border-rule py-2.5 text-sm">
                {s.draft.need && <span className="font-semibold">{s.draft.needDetail ? `${NEED_SHORT[s.draft.need][L]}: ${s.draft.needDetail}` : NEED_SHORT[s.draft.need][L]}</span>}
                {origin && (
                  <>
                    <span className="text-ink-3" aria-hidden>·</span>
                    <span>{origin.label}</span>
                  </>
                )}
                {s.locating && <span className="text-ink-3">…</span>}
                {s.draft.condition && (
                  <>
                    <span className="text-ink-3" aria-hidden>·</span>
                    <span className="text-ink-2">{s.draft.condition}</span>
                  </>
                )}
                {s.draft.patientAge && (
                  <>
                    <span className="text-ink-3" aria-hidden>·</span>
                    <span className="num text-ink-2">{s.draft.patientAge} y</span>
                  </>
                )}
              </p>
            )}

            <div className="mt-6">
              <MicButton lang={L} micOn={s.micOn} speaking={s.speaking} onTap={c.micTap} disabled={s.error === "unsupported"} />
            </div>

            <div className="mt-5">
              {s.phase === "idle" && (
                <div className="space-y-3">
                  <button onClick={() => void c.runDemo()} className="btn btn-line w-full justify-start !px-4 !py-3">
                    <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange text-[#1b1a16]">
                      <Play className="h-4 w-4" fill="currentColor" />
                    </span>
                    <span className="text-left">
                      <span className="block">{UI.demoTitle[L]}</span>
                      <span className="block text-xs font-normal opacity-75">{UI.demoSub[L]}</span>
                    </span>
                  </button>
                  <button onClick={c.useMyLocation} className="btn btn-line w-full">
                    <LocateFixed aria-hidden className="h-4 w-4" /> {UI.useLocation[L]}
                  </button>
                  <div className="border-y border-rule py-1">
                    <Toggle on={Boolean(s.draft.govtOnly)} onClick={c.toggleGovt} title={UI.govtToggle[L]} desc={UI.govtToggleSub[L]} />
                  </div>
                  <p className="pt-2 text-sm font-medium text-ink-3">{UI.orSay[L]}</p>
                  <ul className="examples">
                    {EXAMPLES[L].map((e) => (
                      <li key={e}>
                        <button onClick={() => c.submitText(e)}>
                          <span>{e}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {s.phase === "askNeed" && (
                <div className={s.tapHint ? "rounded-xl ring-2 ring-orange ring-offset-4 ring-offset-paper" : ""}>
                  <p className="mb-2 text-sm font-medium text-ink-3">{UI.whichBed[L]}</p>
                  <div className="grid gap-2">
                    {NEED_KINDS.map((n) => (
                      <button key={n} onClick={() => c.pickNeed(n)} className="btn btn-line justify-start">
                        {NEED_SHORT[n][L]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {s.phase === "askMedicine" && (
                <div className={s.tapHint ? "rounded-xl ring-2 ring-orange ring-offset-4 ring-offset-paper" : ""}>
                  <p className="mb-2 text-sm font-medium text-ink-3">{UI.whichMedicine[L]}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {["Insulin", "Antivenom", "EpiPen", "Rabies vaccine"].map((m) => (
                      <button key={m} onClick={() => c.submitText(m)} className="btn btn-line justify-start">
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {s.phase === "askArea" && (
                <div className={s.tapHint ? "rounded-xl ring-2 ring-orange ring-offset-4 ring-offset-paper" : ""}>
                  <p className="mb-2 text-sm font-medium text-ink-3">{s.areaButtonsKind === "guess" ? UI.pickBest[L] : UI.pickArea[L]}</p>
                  <div className={`grid gap-2 ${s.areaButtonsKind === "guess" ? "grid-cols-1" : "grid-cols-2"}`}>
                    {(s.areaButtons.length ? s.areaButtons : []).map((a) => (
                      <button key={a.id} onClick={() => c.pickArea(a.id)} className={`btn ${s.areaButtonsKind === "guess" ? "btn-ink" : "btn-line"} justify-start`}>
                        {a.name}
                      </button>
                    ))}
                    <button onClick={c.useMyLocation} className="btn btn-line justify-start">
                      <LocateFixed aria-hidden className="h-4 w-4" /> {UI.useLocation[L]}
                    </button>
                  </div>
                </div>
              )}

              {s.phase === "confirming" && (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {s.countdown > 0 && <Countdown n={s.countdown} label={UI.startsIn[L]} />}
                  <button onClick={c.stopTap} className="btn btn-stop">{UI.stop[L]}</button>
                  <button onClick={c.changeArea} className="btn btn-line">{UI.changeArea[L]}</button>
                  <p className="w-full text-center text-sm text-ink-3">{UI.sayStop[L]}</p>
                </div>
              )}

              {s.phase === "swarming" && (
                <div className="space-y-2">
                  <button onClick={c.stopTap} className="btn btn-stop w-full">
                    {UI.stopAll[L]}
                  </button>
                  {s.swarmId && (
                    <button onClick={() => void c.shareLive()} className="btn btn-line w-full">
                      <Share2 aria-hidden className="h-4 w-4" /> {UI.shareLive[L]}
                    </button>
                  )}
                </div>
              )}

              {(s.phase === "summary" || s.phase === "holding" || s.phase === "done") && (
                <div className={`space-y-2 ${s.tapHint ? "rounded-xl ring-2 ring-orange ring-offset-4 ring-offset-paper" : ""}`}>
                  {s.question && (
                    <div className="rounded-xl border border-ink p-3">
                      <p className="font-semibold">
                        {(s.question === "callNext" || s.question === "reserve") && s.nextOption
                          ? s.question === "reserve"
                            ? `${UI.callKeep[L]}: ${s.nextOption.place.name}?`
                            : `${UI.call[L]} ${s.nextOption.place.name}?`
                          : UI.wider[L] + "?"}
                      </p>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <button onClick={() => c.command("YES")} className="btn btn-ink">{UI.yes[L]}</button>
                        <button onClick={() => c.command("NO")} className="btn btn-line">{UI.no[L]}</button>
                      </div>
                    </div>
                  )}
                  {s.summary && s.summary.options.length > 0 && !s.question && s.phase !== "done" && (
                    <button onClick={() => c.command("CALL_FIRST", 0)} disabled={s.phase === "holding"} className="btn btn-ink w-full">
                      <Phone aria-hidden className="h-4 w-4" /> {UI.callKeep[L]}: {s.summary.options[0].place.short ?? s.summary.options[0].place.name}
                    </button>
                  )}
                  {s.watch ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-maybe-solid/60 bg-maybe-cell px-3 py-2.5 text-sm text-maybe">
                      <span>
                        <span className="font-semibold">{UI.watchOn[L]}</span>
                        <span className="num block text-xs">
                          {UI.watchNext[L]} {fmt.clock(Math.max(0, Math.round((s.watch.nextAt - Date.now()) / 1000)))}
                        </span>
                      </span>
                      <button onClick={c.stopWatch} className="btn btn-line btn-sm shrink-0">{UI.stopWatching[L]}</button>
                    </div>
                  ) : (
                    s.summary &&
                    !s.summary.options.some((o) => o.status === "AVAILABLE") &&
                    s.summary.options.some((o) => o.status === "MAYBE") &&
                    s.phase === "summary" && (
                      <button onClick={c.startWatch} className="btn btn-line w-full">{UI.watchStart[L]}</button>
                    )
                  )}
                  {!s.wide && s.summary && !s.question && (
                    <button onClick={() => c.command("WIDER")} disabled={s.phase === "holding"} className="btn btn-line w-full">{UI.wider[L]}</button>
                  )}
                  {s.holdResult?.kept && (
                    <button onClick={() => c.showHandover()} className="btn btn-ink w-full">
                      <IdCard aria-hidden className="h-4 w-4" /> {UI.handover[L]}
                    </button>
                  )}
                  {s.swarmId && (
                    <button onClick={() => void c.shareLive()} className="btn btn-line w-full">
                      <Share2 aria-hidden className="h-4 w-4" /> {UI.shareLive[L]}
                    </button>
                  )}
                  {s.phase !== "holding" && <button onClick={c.reset} className="btn btn-line w-full">{UI.newSearch[L]}</button>}
                </div>
              )}
            </div>

            <div className="mt-6 border-t border-rule pt-4">
              {showType ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    c.submitText(typed);
                    setTyped("");
                  }}
                  className="flex gap-2"
                >
                  <label className="sr-only" htmlFor="typed">{UI.typePlaceholder[L]}</label>
                  <input
                    id="typed"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    placeholder={UI.typePlaceholder[L]}
                    className="min-h-[44px] min-w-0 flex-1 rounded-[10px] border border-rule-2 bg-paper px-3 text-[0.9375rem] placeholder:text-ink-3 focus:border-ink focus:outline-none"
                  />
                  <button className="btn btn-ink">{UI.send[L]}</button>
                </form>
              ) : (
                <button onClick={() => setShowType(true)} className="w-full py-1 text-center text-sm text-ink-2 underline">
                  {UI.typeInstead[L]}
                </button>
              )}
            </div>
          </div>
          {s.source && s.order.length > 0 && (
            <p className={`rounded-xl border px-3 py-2 text-xs ${s.source === "osm" ? "border-rule text-ink-2" : "border-maybe-solid/60 bg-maybe-cell text-maybe"}`}>
              {s.source === "osm" ? UI.realBanner[L] : UI.demoBanner[L]}
            </p>
          )}
        </section>

        {/* ---------- Map ---------- */}
        <section id="swarm-map" aria-label={UI.map[L]} className={`relative isolate z-0 scroll-mt-20 ${s.order.length ? "" : "max-lg:hidden"} h-[300px] overflow-hidden rounded-2xl border border-rule sm:h-[360px] lg:col-start-2 lg:row-start-1 wide:col-start-2 wide:row-start-1 wide:sticky wide:top-20 wide:h-[calc(100vh-7rem)] wide:min-h-[560px]`}>
          <SwarmMap origin={origin} calls={s.calls} order={s.order} summary={s.summary} wide={s.wide} highlightId={s.route?.placeId} route={s.route?.points} guidePoint={s.guide && s.route?.placeId === s.guide.placeId ? s.route.steps[s.guide.index]?.at : undefined} label={UI.map[L]} onPick={onPick} />
        </section>

        {/* ---------- The chart ---------- */}
        <div className={`min-w-0 lg:col-start-2 lg:row-start-2 wide:col-start-3 wide:row-start-1 ${s.order.length ? "" : "max-lg:hidden"}`}>
        <Chart
          lang={L}
          calls={s.calls}
          order={s.order}
          origin={origin}
          summary={s.summary}
          preparedAt={s.preparedAt}
          wide={s.wide}
          searching={s.phase === "swarming"}
          engine={s.engine}
          elapsed={elapsed}
          holdId={s.holdTarget?.placeId}
          holding={s.phase === "holding"}
          holdKept={s.holdResult?.kept}
          listeningInId={s.listeningInId}
          recheckingId={s.recheckingId}
          onCall={c.callOption}
          onDirections={c.showDirections}
          onListen={c.listenIn}
        />
        </div>

      </main>

      {panelPlace && (
        <DirectionsPanel
          lang={L}
          place={panelPlace}
          km={panelCall?.distanceKm}
          eta={panelCall?.etaMin}
          contact={panelCall?.contact}
          route={s.route?.placeId === s.panelPlaceId}
          steps={s.route && s.route.placeId === s.panelPlaceId ? s.route.steps : []}
          guideIndex={s.guide && s.guide.placeId === s.panelPlaceId ? s.guide.index : undefined}
          onSpeak={() => void c.startGuide({ placeId: panelPlace.id, place: panelPlace, status: panelCall?.status ?? "MAYBE", distanceKm: panelCall?.distanceKm ?? 0, etaMin: panelCall?.etaMin ?? 0 }, 99)}
          onStopSpeak={c.stopGuide}
          onClose={c.closePanel}
        />
      )}
      {s.handover && <Handover info={s.handover} lang={L} onClose={c.closeHandover} />}
      {s.shareOpen && c.liveUrl() && <SharePanel lang={L} url={c.liveUrl()!} onClose={c.closeShare} />}

      {s.phase !== "idle" && (
        <div className="fixed inset-x-0 bottom-0 z-[1500] border-t border-rule bg-paper/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <MicButton lang={L} size="md" micOn={s.micOn} speaking={s.speaking} onTap={c.micTap} disabled={s.error === "unsupported"} compact />
            <p className="line-clamp-2 min-w-0 flex-1 text-sm font-medium" aria-hidden>
              {s.micOn && s.interim ? <span className="text-ink-2">{s.interim}…</span> : s.appSaid}
            </p>
            {(s.phase === "swarming" || s.phase === "confirming") && (
              <button onClick={c.stopTap} className="btn btn-stop shrink-0">{UI.stop[L]}</button>
            )}
          </div>
        </div>
      )}

      <footer className="mx-auto w-full max-w-[1440px] px-4 pb-6 text-sm leading-snug text-ink-3 sm:px-6">{UI.footer[L]}</footer>
    </div>
  );
}

function Countdown({ n, label }: { n: number; label: string }) {
  const r = 18;
  const len = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex h-12 w-12 items-center justify-center" role="timer" aria-label={`${label} ${n}`}>
      <svg viewBox="0 0 44 44" className="countdown-ring absolute inset-0 -rotate-90" aria-hidden>
        <circle className="track" cx="22" cy="22" r={r} fill="none" strokeWidth="4" />
        <circle className="left" cx="22" cy="22" r={r} fill="none" strokeWidth="4" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - n / 3)} />
      </svg>
      <span className="num text-lg font-bold">{n}</span>
    </span>
  );
}

function Header({ lang, onLang }: { lang: Lang; onLang: (l: Lang) => void }) {
  const { state: s, c } = useController();
  const [open, setOpen] = useState(false);
  const { canInstall, install } = useInstall();
  const { theme, toggle } = useTheme();
  const mic = appliedProcessing();
  return (
    <header className="sticky top-0 z-[1000] border-b border-rule bg-paper/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <a href="/" className="flex min-w-0 items-center gap-2.5 overflow-hidden" onClick={(e) => (e.preventDefault(), c.reset())}>
          <Mark />
          <span className="min-w-0">
            <span className="block truncate text-[1.0625rem] font-bold leading-tight tracking-[-0.01em]">Swarm Caller</span>
            <span className="hidden truncate text-xs text-ink-3 sm:block">{UI.tagline[lang]}</span>
          </span>
        </a>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <LangTabs lang={lang} onLang={onLang} />
          <button onClick={toggle} aria-label={theme === "dark" ? "Switch to day chart" : "Switch to night chart"} className="btn btn-line !h-10 !min-h-10 !w-10 !px-0">
            {theme === "dark" ? <Sun aria-hidden className="h-4 w-4" /> : <Moon aria-hidden className="h-4 w-4" />}
          </button>
          <div className="relative">
            <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" aria-label={UI.settings[lang]} className="btn btn-line !h-10 !min-h-10 !px-2.5">
              <SlidersHorizontal aria-hidden className="h-4 w-4" />
              <span className="hidden sm:inline">{UI.settings[lang]}</span>
            </button>
            <Dropdown open={open} onClose={() => setOpen(false)} label={UI.settings[lang]}>
              <Toggle on={s.testMode} onClick={c.toggleTestMode} title="Test Mode" desc="Fixed random seed: the same search gives the same calls every time." />
              <Toggle on={s.interruptByVoice} onClick={c.toggleInterrupt} title="Interrupt by voice" desc="Start talking while the app speaks and it stops to listen." />
              <Toggle on={s.sounds} onClick={c.toggleSounds} title="Sounds" desc="Dial tones while calling, a chime when a bed is found." />
              <div className="mx-2 my-2 border-t border-rule" />
              <dl className="space-y-1 px-2 pb-1 text-xs text-ink-2">
                <div className="flex justify-between gap-3">
                  <dt>Speech to text</dt>
                  <dd className="font-semibold">{s.config.sarvam ? "Sarvam AI" : "Browser"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Receptionists</dt>
                  <dd className="font-semibold">{s.config.gemini ? `Gemini${s.config.model ? ` (${s.config.model})` : ""}` : "Offline generator"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt>Mic cleanup</dt>
                  <dd className="font-semibold">
                    {mic.noiseSuppression === undefined ? "On when the mic opens" : `noise ${mic.noiseSuppression ? "on" : "off"}, echo ${mic.echoCancellation ? "on" : "off"}`}
                  </dd>
                </div>
              </dl>
              {canInstall && (
                <button onClick={() => void install()} className="btn btn-orange mt-2 w-full">Install Swarm Caller as an app</button>
              )}
              <DeskPairing lang={lang} code={s.deskCode} count={s.desksOnline} />
            </Dropdown>
          </div>
        </div>
      </div>
    </header>
  );
}

/** The mark: a chart row with its status cell printed in orange. */
function Mark() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#1b1a16" />
      <rect x="6" y="9" width="12" height="3" rx="1.5" fill="#ffffff" />
      <rect x="6" y="15" width="9" height="3" rx="1.5" fill="#ffffff" opacity="0.7" />
      <rect x="6" y="21" width="11" height="3" rx="1.5" fill="#ffffff" opacity="0.45" />
      <rect x="21" y="8" width="6" height="5" rx="1.5" fill="#c2410c" />
    </svg>
  );
}

function ErrorBar({ error, lang }: { error: NonNullable<ReturnType<typeof useController>["state"]["error"]>; lang: Lang }) {
  const msg: Record<typeof error, Record<Lang, string>> = {
    unsupported: {
      en: "Voice input needs Chrome or Edge here. You can still type, or watch the guided demo.",
      hi: "आवाज़ के लिए Chrome या Edge चाहिए। आप टाइप कर सकते हैं या डेमो देख सकते हैं।",
      kn: "ಧ್ವನಿಗೆ Chrome ಅಥವಾ Edge ಬೇಕು. ಟೈಪ್ ಮಾಡಬಹುದು ಅಥವಾ ಡೆಮೊ ನೋಡಬಹುದು.",
    },
    "mic-blocked": {
      en: "The microphone is blocked. Allow it from the address bar, or type below.",
      hi: "माइक बंद है। एड्रेस बार से अनुमति दें, या नीचे टाइप करें।",
      kn: "ಮೈಕ್ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. ಅಡ್ರೆಸ್ ಬಾರ್‌ನಿಂದ ಅನುಮತಿಸಿ, ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.",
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
  return <div className="border-b border-maybe-solid/40 bg-maybe-cell px-4 py-2.5 text-center text-sm font-medium text-maybe">{msg[error][lang]}</div>;
}

function DirectionsPanel(p: {
  lang: Lang;
  place: Place;
  km?: number;
  eta?: number;
  contact?: string;
  route: boolean;
  steps: RouteStep[];
  guideIndex?: number;
  onSpeak: () => void;
  onStopSpeak: () => void;
  onClose: () => void;
}) {
  const { lang, place, km, eta, contact, route, steps, guideIndex, onSpeak, onStopSpeak, onClose } = p;
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOpen(true));
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("keydown", k);
    };
  }, [onClose]);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[2000] flex justify-center p-3 sm:bottom-4 lg:justify-end lg:pr-8">
      <div role="dialog" aria-label={`${UI.directionsTitle[lang]} ${place.name}`} className="t-panel-slide pointer-events-auto w-full max-w-md rounded-2xl border border-ink bg-paper p-5 shadow-[0_24px_48px_-20px_rgba(31,43,77,0.55)]" data-open={String(open)}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-ink-3">{UI.directionsTitle[lang]}</p>
            <h2 className="text-xl font-semibold leading-tight">{place.name}</h2>
            <p className="mt-1 text-sm text-ink-2">
              {place.area}
              {km !== undefined && <span className="num"> · {fmt.km(km)} km · {eta} {UI.minutes[lang]}</span>}
            </p>
            {contact && (
              <p className="mt-1 text-sm font-semibold text-ok">
                {UI.askFor[lang]} {contact}
              </p>
            )}
          </div>
          <button onClick={onClose} aria-label={UI.close[lang]} className="btn btn-line !h-10 !min-h-10 !w-10 shrink-0 !px-0">
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>
        {route && <p className="mt-3 text-sm text-ink-2">{UI.routeDrawn[lang]}</p>}
        {steps.length > 0 && (
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-3">{UI.steps[lang]}</h3>
              {guideIndex !== undefined ? (
                <button onClick={onStopSpeak} className="btn btn-line btn-sm">
                  <Square aria-hidden className="h-3.5 w-3.5" /> {UI.stopRoute[lang]}
                </button>
              ) : (
                <button onClick={onSpeak} className="btn btn-line btn-sm">
                  <Volume2 aria-hidden className="h-4 w-4" /> {UI.speakRoute[lang]}
                </button>
              )}
            </div>
            <ol className="max-h-40 space-y-1 overflow-y-auto rounded-xl border border-rule bg-sheet p-2 text-sm">
              {steps.map((st, i) => (
                <li key={i} className={`grid grid-cols-[1.75rem_minmax(0,1fr)] gap-1 rounded-md px-1.5 py-1 ${guideIndex === i ? "bg-orange/25 font-semibold" : ""}`}>
                  <span className="num text-xs text-ink-3">{i + 1}</span>
                  <span>{stepPhrase(st, place.name)[lang]}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        <a href={directionsUrl(place.lat, place.lng)} target="_blank" rel="noreferrer" className="btn btn-ink mt-4 w-full">
          <Navigation aria-hidden className="h-4 w-4" /> {UI.openMaps[lang]}
        </a>
        {!place.real && <p className="mt-2 text-xs text-ink-3">{UI.demoPlace[lang]}</p>}
      </div>
    </div>
  );
}

/** Live-share link for family (teammate's feature): link, copy, QR code. */
function SharePanel({ lang, url, onClose }: { lang: Lang; url: string; onClose: () => void }) {
  const [qr, setQr] = useState<string>();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 200, color: { dark: "#1b1a16", light: "#ffffff" } }).then(setQr, () => setQr(undefined));
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [url, onClose]);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[2050] flex justify-center p-3 sm:bottom-4">
      <div role="dialog" aria-label={UI.shareLive[lang]} className="t-panel-slide pointer-events-auto w-full max-w-md rounded-2xl border border-ink bg-paper p-5 shadow-[0_24px_48px_-20px_rgba(31,43,77,0.55)]" data-open="true">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">{UI.shareLive[lang]}</h2>
          <button onClick={onClose} aria-label={UI.close[lang]} className="btn btn-line !h-10 !min-h-10 !w-10 shrink-0 !px-0">
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-sm text-ink-2">{UI.liveLinkHelp[lang]}</p>
        <div className="mt-3 flex items-center gap-4">
          {qr && <img src={qr} alt="" className="h-28 w-28 shrink-0 rounded-lg border border-rule" />}
          <div className="min-w-0 flex-1">
            <p className="num break-all text-xs text-ink-2">{url}</p>
            <button
              onClick={() => {
                void navigator.clipboard?.writeText(url).then(() => setCopied(true));
              }}
              className="btn btn-ink btn-sm mt-2"
            >
              <Copy aria-hidden className="h-4 w-4" /> {copied ? UI.copied[lang] : UI.copyLink[lang]}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Private desk pairing (teammate's feature): this device's code, its desk link and a QR code for a second phone. */
function DeskPairing({ lang, code, count }: { lang: Lang; code: string; count: number }) {
  const url = `${window.location.origin}/desk/${code}`;
  const [qr, setQr] = useState<string>();
  useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 160, color: { dark: "#1b1a16", light: "#ffffff" } }).then(setQr, () => setQr(undefined));
  }, [url]);
  return (
    <div className="mt-2 rounded-lg border border-rule p-2.5 text-sm">
      <p className="font-semibold">{UI.deskTitle[lang]}</p>
      <p className="mt-0.5 text-xs leading-snug text-ink-3">{UI.deskSub[lang]}</p>
      <div className="mt-2 flex items-center gap-3">
        {qr && <img src={qr} alt="" className="h-20 w-20 shrink-0 rounded-md border border-rule" />}
        <div className="min-w-0">
          <p className="text-xs text-ink-3">{UI.pairingCode[lang]}</p>
          <p className="num text-lg font-bold tracking-[0.2em]">{code}</p>
          <a href={url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-orange-ink underline">
            /desk/{code}
          </a>
          <p className="num text-xs text-ink-3">
            {count} {count === 1 && lang === "en" ? "desk paired" : UI.desksPaired[lang]}
          </p>
        </div>
      </div>
    </div>
  );
}

/** Start screen: language and dark mode, in plain sight. */
function QuickSettings({ lang, onLang }: { lang: Lang; onLang: (l: Lang) => void }) {
  const { theme, toggle } = useTheme();
  const langs: [Lang, string][] = [
    ["en", "English"],
    ["hi", "हिन्दी"],
    ["kn", "ಕನ್ನಡ"],
  ];
  return (
    <div className="space-y-2 rounded-xl border border-rule p-3">
      <p className="text-sm font-medium text-ink-3">{UI.langLabel[lang]}</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label={UI.langLabel[lang]}>
        {langs.map(([l, name]) => (
          <button key={l} onClick={() => onLang(l)} aria-pressed={lang === l} className={`btn btn-sm ${lang === l ? "btn-ink" : "btn-line"}`}>
            {name}
          </button>
        ))}
      </div>
      <Toggle on={theme === "dark"} onClick={toggle} title={UI.darkMode[lang]} desc={UI.darkModeSub[lang]} />
    </div>
  );
}
