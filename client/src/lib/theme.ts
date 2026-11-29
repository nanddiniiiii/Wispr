import { useEffect, useState } from "react";

// Light / dark mode. Follows the device setting until the user picks one; the choice is remembered.

export type Theme = "light" | "dark";
const KEY = "swarm-theme";

function systemTheme(): Theme {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function saved(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => saved() ?? systemTheme());

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#111a2e" : "#1b1a16");
  }, [theme]);

  // Keep following the device while the user hasn't chosen.
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onChange = () => !saved() && setTheme(systemTheme());
    mq?.addEventListener("change", onChange);
    return () => mq?.removeEventListener("change", onChange);
  }, []);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* private mode: still switches for this visit */
    }
    setTheme(next);
    // Keep every toggle on the page in step (header, settings, start screen).
    window.dispatchEvent(new CustomEvent<Theme>("swarm-theme", { detail: next }));
  };

  useEffect(() => {
    const on = (e: Event) => setTheme((e as CustomEvent<Theme>).detail);
    window.addEventListener("swarm-theme", on);
    return () => window.removeEventListener("swarm-theme", on);
  }, []);

  return { theme, toggle };
}
