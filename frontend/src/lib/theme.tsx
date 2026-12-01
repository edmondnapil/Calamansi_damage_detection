import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Theme = "light" | "dark";
const KEY = "theme";

function saved(): Theme | null {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

const systemDark = () => typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;

/** Current theme as already applied by public/theme-init.js (no flash, no mismatch). */
function initial(): Theme {
  if (typeof document !== "undefined" && document.documentElement.classList.contains("dark")) return "dark";
  return saved() ?? (systemDark() ? "dark" : "light");
}

function apply(theme: Theme, animate: boolean) {
  const root = document.documentElement;
  if (animate) {
    root.classList.add("theme-transition");
    window.setTimeout(() => root.classList.remove("theme-transition"), 250);
  }
  root.classList.toggle("dark", theme === "dark");
}

const ThemeContext = createContext<{ theme: Theme; toggle: () => void; setTheme: (t: Theme) => void }>({
  theme: "light",
  toggle: () => undefined,
  setTheme: () => undefined,
});

/** One theme for the whole app: the class "dark" on <html>, saved in localStorage. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setState] = useState<Theme>(initial);

  const setTheme = useCallback((t: Theme) => {
    setState(t);
    apply(t, true);
    try {
      localStorage.setItem(KEY, t);
    } catch {
      /* not saved (private mode): still applies for this visit */
    }
  }, []);

  useEffect(() => {
    // Follow the operating system until the user picks a theme; keep other tabs in sync.
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystem = () => {
      if (!saved()) {
        const t = mq.matches ? "dark" : "light";
        setState(t);
        apply(t, true);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY && (e.newValue === "light" || e.newValue === "dark")) {
        setState(e.newValue);
        apply(e.newValue, false);
      }
    };
    mq.addEventListener("change", onSystem);
    window.addEventListener("storage", onStorage);
    return () => {
      mq.removeEventListener("change", onSystem);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggle: () => setTheme(theme === "dark" ? "light" : "dark") }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);

/** Colours for SVG charts (recharts props cannot use CSS variables). */
export function useChartColors() {
  const dark = useTheme().theme === "dark";
  return dark
    ? { grid: "#35443A", axis: "#35443A", tick: "#A5B4A7", cursor: "rgba(161,199,167,0.10)", cursorLine: "#A1C7A7",
        tooltipBorder: "#35443A", tooltipBg: "#202D24", dot: "#202D24" }
    : { grid: "#D6E3DA", axis: "#D6E3DA", tick: "#475569", cursor: "rgba(22,101,52,0.08)", cursorLine: "#166534",
        tooltipBorder: "#D6E3DA", tooltipBg: "#ffffff", dot: "#ffffff" };
}
