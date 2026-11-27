/*
 * utils/passwordStrength.js
 * ------------------------------------------------------------
 * The BACKEND password strength checker.
 * The frontend has its own copy of the SAME rules (frontend/js/signup.js)
 * to give instant feedback, but this one is the one that really matters,
 * because the backend cannot trust anything the browser sends.
 *
 * THE 5 RULES (each rule passed = 1 point, so score is 0..5):
 *   1. at least 8 characters      -> short passwords are easy to brute force
 *   2. a lowercase letter (a-z)   -> each character type makes the set of
 *   3. an uppercase letter (A-Z)     possible characters bigger, so an
 *   4. a digit (0-9)                 attacker has more to try
 *   5. a special character (! @ # $ % ...)
 *
 * HARD LIMITS (these make the password "weak" whatever the score is):
 *   - empty, or only spaces
 *   - longer than 64 characters (stops huge inputs; bcrypt-style hashers
 *     also ignore everything after ~72 bytes)
 *   - found in a list of 40 very common passwords
 *   - contains the username (an attacker tries this first)
 *
 * STRENGTH:
 *   weak   -> a hard limit is broken, OR shorter than 8, OR score 3 or less
 *   strong -> all 5 rules passed AND 12 or more characters
 *   medium -> everything else (score 4, or score 5 with 8-11 characters)
 *
 * Return value:  { score, strength, feedback }
 *   score    0..5   number of rules passed
 *   strength "weak" | "medium" | "strong"
 *   feedback array of short messages: what the user should fix
 */

const MIN_LENGTH = 8;
const STRONG_LENGTH = 12;
const MAX_LENGTH = 64;

// List of very common passwords (lower case). A real system would use
// a bigger list, for example the top 10 000 passwords.
const COMMON_PASSWORDS = [
  "password", "password1", "password123", "passw0rd", "p@ssw0rd", "p@ssword1",
  "12345678", "123456789", "1234567890", "11111111", "00000000", "87654321",
  "qwerty123", "qwertyuiop", "qwerty12", "1q2w3e4r", "1qaz2wsx", "asdfghjkl", "zxcvbnm1",
  "iloveyou", "welcome1", "welcome123", "letmein123", "monkey123", "dragon123", "football1",
  "baseball1", "superman1", "trustno1", "sunshine1", "princess1", "master123", "shadow123",
  "admin123", "administrator", "changeme", "default123", "abc12345", "abcd1234", "test1234"
];

// THE 5 RULES AS DATA: one row per rule. Adding or changing a rule means editing ONE row,
// and score + feedback are produced by the same loop (no copy-pasted if/else blocks).
const RULES = [
  { test: (p) => p.length >= MIN_LENGTH,     tip: `Use at least ${MIN_LENGTH} characters` },
  { test: (p) => /[a-z]/.test(p),            tip: "Add a lowercase letter" },
  { test: (p) => /[A-Z]/.test(p),            tip: "Add an uppercase letter" },
  { test: (p) => /[0-9]/.test(p),            tip: "Add a number" },
  { test: (p) => /[^A-Za-z0-9\s]/.test(p),   tip: "Add a special character (for example ! @ # $ %)" }
];

/**
 * @param {string} password  the password to check
 * @param {string} [username] optional: the password must not contain it
 * @returns {{score: number, strength: string, feedback: string[]}}
 */
function checkPasswordStrength(password, username) {
  // The type is checked first: requests can be sent without the browser,
  // so "password" could be a number, null, an object ...
  if (typeof password !== "string") {
    return { score: 0, strength: "weak", feedback: ["Password must be text"] };
  }
  if (password.trim().length === 0) {
    return { score: 0, strength: "weak", feedback: ["Password cannot be empty or only spaces"] };
  }
  if (password.length > MAX_LENGTH) {
    return { score: 0, strength: "weak", feedback: [`Password must be at most ${MAX_LENGTH} characters`] };
  }

  // Run every rule: a passed rule adds 1 point, a failed rule adds a tip.
  const feedback = [];
  let score = 0;
  for (const rule of RULES) {
    if (rule.test(password)) score++;
    else feedback.push(rule.tip);
  }
  const longEnough = RULES[0].test(password);

  // Hard limits
  const isCommon = COMMON_PASSWORDS.includes(password.toLowerCase());
  if (isCommon) feedback.push("This password is too common");

  const name = typeof username === "string" ? username.trim().toLowerCase() : "";
  const hasUsername = name.length >= 3 && password.toLowerCase().includes(name);
  if (hasUsername) feedback.push("Password must not contain your username");

  let strength;
  if (!longEnough || isCommon || hasUsername || score <= 3) {
    strength = "weak";
  } else if (score === RULES.length && password.length >= STRONG_LENGTH) {
    strength = "strong";
  } else {
    strength = "medium";
  }

  return { score, strength, feedback };
}

module.exports = { checkPasswordStrength, RULES, MIN_LENGTH, STRONG_LENGTH, MAX_LENGTH };
