import { Mic, Square } from "lucide-react";
import type { Lang } from "@swarm/shared";
import { UI } from "../lib/i18n";

interface Props {
  micOn: boolean;
  speaking: boolean;
  disabled?: boolean;
  onTap: () => void;
  size?: "lg" | "md";
  /** Hide the text label (used in the phone bottom bar). */
  compact?: boolean;
  lang?: Lang;
}

/**
 * Push-to-talk key. Tap to speak; it lights up while the mic is open and switches off by itself
 * when you stop talking. While the app speaks, a tap cuts it short.
 */
export function MicButton({ micOn, speaking, disabled, onTap, size = "lg", compact = false, lang = "en" }: Props) {
  const dim = size === "lg" ? "h-[4.5rem] w-[4.5rem]" : "h-12 w-12";
  const label = speaking ? UI.interrupt[lang] : micOn ? UI.listening[lang] : UI.tapSpeak[lang];
  return (
    <div className={`flex items-center gap-3 ${compact ? "" : "w-full"}`}>
      <button type="button" onClick={onTap} disabled={disabled} aria-label={label} aria-pressed={micOn} className={`ptt shrink-0 ${dim}`}>
        {speaking ? (
          <span className="flex items-center gap-1" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="speak-bar" style={{ animationDelay: `${i * 0.12}s`, height: size === "lg" ? 22 : 16 }} />
            ))}
          </span>
        ) : micOn ? (
          <Square aria-hidden fill="currentColor" className={size === "lg" ? "h-6 w-6" : "h-4 w-4"} />
        ) : (
          <Mic aria-hidden strokeWidth={2.25} className={size === "lg" ? "h-8 w-8" : "h-5 w-5"} />
        )}
      </button>
      {!compact && (
        <span className="flex min-w-0 items-center gap-2 text-[0.95rem] font-semibold text-ink">
          {micOn && <span className="rec-dot text-orange" aria-hidden />}
          {label}
        </span>
      )}
    </div>
  );
}
