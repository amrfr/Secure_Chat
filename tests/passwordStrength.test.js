// tests/passwordStrength.test.js
// Unit tests for backend/utils/passwordStrength.js
// Run:  node --test tests/passwordStrength.test.js     (Node 18+, nothing to install)
const test = require("node:test");
const assert = require("node:assert");
const { checkPasswordStrength } = require("../backend/utils/passwordStrength");

const strengthOf = (p, u) => checkPasswordStrength(p, u).strength;

// ---------- weak ----------
test("weak: short lowercase word", () => assert.strictEqual(strengthOf("abc"), "weak"));
test("weak: only digits", () => assert.strictEqual(strengthOf("12345678"), "weak"));
test("weak: all 4 types but too short", () => assert.strictEqual(strengthOf("Ab1!"), "weak"));
test("weak: common password that passes most rules", () => assert.strictEqual(strengthOf("Password1"), "weak"));
test("weak: contains the username", () => assert.strictEqual(strengthOf("omar_Secret99!", "omar"), "weak"));
test("weak: contains the username in other letter case", () => assert.strictEqual(strengthOf("xxOMARxx9!Zz", "omar"), "weak"));

// ---------- medium ----------
test("medium: 8+ chars, 4 rules, no special character", () => assert.strictEqual(strengthOf("Abcdefg1"), "medium"));
test("medium: all 5 rules but under 12 characters", () => assert.strictEqual(strengthOf("Abcd123!"), "medium"));

// ---------- strong ----------
test("strong: all 5 rules and 12+ characters", () => assert.strictEqual(strengthOf("Tr0ub4dor&3x!"), "strong"));
test("strong: a short username (under 3 letters) is ignored", () => assert.strictEqual(strengthOf("Tr0ub4dor&3x!", "ab"), "strong"));

// ---------- score and feedback ----------
test("score counts the rules passed", () => {
  assert.strictEqual(checkPasswordStrength("abcdefgh").score, 2);   // length + lowercase
  assert.strictEqual(checkPasswordStrength("Abcd123!").score, 5);
});
test("feedback lists exactly what is missing", () => {
  assert.deepStrictEqual(checkPasswordStrength("abcdefgh").feedback, [
    "Add an uppercase letter",
    "Add a number",
    "Add a special character (for example ! @ # $ %)"
  ]);
});
test("a strong password has no feedback", () => assert.deepStrictEqual(checkPasswordStrength("Tr0ub4dor&3x!").feedback, []));

// ---------- edge cases ----------
test("edge: empty text", () => {
  const r = checkPasswordStrength("");
  assert.strictEqual(r.strength, "weak");
  assert.strictEqual(r.score, 0);
});
test("edge: only spaces", () => assert.strictEqual(strengthOf("          "), "weak"));
test("edge: 64 characters is allowed", () => assert.strictEqual(strengthOf("Aa1!" + "x".repeat(60)), "strong"));
test("edge: 65 characters is rejected", () => {
  const r = checkPasswordStrength("Aa1!" + "x".repeat(61));
  assert.strictEqual(r.strength, "weak");
  assert.ok(r.feedback[0].includes("at most"));
});
test("edge: very long text (10 000 characters)", () => assert.strictEqual(strengthOf("A1!a".repeat(2500)), "weak"));
test("edge: not text (number, null, undefined, object, array)", () => {
  for (const value of [12345678, null, undefined, {}, ["Abcd123!"]]) {
    assert.strictEqual(strengthOf(value), "weak");
  }
});
test("edge: spaces inside a password are allowed", () => assert.strictEqual(strengthOf("My pass phrase 2026!"), "strong"));
test("edge: unicode letters count as special characters, no crash", () => {
  assert.doesNotThrow(() => checkPasswordStrength("Pässwörd1ñ😀"));
});

// ---------- common password list ----------
test("weak: common passwords are rejected even when they pass most rules", () => {
  for (const p of ["P@ssw0rd", "Welcome1", "Qwerty123", "Changeme", "Admin123"]) {
    assert.strictEqual(strengthOf(p), "weak", p);
  }
});
