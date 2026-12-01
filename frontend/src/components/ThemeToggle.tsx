import { Moon, Sun } from "lucide-react";
import { useTheme } from "../lib/theme";

/** Light / dark switch. `onDark`: for dark backgrounds (photo banners, landing hero). */
export default function ThemeToggle({ onDark = false, className = "" }: { onDark?: boolean; className?: string }) {
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      aria-pressed={dark}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition duration-200 ease-smooth focus:outline-none focus-visible:ring-2 focus-visible:ring-leaf-500 ${
        onDark
          ? "border-white/25 text-white hover:bg-white/10"
          : "border-leaf-100 bg-surface text-ink-3 hover:border-leaf-200 hover:bg-mint-50"
      } ${className}`}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
