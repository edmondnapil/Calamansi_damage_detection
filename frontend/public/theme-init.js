// Runs before the page is drawn (loaded in <head>), so the saved theme is applied without a flash.
// Saved choice ("light"/"dark") wins; otherwise the operating system's setting. See src/lib/theme.tsx.
(function () {
  var dark = false;
  try {
    var saved = localStorage.getItem("theme");
    dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch (e) {
    /* storage blocked: fall back to light */
  }
  document.documentElement.classList.toggle("dark", dark);
})();
