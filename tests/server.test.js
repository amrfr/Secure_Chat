// tests/server.test.js
// Tests the REAL app from backend/server.js: static files, 404 handling, size limit.
// Run:  node --test tests/server.test.js
const test = require("node:test");
const assert = require("node:assert");
const app = require("../backend/server");

let server;
let base;
test.before(async () => {
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = "http://localhost:" + server.address().port;
});
test.after(() => server.close());

test("serves the login page at /", async () => {
  const res = await fetch(base + "/");
  assert.strictEqual(res.status, 200);
  assert.ok((await res.text()).includes("login-form"));
});
test("serves signup.html and chat.html", async () => {
  for (const page of ["/signup.html", "/chat.html"]) {
    assert.strictEqual((await fetch(base + page)).status, 200, page);
  }
});
test("unknown /api path -> 404 JSON", async () => {
  const res = await fetch(base + "/api/nope");
  assert.strictEqual(res.status, 404);
  assert.deepStrictEqual(await res.json(), { error: "endpoint not found" });
});
test("body over 10kb -> 413 (not 500)", async () => {
  const res = await fetch(base + "/api/auth/password-strength", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "a".repeat(20000) })
  });
  assert.strictEqual(res.status, 413);
});
test("invalid JSON -> 400", async () => {
  const res = await fetch(base + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{oops"
  });
  assert.strictEqual(res.status, 400);
});
test("API answers never contain password, hash or salt", async () => {
  const texts = [];
  for (const url of ["/api/users", "/api/messages"]) texts.push(await (await fetch(base + url)).text());
  const signup = await fetch(base + "/api/auth/signup", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "leak_check", password: "Tr0ub4dor&3x!" })
  });
  texts.push(await signup.text());
  for (const t of texts) assert.ok(!/hash|salt|password|Tr0ub4dor/i.test(t));
});

// ---------- security headers ----------
test("every page and API answer has the security headers", async () => {
  for (const url of ["/", "/signup.html", "/chat.html", "/api/users", "/api/nope"]) {
    const h = (await fetch(base + url)).headers;
    assert.ok(h.get("content-security-policy").includes("default-src 'self'"), url + " CSP");
    assert.strictEqual(h.get("x-content-type-options"), "nosniff", url);
    assert.strictEqual(h.get("x-frame-options"), "DENY", url);
    assert.strictEqual(h.get("referrer-policy"), "no-referrer", url);
  }
});
test("the server does not reveal it is Express", async () => {
  assert.strictEqual((await fetch(base + "/")).headers.get("x-powered-by"), null);
});
test("API answers are not cached (no-store)", async () => {
  assert.strictEqual((await fetch(base + "/api/users")).headers.get("cache-control"), "no-store");
});
test("pages have NO inline scripts or inline style attributes (the CSP would block them)", async () => {
  for (const page of ["/", "/signup.html", "/chat.html"]) {
    const html = await (await fetch(base + page)).text();
    assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), page + " has an inline <script>");
    assert.ok(!/\sstyle\s*=/i.test(html), page + " has a style= attribute");
    assert.ok(!/\son[a-z]+\s*=/i.test(html), page + " has an inline event handler");
  }
});

// ---------- friendly message when the port is busy ----------
test("starting a second server on a busy port prints a helpful message and exits", async () => {
  const { spawn } = require("node:child_process");
  const path = require("node:path");
  const net = require("node:net");
  const blocker = net.createServer();
  await new Promise((resolve) => blocker.listen(0, resolve));
  const port = blocker.address().port;

  const child = spawn(process.execPath, [path.join(__dirname, "..", "backend", "server.js")], { env: { ...process.env, PORT: String(port) } });
  let output = "";
  child.stderr.on("data", (d) => (output += d));
  const code = await new Promise((resolve) => child.on("exit", resolve));
  blocker.close();

  assert.strictEqual(code, 1);
  assert.ok(output.includes("already in use"), output);
  assert.ok(!output.includes("at Server.setupListenHandle"), "should not print a stack trace");
});

// ---------- friendly start-up error ----------
test("starting a second copy on a used port prints a short help message and exits with code 1", async () => {
  const { spawnSync } = require("node:child_process");
  const path = require("path");
  const usedPort = server.address().port;          // this test file's own server is using it
  const result = spawnSync(process.execPath, [path.join(__dirname, "..", "backend", "server.js")],
    { env: { ...process.env, PORT: String(usedPort) }, encoding: "utf8", timeout: 10000 });
  assert.strictEqual(result.status, 1);
  assert.ok(result.stderr.includes("already in use"));
  assert.ok(result.stderr.includes("set PORT="));
  assert.ok(!result.stderr.includes("at Server.setupListenHandle"), "no raw stack trace");
});
