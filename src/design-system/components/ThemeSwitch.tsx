import { useEffect, useState } from "react";
import "./ThemeSwitch.css";

type Theme = "light" | "dark";
const THEME_KEY = "flowboard.theme";

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    /* ignore */
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Icon-only light/dark switch. Persists the choice and sets data-theme on <html>. */
export default function ThemeSwitch() {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={theme === "dark"}
      aria-label="Dark mode"
      title={`Switch to ${next} mode`}
      className="ds-theme-switch"
      onClick={() => setTheme(next)}
    >
      <span className="ds-theme-switch__icon" aria-hidden="true">☀️</span>
      <span className="ds-theme-switch__icon" aria-hidden="true">🌙</span>
      <span className="ds-theme-switch__knob" aria-hidden="true" />
    </button>
  );
}
