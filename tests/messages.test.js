// tests/messages.test.js
// Tests for the GIVEN endpoints GET/POST /api/messages (we only test them, we do not change them).
// Run:  node --test tests/messages.test.js
const test = require("node:test");
const assert = require("node:assert");
const express = require("express");

let server;
let base;

test.before(async () => {
  const app = express();
  app.use(express.json({ limit: "10kb" }));
  app.use("/api/messages", require("../backend/routes/messages"));
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "invalid JSON body" });
    res.status(500).json({ error: "internal server error" });
  });
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = "http://localhost:" + server.address().port;
});
test.after(() => server.close());

async function post(body) {
  const res = await fetch(base + "/api/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
  return { status: res.status, data: await res.json() };
}
async function get(query = "") {
  const res = await fetch(base + "/api/messages" + query);
  return { status: res.status, data: await res.json() };
}

// ---------- GET ----------
test("GET: returns 200 with count and the dummy messages, oldest first", async () => {
  const { status, data } = await get();
  assert.strictEqual(status, 200);
  assert.ok(data.count >= 3);
  assert.strictEqual(data.count, data.messages.length);
  const times = data.messages.map((m) => new Date(m.sent_at).getTime());
  assert.deepStrictEqual(times, [...times].sort((a, b) => a - b));
});
test("GET: every message has id, sender, text and sent_at", async () => {
  const { data } = await get();
  for (const m of data.messages) {
    assert.deepStrictEqual(Object.keys(m).sort(), ["id", "sender", "sent_at", "text"]);
  }
});
test("GET: ?limit=2 returns the last 2 messages", async () => {
  const all = (await get()).data.messages;
  const { status, data } = await get("?limit=2");
  assert.strictEqual(status, 200);
  assert.strictEqual(data.count, 2);
  assert.deepStrictEqual(data.messages, all.slice(-2));
});
test("GET: invalid limit (0, -1, abc, 1.5) -> 400", async () => {
  for (const q of ["?limit=0", "?limit=-1", "?limit=abc", "?limit=1.5"]) {
    assert.strictEqual((await get(q)).status, 400, q);
  }
});

// ---------- POST ----------
test("POST: valid message -> 201, server sets id and time", async () => {
  const before = Date.now();
  const { status, data } = await post({ sender: "omar", text: "  Hello  " });
  assert.strictEqual(status, 201);
  assert.strictEqual(data.message.sender, "omar");
  assert.strictEqual(data.message.text, "Hello"); // trimmed
  assert.ok(Number.isInteger(data.message.id));
  assert.ok(new Date(data.message.sent_at).getTime() >= before - 1000);
});
test("POST: client cannot choose the id or the time", async () => {
  const { data } = await post({ sender: "omar", text: "fake", id: 999, sent_at: "2000-01-01T00:00:00.000Z" });
  assert.notStrictEqual(data.message.id, 999);
  assert.notStrictEqual(data.message.sent_at, "2000-01-01T00:00:00.000Z");
});
test("POST: new message appears in GET", async () => {
  await post({ sender: "mariam", text: "visible in history" });
  const { data } = await get();
  assert.ok(data.messages.some((m) => m.text === "visible in history"));
});
test("POST: ids are unique", async () => {
  const a = (await post({ sender: "omar", text: "one" })).data.message.id;
  const b = (await post({ sender: "omar", text: "two" })).data.message.id;
  assert.notStrictEqual(a, b);
});
test("POST: missing, empty or spaces-only text -> 400", async () => {
  for (const body of [{ sender: "omar" }, { sender: "omar", text: "" }, { sender: "omar", text: "    " }]) {
    assert.strictEqual((await post(body)).status, 400);
  }
});
test("POST: missing or empty sender -> 400", async () => {
  for (const body of [{ text: "hi" }, { sender: "", text: "hi" }, { sender: "  ", text: "hi" }]) {
    assert.strictEqual((await post(body)).status, 400);
  }
});
test("POST: wrong types -> 400", async () => {
  for (const body of [{ sender: 1, text: "hi" }, { sender: "omar", text: 123 }, { sender: ["omar"], text: "hi" }, { sender: "omar", text: { a: 1 } }]) {
    assert.strictEqual((await post(body)).status, 400);
  }
});
test("POST: text of 500 characters OK, 501 rejected", async () => {
  assert.strictEqual((await post({ sender: "omar", text: "a".repeat(500) })).status, 201);
  assert.strictEqual((await post({ sender: "omar", text: "a".repeat(501) })).status, 400);
});
test("POST: unknown sender -> 404", async () => {
  assert.strictEqual((await post({ sender: "ghost", text: "boo" })).status, 404);
});
test("POST: invalid JSON -> 400", async () => {
  assert.strictEqual((await post("{not json")).status, 400);
});
test("POST: HTML/script text is stored as plain text (the frontend shows it with textContent)", async () => {
  const evil = "<img src=x onerror=alert(1)>";
  const { status, data } = await post({ sender: "omar", text: evil });
  assert.strictEqual(status, 201);
  assert.strictEqual(data.message.text, evil);
});
