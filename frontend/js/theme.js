/*
 * theme.js
 * ------------------------------------------------------------
 * Light / dark theme. Loaded in the <head> of every page so the right theme is
 * applied BEFORE the page is drawn (no white flash).
 *
 * How it works:
 *   - the theme is the value of the attribute data-theme on <html>  ("light" or "dark")
 *   - style.css has one set of colour variables per theme
 *   - the choice is remembered in localStorage (only the word "light" or "dark")
 *   - the first time, we follow the computer's setting (prefers-color-scheme)
 */
(function () {
  const KEY = "theme";

  function loadSaved() {
    try { return localStorage.getItem(KEY); } catch (err) { return null; }
  }
  function save(theme) {
    try { localStorage.setItem(KEY, theme); } catch (err) { /* private mode: ignore */ }
  }

  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const saved = loadSaved();
  const start = saved === "light" || saved === "dark" ? saved : (prefersDark ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", start);

  // The button exists only after the page is parsed
  document.addEventListener("DOMContentLoaded", () => {
    const button = document.getElementById("theme-toggle");
    if (!button) return;

    function paint() {
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      button.textContent = dark ? "\u2600" : "\u263E";           // sun / moon
      button.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
      button.title = button.getAttribute("aria-label");
    }

    button.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      save(next);
      paint();
    });
    paint();
  });
})();
