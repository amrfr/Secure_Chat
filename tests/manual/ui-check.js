// Optional manual UI check: runs the REAL frontend JS (signup meter, login, chat, logout, XSS) in jsdom
// against a running server.  Not part of "npm test" (it needs one extra dev tool).
//   1) npm start      2) npm install --no-save jsdom      3) node tests/manual/ui-check.js
// Creates a user called ui_user, so restart the server before running it again.
const { JSDOM, VirtualConsole } = require("jsdom");
const B = process.env.BASE_URL || "http://localhost:3000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pageErrors = [];   // every error a page script throws is collected here
const virtualConsole = new VirtualConsole();
virtualConsole.on("jsdomError", (e) => { if (!/Not implemented/.test(e.message)) pageErrors.push(e.message); });
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };

async function open(page, storage = {}) {
  const dom = await JSDOM.fromURL(B + "/" + page, { virtualConsole, runScripts: "dangerously", resources: "usable", pretendToBeVisual: true,
    beforeParse(w) { w.fetch = (u, o) => fetch(new URL(u, B), o); for (const k in storage) w.localStorage.setItem(k, storage[k]); } });
  await sleep(600);
  return dom;
}
const type = (w, el, v) => { el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); };

(async () => {
  // ---- signup page: live meter ----
  let d = await open("signup.html"), w = d.window, $ = (i) => w.document.getElementById(i);
  type(w, $("password"), "abc");
  ok($("strength-meter").classList.contains("weak") && $("strength-text").textContent === "Strength: Weak", "meter: weak");
  ok($("strength-feedback").children.length > 0, "meter: feedback list filled");
  type(w, $("password"), "Abcd123!");
  ok($("strength-meter").classList.contains("medium"), "meter: medium");
  type(w, $("password"), "Tr0ub4dor&3x!");
  ok($("strength-meter").classList.contains("strong") && $("strength-meter").querySelectorAll(".tooth.cut").length === 5, "meter: strong, key has all 5 teeth");
  const metCount = () => $("strength-feedback").querySelectorAll("li.met").length;
  ok(metCount() === 5 && $("strength-feedback").children.length === 5, "checklist: all 5 rules ticked for a strong password");
  type(w, $("password"), "abc");
  ok(metCount() === 1 && $("strength-feedback").children.length === 5, "checklist: only the lowercase rule ticked for 'abc'");
  ok($("strength-meter").querySelectorAll(".tooth.cut").length === 1 && $("strength-meter").querySelector(".tooth.t2").classList.contains("cut"), "meter: 'abc' cuts only tooth 2 (the lowercase rule)");
  type(w, $("username"), "dana_x"); type(w, $("password"), "Dana_x-Secret99!");
  ok($("strength-feedback").querySelector("li.problem") && /username/.test($("strength-feedback").querySelector("li.problem").textContent), "checklist: shows 'contains username' problem");
  type(w, $("username"), "");
  type(w, $("password"), "");
  ok($("strength-text").textContent === "No password yet" && $("strength-meter").querySelectorAll(".tooth.cut").length === 0, "meter: key resets when empty");
  ok($("strength-feedback").children.length === 5 && metCount() === 0, "checklist: empty password shows the 5 rules as a to-do list");
  // theme toggle
  const html = w.document.documentElement, before = html.getAttribute("data-theme");
  $("theme-toggle").click();
  ok(html.getAttribute("data-theme") !== before && w.localStorage.getItem("theme") === html.getAttribute("data-theme"), "theme: toggle flips data-theme and remembers it");
  // show password
  $("show-password").click();
  ok($("password").type === "text" && $("confirm-password").type === "text", "show password toggles both fields");
  // mismatch
  type(w, $("username"), "ui_user"); type(w, $("password"), "Tr0ub4dor&3x!"); type(w, $("confirm-password"), "different");
  $("signup-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
  await sleep(200);
  ok(/do not match/i.test($("form-message").textContent) && $("confirm-password").classList.contains("invalid"), "signup: mismatch error + invalid style");
  // XSS in username is blocked before sending
  type(w, $("username"), "<img src=x onerror=alert(1)>"); type(w, $("confirm-password"), "Tr0ub4dor&3x!");
  $("signup-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
  await sleep(200);
  ok(/Username must be/.test($("form-message").textContent) && !$("form-message").querySelector("img"), "signup: bad username rejected, shown as text");
  // success
  type(w, $("username"), "ui_user");
  $("signup-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
  await sleep(600);
  ok(/Account created/.test($("form-message").textContent) && $("form-message").classList.contains("success"), "signup: success message");
  // duplicate
  d = await open("signup.html"); w = d.window; $ = (i) => w.document.getElementById(i);
  type(w, $("username"), "ui_user"); type(w, $("password"), "Tr0ub4dor&3x!"); type(w, $("confirm-password"), "Tr0ub4dor&3x!");
  $("signup-form").dispatchEvent(new w.Event("submit", { cancelable: true }));
  await sleep(600);
  ok(/already taken/.test($("form-message").textContent), "signup: duplicate shows server error");

  // ---- login page ----
  d = await open("index.html"); w = d.window; $ = (i) => w.document.getElementById(i);
  $("login-form").dispatchEvent(new w.Event("submit", { cancelable: true })); await sleep(100);
  ok(/enter your username/.test($("form-message").textContent), "login: empty username message");
  type(w, $("username"), "ui_user"); type(w, $("password"), "wrongwrong");
  $("login-form").dispatchEvent(new w.Event("submit", { cancelable: true })); await sleep(600);
  ok($("form-message").textContent === "invalid username or password", "login: generic error on wrong password");
  ok($("key").classList.contains("shake"), "login: key shakes after a wrong password");
  type(w, $("username"), "nobody"); 
  $("login-form").dispatchEvent(new w.Event("submit", { cancelable: true })); await sleep(600);
  ok($("form-message").textContent === "invalid username or password", "login: SAME generic error for unknown user");
  type(w, $("username"), "ui_user"); type(w, $("password"), "Tr0ub4dor&3x!");
  $("login-form").dispatchEvent(new w.Event("submit", { cancelable: true })); await sleep(600);
  ok(w.localStorage.getItem("username") === "ui_user", "login: username saved in localStorage");
  ok($("key").classList.contains("insert"), "login: key slides into the lock after a correct password");
  ok(!w.localStorage.getItem("password") && !JSON.stringify(w.localStorage).includes("Tr0ub4dor"), "login: password NOT stored in localStorage");

  // ---- chat page ----
  d = await open("chat.html", { username: "ui_user" }); w = d.window; $ = (i) => w.document.getElementById(i);
  ok($("current-user").textContent === "ui_user", "chat: shows logged in user");
  ok($("user-list").children.length >= 4 && [...$("user-list").children].some((li) => li.textContent.includes("moderator")), "chat: users list with roles");
  ok($("messages").children.length >= 3, "chat: history loaded");
  const evil = "<img src=x onerror=alert(1)><script>window.pwned=1</script>";
  type(w, $("message-input"), evil);
  $("message-form").dispatchEvent(new w.Event("submit", { cancelable: true })); await sleep(500);
  const last = $("messages").lastElementChild;
  ok(last.classList.contains("mine") && last.querySelector(".message-text").textContent === evil, "chat: sent message shown as plain text, marked mine");
  ok(!$("messages").querySelector("img, script") && !w.pwned, "chat: XSS payload NOT executed/rendered as HTML");
  // grouping: a second message from the same person right after the first shows no repeated name
  type(w, $("message-input"), "second line");
  $("message-form").dispatchEvent(new w.Event("submit", { cancelable: true })); await sleep(500);
  const rows = $("messages").querySelectorAll(".message");
  const lastRow = rows[rows.length - 1];
  ok(lastRow.classList.contains("continued") && !lastRow.querySelector(".message-author") && rows[rows.length - 2].querySelector(".message-author"), "chat: messages from the same person are grouped under one name");
  // new chat features
  ok($("user-count").textContent === String($("user-list").children.length), "chat: users count matches the list");
  ok($("messages").querySelector(".day-separator"), "chat: day separator shown");
  type(w, $("message-input"), "hello");
  ok($("char-count").textContent === "5/500", "chat: character counter updates");
  // auto-refresh: a message from ANOTHER user (sent straight to the API) must appear without reload
  const countBefore = $("messages").querySelectorAll(".message").length;
  await fetch(B + "/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sender: "mariam", text: "polled message" }) });
  await sleep(5600);
  const texts = [...$("messages").querySelectorAll(".message-text")].map((p) => p.textContent);
  ok(texts.includes("polled message"), "auto-refresh: message from another user appears by itself");
  ok(texts.filter((t) => t === "polled message").length === 1 && $("messages").querySelectorAll(".message").length === countBefore + 1, "auto-refresh: no duplicates after another refresh");
  $("theme-toggle").click();
  ok(["light", "dark"].includes(w.document.documentElement.getAttribute("data-theme")), "chat: theme toggle works");
  $("logout-btn").click(); await sleep(200);
  ok(w.localStorage.getItem("username") === null, "logout: username cleared");
  // not logged in -> redirect check
  d = await open("chat.html"); 
  ok(d.window.localStorage.getItem("username") === null, "chat without login: no user stored (page redirects to login)");
  ok(pageErrors.length === 0, "no JavaScript errors on any page" + (pageErrors.length ? ": " + pageErrors[0] : ""));
  console.log(fails ? `\n${fails} FAILED` : "\nALL UI CHECKS PASSED");
  process.exit(fails ? 1 : 0);
})();
