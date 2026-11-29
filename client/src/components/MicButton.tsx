import { Mic } from "lucide-react";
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

/** The one primary action: the railway orange, navy glyph. */
export function MicButton({ micOn, speaking, disabled, onTap, size = "lg", compact = false, lang = "en" }: Props) {
  const dim = size === "lg" ? "h-24 w-24" : "h-14 w-14";
  const label = speaking ? UI.interrupt[lang] : micOn ? UI.listening[lang] : UI.tapSpeak[lang];
  return (
    <div className="flex flex-col items-center gap-2.5">
      <button
        type="button"
        onClick={onTap}
        disabled={disabled}
        aria-label={label}
        aria-pressed={micOn}
        className={`btn relative ${dim} !rounded-full !p-0 shadow-[0_10px_24px_-10px_rgba(224,124,5,0.8)] ${micOn ? "bg-orange-deep" : "btn-orange"}`}
      >
        {micOn && (
          <>
            <span className="mic-ring" />
            <span className="mic-ring delay" />
          </>
        )}
        <span className="relative flex h-full w-full items-center justify-center text-[#1f2b4d]">
          {speaking ? (
            <span className="flex items-center gap-1" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="speak-bar" style={{ animationDelay: `${i * 0.12}s`, height: size === "lg" ? 26 : 18 }} />
              ))}
            </span>
          ) : (
            <Mic aria-hidden strokeWidth={2.25} className={size === "lg" ? "h-10 w-10" : "h-6 w-6"} />
          )}
        </span>
      </button>
      {!compact && <span className="text-sm font-medium text-ink-2">{label}</span>}
    </div>
  );
}
