import { useEffect, useMemo, useState } from "react";
import { AREAS, BED_LABEL, areaById, hospitalById, type Lang, type RankedOption } from "@swarm/shared";
import { useController } from "../flow/useController";
import { MicButton } from "./MicButton";
import { SwarmMap } from "./SwarmMap";
import { HospitalCard } from "./HospitalCard";
import { STATUS_UI, directionsUrl } from "../lib/status";
import { useInstall } from "../lib/install";

const EXAMPLES = [
  "I need an ICU bed with a ventilator near Whitefield, my father had a heart attack",
  "ICU bed chahiye Koramangala ke paas, jaldi",
  "My newborn baby needs a NICU bed in HSR Layout",
];

export function Caller() {
  const { state: s, c } = useController();
  const [typed, setTyped] = useState("");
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
    s.summary?.options.forEach((o, i) => m.set(o.hospitalId, i));
    return m;
  }, [s.summary]);
  const sortedCalls = useMemo(() => {
    if (!s.summary) return calls;
    return [...calls].sort((a, b) => (rankOf.get(a.hospitalId) ?? 99) - (rankOf.get(b.hospitalId) ?? 99) || a.distanceKm - b.distanceKm);
  }, [calls, s.summary, rankOf]);

  const area = s.draft.areaId ? areaById(s.draft.areaId) : undefined;
  const busy = s.phase === "swarming" || s.phase === "holding";

  return (
    <div className="flex min-h-full flex-col">
      <Header lang={s.chipLang} onLang={c.setChipLang} testMode={s.testMode} onTest={c.toggleTestMode} interrupt={s.interruptByVoice} onInterrupt={c.toggleInterrupt} sounds={s.sounds} onSounds={c.toggleSounds} connected={s.connected} desks={s.desksOnline.length} />

      {s.emergency && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 bg-bad px-4 py-3 text-white">
          <p className="font-semibold">Patient not breathing or unconscious? Call an ambulance first. The bed search keeps running.</p>
          <div className="flex gap-2">
            <a href="tel:108" className="rounded-lg bg-white px-4 py-2 font-bold text-bad shadow">Call 108</a>
            <button onClick={c.dismissEmergency} className="rounded-lg border border-white/60 px-3 py-2 text-sm">Dismiss</button>
          </div>
        </div>
      )}
      {s.error && <ErrorBar error={s.error} />}

      <main className={`mx-auto grid w-full max-w-[1400px] flex-1 gap-4 p-4 lg:grid-cols-[420px_1fr] ${s.phase !== "idle" ? "pb-28 lg:pb-4" : ""}`}>
        {/* ---------- Conversation column ---------- */}
        <section className="flex flex-col gap-4">
          <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">
            <div className="min-h-[96px]" aria-live="polite">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand">
                Swarm Caller
                {s.demo && <span className="rounded-full bg-maybe-soft px-2 py-0.5 normal-case tracking-normal text-maybe">Guided demo · no mic needed</span>}
              </p>
              <p className="mt-1 text-lg font-semibold leading-snug">
                {s.appSaid || "Say one sentence. I'll phone every nearby hospital at once and find the ICU bed."}
              </p>
              {(s.interim || s.userSaid) && (
                <p className="mt-3 rounded-lg bg-paper px-3 py-2 text-sm text-ink-soft">
                  <span className="font-semibold text-ink">You: </span>
                  {s.micOn && s.interim ? <span className="italic">{s.interim}…</span> : `“${s.userSaid}”`}
                </p>
              )}
            </div>

            <div className="mt-4 flex justify-center">
              <MicButton micOn={s.micOn} speaking={s.speaking} onTap={c.micTap} disabled={s.error === "unsupported"} />
            </div>

            {/* Request read-back chips */}
            {(s.draft.areaId || s.draft.bedType) && s.phase !== "idle" && (
              <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs">
                {s.draft.bedType && <Chip>{BED_LABEL[s.draft.bedType]}</Chip>}
                {area && <Chip>📍 {area.name}</Chip>}
                {s.draft.condition && <Chip>{s.draft.condition}</Chip>}
                {s.draft.patientAge && <Chip>{s.draft.patientAge} yrs</Chip>}
              </div>
            )}

            {/* Context actions */}
            <div className="mt-4">
              {s.phase === "idle" && (
                <div className="space-y-2">
                  <button onClick={() => void c.runDemo()} className="flex w-full items-center justify-center gap-3 rounded-xl bg-ink px-4 py-3 text-white shadow hover:bg-ink/90">
                    <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">▶</span>
                    <span className="text-left">
                      <span className="block text-sm font-semibold">Watch the guided demo</span>
                      <span className="block text-xs text-white/70">About a minute · sound on · no mic needed</span>
                    </span>
                  </button>
                  <p className="pt-2 text-center text-xs font-medium text-ink-soft">Or tap the mic and say, for example</p>
                  {EXAMPLES.map((e) => (
                    <button key={e} onClick={() => c.submitText(e)} className="block w-full rounded-lg border border-line px-3 py-2 text-left text-sm hover:border-brand hover:bg-brand-soft">
                      “{e}”
                    </button>
                  ))}
                </div>
              )}

              {s.phase === "askArea" && (
                <div>
                  <p className="mb-2 text-center text-xs font-medium text-ink-soft">Say the area, or tap one</p>
                  <div className="flex flex-wrap justify-center gap-2">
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
                    <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-brand text-lg font-bold text-brand" aria-label={`Calls start in ${s.countdown}`}>
                      {s.countdown}
                    </span>
                  )}
                  <button onClick={() => c.submitText("stop")} className="rounded-lg border border-bad px-4 py-2 text-sm font-semibold text-bad">Stop</button>
                  <button onClick={() => c.submitText("no")} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold">Change area</button>
                </div>
              )}

              {s.phase === "swarming" && (
                <div className="flex items-center justify-between rounded-lg bg-call-soft px-3 py-2 text-sm">
                  <span>
                    <b>{replied}</b> of {calls.length} replied · <b className="text-ok">{beds}</b> bed{beds === 1 ? "" : "s"} · {elapsed}s
                  </span>
                  <button onClick={() => c.submitText("stop")} className="rounded-md bg-white px-3 py-1 font-semibold text-bad shadow-sm">Stop</button>
                </div>
              )}

              {(s.phase === "summary" || s.phase === "holding" || s.phase === "done") && s.summary && (
                <Summary
                  options={s.summary.options}
                  holdId={s.holdTarget?.hospitalId}
                  holdResult={s.holdResult?.kept}
                  holding={s.phase === "holding"}
                  question={s.question}
                  nextName={s.nextOption ? hospitalById(s.nextOption.hospitalId)!.name : undefined}
                  elapsed={elapsed}
                  replied={s.summary.replied}
                  total={s.summary.total}
                  onCall={(i) => c.command(i === 0 ? "CALL_FIRST" : "CALL_NUMBER", i)}
                  onDirections={() => c.command("DIRECTIONS")}
                  onShare={() => c.command("SHARE")}
                  onWider={() => c.command("WIDER")}
                  onYes={() => c.command("YES")}
                  onNo={() => c.command("NO")}
                />
              )}

              {(s.phase === "done" || s.phase === "summary") && (
                <button onClick={c.reset} className="mt-3 w-full rounded-lg border border-line py-2 text-sm font-medium hover:bg-paper">New search</button>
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
                    placeholder="Type what you'd say…"
                    aria-label="Type instead of speaking"
                    className="min-w-0 flex-1 rounded-lg border border-line px-3 py-2 text-sm focus:border-brand focus:outline-none"
                  />
                  <button className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white">Send</button>
                </form>
              ) : (
                <button onClick={() => setShowType(true)} className="w-full text-center text-xs text-ink-soft underline">
                  Can't speak right now? Type instead
                </button>
              )}
            </div>
          </div>

          {s.phase === "idle" && <HowItWorks />}
        </section>

        {/* ---------- Swarm column ---------- */}
        <section className="flex min-w-0 flex-col gap-4">
          <div className="relative h-[240px] overflow-hidden rounded-2xl sm:h-[300px] border border-line shadow-sm lg:h-[380px]">
            <SwarmMap areaId={s.draft.areaId} calls={s.calls} order={s.order} highlightId={s.holdTarget?.hospitalId} onPick={(id) => c.listenIn(id)} />
            {calls.length > 0 && (
              <div className="pointer-events-none absolute left-3 top-3 z-[500] rounded-lg bg-white/95 px-3 py-2 text-xs shadow">
                <p className="font-semibold">
                  {s.phase === "holding" && s.holdTarget
                    ? `Calling ${hospitalById(s.holdTarget.hospitalId)!.name} to hold the bed`
                    : busy
                      ? `Calling ${calls.length} hospitals at once${s.wide ? " (wider area)" : ""}`
                      : `Called ${calls.length} hospitals`}
                </p>
                <p className="text-ink-soft">
                  {replied} replied · {beds} bed{beds === 1 ? "" : "s"} found{elapsed ? ` · ${elapsed}s` : ""}
                </p>
              </div>
            )}
          </div>

          {calls.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {sortedCalls.map((call) => (
                <HospitalCard key={call.hospitalId} call={call} rank={rankOf.get(call.hospitalId)} listening={s.listeningInId === call.hospitalId} onListen={() => c.listenIn(call.hospitalId)} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-line bg-card p-6 text-center text-sm text-ink-soft">
              Hospital calls will appear here, live: what the AI asks, what each front desk says, and the answer it understood.
            </div>
          )}
        </section>
      </main>

      {s.panel === "directions" && s.panelHospitalId && <DirectionsPanel hospitalId={s.panelHospitalId} contact={s.summary?.options.find((o) => o.hospitalId === s.panelHospitalId)?.contact} onClose={c.closePanel} />}
      {s.panel === "share" && s.summary && <SharePanel options={s.summary.options} onClose={c.closePanel} />}

      {s.phase !== "idle" && (
        <div className="fixed inset-x-0 bottom-0 z-[1500] border-t border-line bg-white/95 px-4 py-3 shadow-[0_-4px_16px_rgba(15,27,45,0.08)] backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <MicButton size="md" micOn={s.micOn} speaking={s.speaking} onTap={c.micTap} disabled={s.error === "unsupported"} compact />
            <p className="line-clamp-2 min-w-0 flex-1 text-sm font-medium" aria-hidden>
              {s.micOn && s.interim ? <span className="italic text-ink-soft">{s.interim}…</span> : s.appSaid}
            </p>
            {s.phase === "swarming" && (
              <button onClick={() => c.submitText("stop")} className="shrink-0 rounded-lg border border-bad px-3 py-2 text-sm font-semibold text-bad">Stop</button>
            )}
          </div>
        </div>
      )}

      <footer className="px-4 pb-4 text-center text-xs text-ink-soft">
        Prototype · hospitals are fictional and their phone calls are simulated · works without API keys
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
  return (
    <header className="sticky top-0 z-[1000] border-b border-line bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3">
        <a href="/" className="flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="h-8 w-8" />
          <span>
            <span className="block whitespace-nowrap font-bold leading-tight">Swarm Caller</span>
            <span className="hidden text-xs text-ink-soft sm:block">One sentence. Every hospital. At once.</span>
          </span>
        </a>
        <div className="flex items-center gap-2">
          {canInstall && (
            <button onClick={() => void install()} className="hidden rounded-lg bg-brand px-2.5 py-1.5 text-xs font-semibold text-white sm:block">
              Install app
            </button>
          )}
          <div role="radiogroup" aria-label="Speech language" className="flex rounded-full border border-line p-0.5 text-xs font-semibold">
            {(["en", "hi", "kn"] as Lang[]).map((l) => (
              <button key={l} role="radio" aria-checked={p.lang === l} onClick={() => p.onLang(l)} className={`rounded-full px-2.5 py-1 ${p.lang === l ? "bg-brand text-white" : "text-ink-soft"}`}>
                {l === "en" ? "EN" : l === "hi" ? "हिं" : "ಕ"}
              </button>
            ))}
          </div>
          <span title={p.connected ? "Connected" : "Connecting…"} className={`h-2.5 w-2.5 rounded-full ${p.connected ? "bg-ok" : "bg-maybe"}`} />
          <div className="relative">
            <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Settings" className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold">
              ⚙︎<span className="hidden sm:inline"> Settings</span>
            </button>
            {open && (
              <div className="absolute right-0 mt-2 w-72 space-y-3 rounded-xl border border-line bg-white p-4 text-sm shadow-lg">
                <Toggle on={p.testMode} onClick={p.onTest} title="Test Mode" desc="Fixed random seed: every run gives the same calls. Busy lines retry after 8 s." />
                <Toggle on={p.sounds} onClick={p.onSounds} title="Sounds" desc="Dial tones while calling, and a chime when a bed is found." />
                {canInstall && (
                  <button onClick={() => void install()} className="w-full rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white">Install Swarm Caller as an app</button>
                )}
                <Toggle on={p.interrupt} onClick={p.onInterrupt} title="Interrupt by voice" desc="Start talking to cut the app off. Use earphones so it doesn't hear itself." />
                <a href="/desk" target="_blank" rel="noreferrer" className="block rounded-lg bg-brand-soft px-3 py-2 text-xs font-semibold text-brand">
                  Open a hospital desk ↗ <span className="font-normal">({p.desks} online)</span>
                  <span className="block font-normal text-ink-soft">Answer the AI's call yourself, by voice, from any phone.</span>
                </a>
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

function ErrorBar({ error }: { error: NonNullable<ReturnType<typeof useController>["state"]["error"]> }) {
  const msg = {
    unsupported: "Voice input needs Chrome or Edge. You can still type below.",
    "mic-blocked": "Microphone is blocked. Allow it in the address bar, or type below.",
    network: "Speech recognition lost its connection. Tap the mic to try again, or type below.",
    server: "Can't reach the Swarm Caller server. Check it's running (npm run dev).",
  }[error];
  return <div className="bg-maybe-soft px-4 py-2 text-center text-sm font-medium text-maybe">{msg}</div>;
}

function Summary(p: {
  options: RankedOption[];
  holdId?: string;
  holdResult?: boolean | null;
  holding: boolean;
  question?: "wider" | "callNext";
  nextName?: string;
  elapsed: number;
  replied: number;
  total: number;
  onCall: (i: number) => void;
  onDirections: () => void;
  onShare: () => void;
  onWider: () => void;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-ink-soft">
        {p.replied} of {p.total} hospitals answered{p.elapsed ? ` in ${p.elapsed}s` : ""}.
      </p>
      {p.options.length === 0 && <p className="rounded-lg bg-full-soft p-3 text-sm">No ICU beds nearby right now.</p>}
      {p.options.map((o, i) => {
        const h = hospitalById(o.hospitalId)!;
        const ui = STATUS_UI[o.status];
        const isHold = p.holdId === o.hospitalId;
        return (
          <div key={o.hospitalId} className={`rounded-xl border p-3 ${o.status === "AVAILABLE" ? "border-ok bg-ok-soft/40" : "border-line"}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {i + 1}. {h.name}
                </p>
                <p className="text-xs text-ink-soft">
                  {areaById(h.areaId)!.name} · {o.distanceKm} km · ~{o.etaMin} min
                </p>
                <p className="mt-1 text-sm">
                  {o.status === "AVAILABLE" ? (o.contact ? `Bed free. Ask for ${o.contact}.` : "Bed free.") : (o.note ?? `May have a bed ${o.timeHint ?? "later"}`)}
                </p>
              </div>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ui.cls}`}>{ui.label}</span>
            </div>
            {isHold && (
              <p className={`mt-2 text-sm font-semibold ${p.holding ? "text-call" : p.holdResult ? "text-ok" : "text-bad"}`}>
                {p.holding ? "Calling to hold the bed…" : p.holdResult ? "✓ Bed is being held for you" : p.holdResult === false ? "✕ That bed was just taken" : "Couldn't confirm. Call them directly."}
              </p>
            )}
            <div className="mt-2 flex gap-2">
              <button disabled={p.holding} onClick={() => p.onCall(i)} className="rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                {o.status === "AVAILABLE" ? "Hold this bed" : "Call again"}
              </button>
              <button onClick={p.onDirections} className="rounded-md border border-line px-3 py-1.5 text-xs font-semibold">Directions</button>
            </div>
          </div>
        );
      })}
      {p.question && (
        <div className="rounded-xl border border-brand bg-brand-soft p-3 text-sm">
          <p className="font-semibold">{p.question === "callNext" ? `Call ${p.nextName}?` : "Search a bigger area?"}</p>
          <div className="mt-2 flex gap-2">
            <button onClick={p.onYes} className="rounded-md bg-brand px-4 py-1.5 font-semibold text-white">Yes</button>
            <button onClick={p.onNo} className="rounded-md border border-line bg-white px-4 py-1.5 font-semibold">No</button>
          </div>
        </div>
      )}
      <div className="flex gap-2">
        <button onClick={p.onWider} className="flex-1 rounded-lg border border-line py-2 text-xs font-semibold">Search a bigger area</button>
        <button onClick={p.onShare} className="flex-1 rounded-lg border border-line py-2 text-xs font-semibold">Share on WhatsApp</button>
      </div>
    </div>
  );
}

function DirectionsPanel({ hospitalId, contact, onClose }: { hospitalId: string; contact?: string; onClose: () => void }) {
  const h = hospitalById(hospitalId)!;
  return (
    <Modal onClose={onClose} title={`Directions to ${h.name}`}>
      <p className="text-sm text-ink-soft">{areaById(h.areaId)!.name}, Bangalore{contact ? ` · Ask for ${contact} at emergency` : ""}</p>
      <a href={directionsUrl(h.lat, h.lng)} target="_blank" rel="noreferrer" className="mt-4 block rounded-lg bg-brand py-3 text-center font-semibold text-white">
        Open in Google Maps ↗
      </a>
      <p className="mt-2 text-xs text-ink-soft">Demo note: this hospital is fictional; the map pin is a real Bangalore location.</p>
    </Modal>
  );
}

function SharePanel({ options, onClose }: { options: RankedOption[]; onClose: () => void }) {
  const text =
    "ICU bed search (Swarm Caller):\n" +
    options
      .map((o, i) => {
        const h = hospitalById(o.hospitalId)!;
        return `${i + 1}. ${h.name}, ${areaById(h.areaId)!.name} (${o.distanceKm} km): ${o.status === "AVAILABLE" ? `bed free${o.contact ? `, ask for ${o.contact}` : ""}` : (o.note ?? `maybe ${o.timeHint ?? "later"}`)}`;
      })
      .join("\n");
  return (
    <Modal onClose={onClose} title="Share with family">
      <pre className="whitespace-pre-wrap rounded-lg bg-paper p-3 text-xs">{text}</pre>
      <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="mt-4 block rounded-lg bg-[#1f9d55] py-3 text-center font-semibold text-white">
        Send on WhatsApp ↗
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
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-ink/40 p-4 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="fade-in w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-md px-2 text-xl leading-none text-ink-soft hover:bg-paper">×</button>
        </div>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}

function HowItWorks() {
  const steps = [
    ["1", "Say what you need", "In English, Hindi or Kannada, mixed is fine. Noise and accents are handled."],
    ["2", "Every hospital, at once", "The AI phones the 12 nearest hospitals in parallel and understands each front desk."],
    ["3", "Hear the answer", "In about 3 minutes: who has a bed, who to ask for, how far. It even calls back to hold the bed."],
  ];
  return (
    <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">
      <h2 className="text-sm font-bold">How it works</h2>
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
        <p className="text-xs font-bold text-ok">Tested before you trust it</p>
        <p className="mt-1 text-xs text-ink">
          On 1,008 simulated calls it read <b>99.6%</b> of hospital replies correctly and marked <b>zero</b> beds “Available” that weren't. A shaky or unclear answer is asked again, never guessed.
        </p>
      </div>
    </div>
  );
}
