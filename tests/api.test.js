// tests/api.test.js
// Endpoint tests for /api/auth/*, /api/users and the given /api/messages.
// Run:  node --test tests/api.test.js     (Node 18+, nothing to install)
//
// The test starts its own small Express app on a free port with the real
// routes, so you do not need to run "npm start" first.
const test = require("node:test");
const assert = require("node:assert");
const express = require("express");

let server;
let base;

test.before(async () => {
  const app = express();
  app.use(express.json({ limit: "10kb" }));
  app.use("/api/auth", require("../backend/routes/auth"));
  app.use("/api/users", require("../backend/routes/users"));
  app.use("/api/messages", require("../backend/routes/messages"));
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "invalid JSON body" });
    res.status(500).json({ error: "internal server error" });
  });
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = "http://localhost:" + server.address().port;
});
test.after(() => server.close());

async function post(path, body) {
  const res = await fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
  return { status: res.status, data: await res.json() };
}

const GOOD = "Tr0ub4dor&3x!"; // strong password used in the tests

// ===================== POST /api/auth/password-strength =====================
test("password-strength: weak password -> 200 weak", async () => {
  const { status, data } = await post("/api/auth/password-strength", { password: "abc" });
  assert.strictEqual(status, 200);
  assert.strictEqual(data.strength, "weak");
  assert.ok(data.feedback.length > 0);
});
test("password-strength: medium password -> 200 medium", async () => {
  const { status, data } = await post("/api/auth/password-strength", { password: "Abcd123!" });
  assert.strictEqual(status, 200);
  assert.strictEqual(data.strength, "medium");
});
test("password-strength: strong password -> 200 strong", async () => {
  const { status, data } = await post("/api/auth/password-strength", { password: GOOD });
  assert.strictEqual(status, 200);
  assert.strictEqual(data.strength, "strong");
});
test("password-strength: missing password -> 400", async () => {
  const { status } = await post("/api/auth/password-strength", {});
  assert.strictEqual(status, 400);
});
test("password-strength: password is a number -> 400", async () => {
  const { status } = await post("/api/auth/password-strength", { password: 12345678 });
  assert.strictEqual(status, 400);
});
test("password-strength: invalid JSON -> 400", async () => {
  const { status } = await post("/api/auth/password-strength", "{bad json");
  assert.strictEqual(status, 400);
});

// ===================== POST /api/auth/signup =====================
test("signup: valid input -> 201, role user, no password in answer", async () => {
  const { status, data } = await post("/api/auth/signup", { username: "test_user1", password: GOOD });
  assert.strictEqual(status, 201);
  assert.strictEqual(data.user.username, "test_user1");
  assert.strictEqual(data.user.role, "user");
  assert.ok(!JSON.stringify(data).toLowerCase().includes("password"));
  assert.ok(!JSON.stringify(data).includes(GOOD));
});
test("signup: the client cannot choose its own role", async () => {
  const { status, data } = await post("/api/auth/signup", { username: "sneaky_admin", password: GOOD, role: "admin" });
  assert.strictEqual(status, 201);
  assert.strictEqual(data.user.role, "user");
});
test("signup: username already taken -> 409", async () => {
  const { status } = await post("/api/auth/signup", { username: "test_user1", password: GOOD });
  assert.strictEqual(status, 409);
});
test("signup: username taken ignoring letter case -> 409", async () => {
  const { status } = await post("/api/auth/signup", { username: "TEST_USER1", password: GOOD });
  assert.strictEqual(status, 409);
});
test("signup: existing dummy user name -> 409", async () => {
  const { status } = await post("/api/auth/signup", { username: "admin", password: GOOD });
  assert.strictEqual(status, 409);
});
test("signup: weak password -> 400 with feedback", async () => {
  const { status, data } = await post("/api/auth/signup", { username: "weak_user", password: "abc" });
  assert.strictEqual(status, 400);
  assert.ok(Array.isArray(data.feedback) && data.feedback.length > 0);
});
test("signup: password containing the username -> 400", async () => {
  const { status } = await post("/api/auth/signup", { username: "carol_x", password: "carol_x-Secret99!" });
  assert.strictEqual(status, 400);
});
test("signup: missing username -> 400", async () => {
  const { status } = await post("/api/auth/signup", { password: GOOD });
  assert.strictEqual(status, 400);
});
test("signup: missing password -> 400", async () => {
  const { status } = await post("/api/auth/signup", { username: "no_pass" });
  assert.strictEqual(status, 400);
});
test("signup: username too short -> 400", async () => {
  const { status } = await post("/api/auth/signup", { username: "ab", password: GOOD });
  assert.strictEqual(status, 400);
});
test("signup: username too long -> 400", async () => {
  const { status } = await post("/api/auth/signup", { username: "a".repeat(21), password: GOOD });
  assert.strictEqual(status, 400);
});
test("signup: username with forbidden characters -> 400", async () => {
  for (const name of ["bad name", "x'; DROP TABLE users; --", "<script>alert(1)</script>", "emoji😀name"]) {
    const { status } = await post("/api/auth/signup", { username: name, password: GOOD });
    assert.strictEqual(status, 400, name);
  }
});
test("signup: wrong types (number, array, object) -> 400", async () => {
  for (const body of [{ username: 123, password: GOOD }, { username: ["a"], password: GOOD }, { username: "type_test", password: { a: 1 } }]) {
    const { status } = await post("/api/auth/signup", body);
    assert.strictEqual(status, 400);
  }
});
test("signup: password longer than 64 characters -> 400", async () => {
  const { status } = await post("/api/auth/signup", { username: "long_pass", password: "Aa1!" + "x".repeat(61) });
  assert.strictEqual(status, 400);
});
test("signup: empty body -> 400", async () => {
  const { status } = await post("/api/auth/signup", {});
  assert.strictEqual(status, 400);
});

