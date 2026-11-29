import { Mic, Square } from "lucide-react";
import type { Lang } from "@swarm/shared";
import { UI } from "../lib/i18n";

interface Props {
  micOn: boolean;
  speaking: boolean;
  disabled?: boolean;
  onTap: () => void;
  size?: "lg" | "md";
  /** Icon-only key (used in the phone bottom bar). */
  compact?: boolean;
  lang?: Lang;
}

/**
 * Push-to-talk key. Tap to speak; it lights up while the mic is open and switches off by itself
 * when you stop talking. While the app speaks, a tap cuts it short.
 */
export function MicButton({ micOn, speaking, disabled, onTap, size = "lg", compact = false, lang = "en" }: Props) {
  const label = speaking ? UI.interrupt[lang] : micOn ? UI.listening[lang] : UI.tapSpeak[lang];
  const icon = speaking ? (
    <span className="flex items-center gap-1" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="speak-bar" style={{ animationDelay: `${i * 0.12}s`, height: compact ? 16 : 20 }} />
      ))}
    </span>
  ) : micOn ? (
    <Square aria-hidden fill="currentColor" className={compact ? "h-4 w-4" : "h-5 w-5"} />
  ) : (
    <Mic aria-hidden strokeWidth={2.25} className={compact || size === "md" ? "h-5 w-5" : "h-7 w-7"} />
  );

  if (compact) {
    return (
      <button type="button" onClick={onTap} disabled={disabled} aria-label={label} aria-pressed={micOn} className="ptt h-12 w-12 shrink-0">
        {icon}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onTap}
      disabled={disabled}
      aria-label={label}
      aria-pressed={micOn}
      className="ptt min-h-[4.25rem] w-full justify-start gap-4 px-5 text-left"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center">{icon}</span>
      <span className="flex min-w-0 items-center gap-2 text-[1.05rem] font-semibold leading-tight">
        {micOn && <span className="rec-dot" aria-hidden />}
        {label}
      </span>
    </button>
  );
}
