// tests/contrast.test.js
// Accessibility: checks the WCAG 2.1 contrast ratio of the colour pairs in frontend/css/style.css,
// for the light AND the dark theme.
//   - normal text needs at least 4.5 : 1 (level AA)
//   - parts of the interface that are not text (input borders, focus rings, the key) need 3 : 1
// The colours are read from the CSS file itself, so changing a colour re-tests it.
// Run:  node --test tests/contrast.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const css = fs.readFileSync(path.join(__dirname, "..", "frontend", "css", "style.css"), "utf8");

// Read the variables of one block, e.g. ":root {" or ':root[data-theme="dark"] {'
function readVariables(selector) {
  const start = css.indexOf(selector + " {");
  const block = css.slice(start, css.indexOf("\n}", start));
  const vars = {};
  for (const [, name, value] of block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    vars[name.replace(/^color-/, "")] = value;          // "--color-text" -> "text"
  }
  return vars;
}
const light = readVariables(":root");
const dark = { ...light, ...readVariables(':root[data-theme="dark"]') }; // dark only overrides some

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, what it is, minimum ratio]
const pairs = (v) => [
  // ----- text (4.5 : 1) -----
  [v.text, v.bg, "text on page", 4.5],
  [v.text, v.surface, "text in input fields", 4.5],
  [v.muted, v.bg, "muted text on page", 4.5],
  [v.muted, v.surface, "muted text in input fields", 4.5],
  [v["on-primary"], v.primary, "button text on primary button", 4.5],
  [v.error, v.bg, "error text on page", 4.5],
  [v.success, v.bg, "success text on page", 4.5],
  [v.weak, v.bg, "weak text on page", 4.5],
  [v.medium, v.bg, "medium text on page", 4.5],
  [v.strong, v.bg, "strong text on page", 4.5],
  [v["sidebar-text"], v.sidebar, "sidebar text", 4.5],
  [v["sidebar-muted"], v.sidebar, "sidebar muted text", 4.5],
  [v["panel-text"], v["panel-bg"], "text on the key panel", 4.5],
  [v["panel-muted"], v["panel-bg"], "muted text on the key panel", 4.5],
  // ----- not text (3 : 1) -----
  [v["field-border"], v.surface, "input border", 3],
  [v.accent, v.bg, "focus ring and own-message rule on page", 3],
  [v.accent, v.surface, "focus ring on input fields", 3],
  [v.accent, v.sidebar, "focus ring on sidebar", 3],
  [v["key-empty"], v["panel-bg"], "key without teeth", 3],
  [v["key-weak"], v["panel-bg"], "weak key", 3],
  [v["key-medium"], v["panel-bg"], "medium key", 3],
  [v["key-strong"], v["panel-bg"], "strong key", 3]
];

for (const [themeName, vars] of [["light", light], ["dark", dark]]) {
  for (const [fg, bg, what, minimum] of pairs(vars)) {
    test(`${themeName} theme: ${what} has contrast of at least ${minimum}:1`, () => {
      assert.ok(fg && bg, `a colour variable for "${what}" is missing in style.css`);
      const ratio = contrast(fg, bg);
      assert.ok(ratio >= minimum, `${what}: ${fg} on ${bg} is only ${ratio.toFixed(2)}:1`);
    });
  }
}
