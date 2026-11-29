import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Lang } from "@swarm/shared";

/** transitions.dev "number subtle change": changed digits cross-fade in place. */
export function SubtleNumber({ value, className = "" }: { value: number | string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef(String(value));
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const str = String(value);
    const old = prev.current;
    prev.current = str;
    if (old === str) {
      el.textContent = str;
      return;
    }
    const sameLength = old.length === str.length;
    el.style.setProperty("--subtle-dir", Number(str) >= Number(old) ? "1" : "-1");
    el.classList.remove("is-animating");
    el.replaceChildren();
    [...str].forEach((ch, i) => {
      if (sameLength && old[i] === ch) {
        el.append(ch);
        return;
      }
      const slot = document.createElement("span");
      slot.className = "t-subtle-slot";
      if (sameLength) {
        const o = document.createElement("span");
        o.className = "t-subtle-old";
        o.setAttribute("aria-hidden", "true");
        o.textContent = old[i];
        slot.appendChild(o);
      }
      const fresh = document.createElement("span");
      fresh.className = "t-subtle-new";
      fresh.textContent = ch;
      slot.appendChild(fresh);
      el.appendChild(slot);
    });
    void el.offsetHeight; // force reflow
    el.classList.add("is-animating");
  }, [value]);
  return (
    <span ref={ref} className={`t-subtle-number num ${className}`} aria-label={String(value)}>
      {String(value)}
    </span>
  );
}

/** transitions.dev "text states swap": the old line exits up, the new one rises in. */
export function TextSwap({ text, className = "" }: { text: string; className?: string }) {
  const [shown, setShown] = useState(text);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (text === shown) return;
    const el = ref.current;
    if (!el) return setShown(text);
    const dur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--text-swap-dur")) || 150;
    el.classList.add("is-exit");
    const id = setTimeout(() => {
      setShown(text);
      el.classList.remove("is-exit");
      el.classList.add("is-enter-start");
      void el.offsetHeight;
      el.classList.remove("is-enter-start");
    }, dur);
    return () => clearTimeout(id);
  }, [text, shown]);
  return (
    <span ref={ref} className={`t-text-swap ${className}`}>
      {shown}
    </span>
  );
}

/** transitions.dev "toggle" switch with a labelled row. */
export function Toggle({ on, onClick, title, desc }: { on: boolean; onClick: () => void; title: string; desc: string }) {
  const [init, setInit] = useState(false);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => {
        setInit(true);
        onClick();
      }}
      className="flex w-full items-start gap-3 rounded-lg p-2 text-left hover:bg-sheet"
    >
      <span className={`t-toggle mt-0.5 ${init ? "is-init" : ""}`} data-on={String(on)}>
        <span className="t-toggle-thumb" />
      </span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs leading-snug text-ink-3">{desc}</span>
      </span>
    </button>
  );
}

/** transitions.dev "tabs sliding": the EN / हिं / ಕ switch. */
export function LangTabs({ lang, onLang }: { lang: Lang; onLang: (l: Lang) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const langs: [Lang, string, string][] = [
    ["en", "EN", "English"],
    ["hi", "हिं", "हिन्दी"],
    ["kn", "ಕ", "ಕನ್ನಡ"],
  ];
  const move = (animate: boolean) => {
    const tab = bar.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]');
    const p = pill.current;
    if (!tab || !p) return;
    if (!animate) {
      const prev = p.style.transition;
      p.style.transition = "none";
      p.style.transform = `translateX(${tab.offsetLeft - 3}px)`;
      p.style.width = `${tab.offsetWidth}px`;
      void p.offsetWidth;
      p.style.transition = prev;
    } else {
      p.style.transform = `translateX(${tab.offsetLeft - 3}px)`;
      p.style.width = `${tab.offsetWidth}px`;
    }
  };
  const first = useRef(true);
  useLayoutEffect(() => {
    move(!first.current);
    first.current = false;
  }, [lang]);
  useEffect(() => {
    const r = () => move(false);
    window.addEventListener("resize", r);
    document.fonts?.ready.then(r);
    return () => window.removeEventListener("resize", r);
  }, []);
  return (
    <div ref={bar} className="t-tabs" role="tablist" aria-label="Language">
      <span ref={pill} className="t-tabs-pill" style={{ left: 3 }} aria-hidden />
      {langs.map(([l, label, name]) => (
        <button key={l} role="tab" aria-selected={lang === l} aria-label={name} className="t-tab" onClick={() => onLang(l)}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** transitions.dev "menu dropdown" with the .is-closing cleanup. */
export function Dropdown({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [cls, setCls] = useState("");
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) {
      setCls("is-open");
      wasOpen.current = true;
    } else if (wasOpen.current) {
      setCls("is-closing");
      const ms = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--dropdown-close-dur")) || 150;
      const id = setTimeout(() => setCls(""), ms);
      return () => clearTimeout(id);
    }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const c = (e: MouseEvent) => !ref.current?.parentElement?.contains(e.target as Node) && onClose();
    window.addEventListener("keydown", k);
    window.addEventListener("mousedown", c);
    return () => {
      window.removeEventListener("keydown", k);
      window.removeEventListener("mousedown", c);
    };
  }, [open, onClose]);
  return (
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      aria-hidden={!open}
      data-origin="top-right"
      className={`t-dropdown absolute right-0 top-full z-[1200] mt-2 w-80 rounded-xl border border-rule bg-paper p-2 shadow-[0_18px_40px_-18px_rgba(31,43,77,0.45)] ${cls}`}
    >
      {children}
    </div>
  );
}
