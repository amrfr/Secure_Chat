// tests/parity.test.js
// The coursework says the frontend and backend must use the SAME password rules.
// This test loads the browser function evaluatePassword() from frontend/js/signup.js
// (inside a fake page) and checks it gives the same answer as the backend for many passwords.
// Run:  node --test tests/parity.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { checkPasswordStrength } = require("../backend/utils/passwordStrength");

// A tiny fake "document" so signup.js can load without a browser.
function fakeElement() {
  return { addEventListener() {}, querySelector: () => fakeElement(), querySelectorAll: () => [], classList: { toggle() {} }, style: {},
           value: "", replaceChildren() {}, appendChild() {} };
}
const sandbox = { document: { getElementById: () => fakeElement(), createElement: () => fakeElement() }, window: {}, fetch() {}, setTimeout() {} };
vm.createContext(sandbox);
const code = fs.readFileSync(path.join(__dirname, "..", "frontend", "js", "signup.js"), "utf8");
// "const" declarations are not visible outside vm, so we read the function through a wrapper line.
vm.runInContext(code + "\nthis.evaluatePassword = evaluatePassword;", sandbox);
const frontend = sandbox.evaluatePassword;

const samples = [
  ["abc"], ["12345678"], ["Ab1!"], ["Password1"], ["omar_Secret99!", "omar"], ["xxOMARxx9!Zz", "omar"],
  ["Abcdefg1"], ["Abcd123!"], ["Tr0ub4dor&3x!"], ["Tr0ub4dor&3x!", "ab"], ["abcdefgh"],
  ["          "], ["Aa1!" + "x".repeat(60)], ["Aa1!" + "x".repeat(61)], ["My pass phrase 2026!"],
  ["Pässwörd1ñ😀"], ["PASSWORD1!"], ["password"], ["Welcome1"], ["A1!a".repeat(2500)]
];

for (const [password, username] of samples) {
  test(`frontend and backend agree: "${password.slice(0, 20)}"${username ? " (user " + username + ")" : ""}`, () => {
    // JSON round trip: objects made inside vm have a different prototype, so we compare their content only
    const fromBrowser = JSON.parse(JSON.stringify(frontend(password, username)));
    assert.deepStrictEqual(fromBrowser, checkPasswordStrength(password, username));
  });
}