// ===================== POST /api/auth/login =====================
test("login: dummy user with the right password -> 200 { username, role }", async () => {
  const { status, data } = await post("/api/auth/login", { username: "omar", password: "Omar@Secure2026" });
  assert.strictEqual(status, 200);
  assert.deepStrictEqual(data, { username: "omar", role: "user" });
});
test("login: user created by signup can log in", async () => {
  const { status, data } = await post("/api/auth/login", { username: "test_user1", password: GOOD });
  assert.strictEqual(status, 200);
  assert.strictEqual(data.username, "test_user1");
});
test("login: username is not case sensitive, answer uses the real name", async () => {
  const { status, data } = await post("/api/auth/login", { username: "OMAR", password: "Omar@Secure2026" });
  assert.strictEqual(status, 200);
  assert.strictEqual(data.username, "omar");
});
test("login: wrong password and unknown user give the SAME 401 answer", async () => {
  const wrongPass = await post("/api/auth/login", { username: "omar", password: "wrong-Pass1!" });
  const noUser = await post("/api/auth/login", { username: "nobody_here", password: "Omar@Secure2026" });
  assert.strictEqual(wrongPass.status, 401);
  assert.strictEqual(noUser.status, 401);
  assert.deepStrictEqual(wrongPass.data, noUser.data);
  assert.strictEqual(wrongPass.data.error, "invalid username or password");
});
test("login: SQL injection text -> 401, nothing breaks", async () => {
  const { status } = await post("/api/auth/login", { username: "x'; DROP TABLE users; --", password: "anything" });
  assert.strictEqual(status, 401);
});
test("login: missing fields -> 400", async () => {
  assert.strictEqual((await post("/api/auth/login", {})).status, 400);
  assert.strictEqual((await post("/api/auth/login", { username: "omar" })).status, 400);
  assert.strictEqual((await post("/api/auth/login", { password: "x" })).status, 400);
});
test("login: wrong types (array / object) -> 400", async () => {
  const { status } = await post("/api/auth/login", { username: ["omar"], password: { $ne: 1 } });
  assert.strictEqual(status, 400);
});
test("login: very long input -> 401, no crash", async () => {
  const { status } = await post("/api/auth/login", { username: "a".repeat(5000), password: "b".repeat(5000) });
  assert.strictEqual(status, 401);
});

// ===================== GET /api/users =====================
test("users: returns id, username, role and NO passwords", async () => {
  const res = await fetch(base + "/api/users");
  const data = await res.json();
  assert.strictEqual(res.status, 200);
  assert.ok(data.count >= 3);
  for (const u of data.users) {
    assert.deepStrictEqual(Object.keys(u).sort(), ["id", "role", "username"]);
  }
});

// ===================== given endpoint still works with a signed-up user =====================
test("messages: a user created by signup can send a message", async () => {
  const { status, data } = await post("/api/messages", { sender: "test_user1", text: "Hello from a new user" });
  assert.strictEqual(status, 201);
  assert.strictEqual(data.message.sender, "test_user1");
});

// ===================== login brute-force protection =====================
test("login: 5 wrong passwords lock the account, then 429 even with the right password", async () => {
  await post("/api/auth/signup", { username: "lock_user", password: GOOD });
  for (let i = 0; i < 5; i++) {
    assert.strictEqual((await post("/api/auth/login", { username: "lock_user", password: "wrong-Pass1!" })).status, 401);
  }
  const blocked = await post("/api/auth/login", { username: "lock_user", password: GOOD });
  assert.strictEqual(blocked.status, 429);
  assert.strictEqual(blocked.data.error, "too many failed attempts, try again later");
});
test("login: an UNKNOWN username is locked the same way (no username leak)", async () => {
  for (let i = 0; i < 5; i++) await post("/api/auth/login", { username: "ghost_lock", password: "x" });
  assert.strictEqual((await post("/api/auth/login", { username: "ghost_lock", password: "x" })).status, 429);
});
test("login: a successful login clears the failed-attempt counter", async () => {
  await post("/api/auth/signup", { username: "reset_user", password: GOOD });
  for (let i = 0; i < 4; i++) await post("/api/auth/login", { username: "reset_user", password: "wrong-Pass1!" });
  assert.strictEqual((await post("/api/auth/login", { username: "reset_user", password: GOOD })).status, 200);
  for (let i = 0; i < 4; i++) {
    assert.strictEqual((await post("/api/auth/login", { username: "reset_user", password: "wrong-Pass1!" })).status, 401);
  }
});
test("login: locking one user does not block other users", async () => {
  assert.strictEqual((await post("/api/auth/login", { username: "omar", password: "Omar@Secure2026" })).status, 200);
});
