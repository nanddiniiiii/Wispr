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

export function MicButton({ micOn, speaking, disabled, onTap, size = "lg", compact = false, lang = "en" }: Props) {
  const dim = size === "lg" ? "h-24 w-24" : "h-16 w-16";
  const label = speaking ? UI.interrupt[lang] : micOn ? UI.listening[lang] : UI.tapSpeak[lang];
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={onTap}
        disabled={disabled}
        aria-label={label}
        className={`relative ${dim} rounded-full text-white shadow-lg transition focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40 disabled:opacity-50 ${
          micOn ? "bg-bad" : "bg-brand hover:bg-brand-dark"
        }`}
      >
        {micOn && (
          <>
            <span className="mic-ring bg-bad/40" />
            <span className="mic-ring delay bg-bad/30" />
            <span className="mic-ring delay2 bg-bad/20" />
          </>
        )}
        <span className="relative flex h-full w-full items-center justify-center">
          {speaking ? (
            <span className="flex items-center gap-1" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="speak-bar" style={{ animationDelay: `${i * 0.12}s` }} />
              ))}
            </span>
          ) : (
            <svg viewBox="0 0 24 24" className={size === "lg" ? "h-10 w-10" : "h-7 w-7"} fill="currentColor" aria-hidden>
              <path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Z" />
              <path d="M18.5 11.5a.75.75 0 0 0-1.5 0 5 5 0 0 1-10 0 .75.75 0 0 0-1.5 0 6.5 6.5 0 0 0 5.75 6.46V20.5h-2.5a.75.75 0 0 0 0 1.5h6.5a.75.75 0 0 0 0-1.5h-2.5v-2.54a6.5 6.5 0 0 0 5.75-6.46Z" />
            </svg>
          )}
        </span>
      </button>
      {!compact && <span className="text-xs font-medium text-ink-soft">{label}</span>}
    </div>
  );
}
