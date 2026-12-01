/*
 * Colours that differ between light and dark mode are CSS variables (RGB triplets), defined once in
 * src/index.css for :root (light) and .dark. Brand colours that read well on both (forest, leaf-500/600,
 * matcha, lime) stay fixed, so the sidebar, buttons and charts keep the same identity in both themes.
 */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class", // <html class="dark">, set by public/theme-init.js and lib/theme.tsx
  theme: {
    extend: {
      // Height-based breakpoints: the sign-in pages compact themselves to fit one screen.
      screens: {
        short: { raw: "(max-height: 820px)" },
        tiny: { raw: "(max-height: 680px)" },
        "short-phone": { raw: "(max-width: 639px) and (max-height: 820px)" },
        "tiny-phone": { raw: "(max-width: 639px) and (max-height: 680px)" },
      },
      fontFamily: { sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "Segoe UI", "sans-serif"] },
      colors: {
        // semantic tokens
        surface: v("surface"), // cards, inputs, dialogs, menus
        ink: { DEFAULT: v("ink"), 2: v("ink-2"), 3: v("ink-3") }, // main text (strongest to softer)
        // fixed brand colours (same in both themes)
        forest: { 950: "#1c2820", 900: "#243028", 800: v("brand"), 700: v("brand-hover"), 600: "#A8C4AC" },
        leaf: { 50: v("leaf-50"), 100: v("leaf-100"), 200: v("leaf-200"), 500: v("brand-hover"), 600: v("brand"), 700: v("leaf-700") },
        mint: { 50: v("mint-50"), 100: v("mint-100") }, // mint-50 = page background
        // Sign-in / registration palette: warm cream, soft sage, matcha and a lime accent.
        cream: { 50: v("cream-50"), 100: v("cream-100") },
        sage: { 100: v("sage-100"), 200: v("sage-200"), 400: v("sage-400"), 600: v("sage-600") },
        matcha: { 400: "#9cc165", 500: "#7fa64a" },
        lime: { 300: "#d4ea7a", 400: "#bedc4b" },
        amber: { 50: v("amber-50"), 100: v("amber-100"), 500: "#C97C65", 600: "#b56b56", 700: v("amber-700"), 800: v("amber-800") },
        slate: { 100: v("slate-100"), 200: v("slate-200"), 400: v("slate-400"), 500: v("slate-500"), 600: v("slate-600"), 700: v("slate-700") },
        red: { 50: v("red-50"), 100: v("red-100"), 200: v("red-200"), 300: v("red-300"), 700: v("red-700"), 800: v("red-800") },
      },
      borderColor: { DEFAULT: v("leaf-100") },
      boxShadow: {
        card: "0 1px 2px rgb(var(--shadow) / .08), 0 8px 20px -10px rgb(var(--shadow) / .16)",
        lift: "0 10px 28px -12px rgb(var(--shadow) / .22)",
      },
      // One timing scale and one easing curve for every animation in the app.
      transitionTimingFunction: { smooth: "cubic-bezier(0.22, 1, 0.36, 1)" },
      transitionDuration: { 250: "250ms" },
      keyframes: {
        "fade-up": { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "none" } },
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        // Page transitions animate opacity only: a transform would make the page the containing
        // block of position: fixed children (dialogs, drawers) while the animation is in effect.
        "page-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "scale-in": { from: { opacity: "0", transform: "scale(.96)" }, to: { opacity: "1", transform: "none" } },
        "slide-in-right": { from: { opacity: "0", transform: "translateX(24px)" }, to: { opacity: "1", transform: "none" } },
        "slide-down": { from: { opacity: "0", transform: "translateY(-6px)" }, to: { opacity: "1", transform: "none" } },
        shake: { "0%,100%": { transform: "none" }, "25%": { transform: "translateX(-4px)" }, "75%": { transform: "translateX(4px)" } },
        // Detect page: scanning line moving over the leaf image (only while it is being analysed)
        scan: { "0%": { top: "0%" }, "100%": { top: "100%" } },
      },
      animation: {
        "fade-up": "fade-up 320ms cubic-bezier(0.22, 1, 0.36, 1) both",
        scan: "scan 1.8s ease-in-out infinite alternate",
        "fade-in": "fade-in 200ms ease-out both",
        "page-in": "page-in 220ms ease-out",
        "scale-in": "scale-in 180ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "slide-in-right": "slide-in-right 260ms cubic-bezier(0.22, 1, 0.36, 1) both",
        "slide-down": "slide-down 180ms cubic-bezier(0.22, 1, 0.36, 1) both",
        shake: "shake 280ms ease-in-out",
      },
    },
  },
  plugins: [],
};
