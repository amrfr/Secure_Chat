/*
 * signup.js
 * ------------------------------------------------------------
 * PART A: live password strength meter (runs while the user types)
 * PART B: submit the signup form to POST /api/auth/signup
 *
 * Why check the password on BOTH sides?
 *   - Frontend check: fast feedback for the user (better UX).
 *   - Backend check: real security, because anyone can skip the browser
 *     and send requests directly (Postman, curl, a script ...).
 * The rules below are the SAME as backend/utils/passwordStrength.js.
 */

const signupForm = document.getElementById("signup-form");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const confirmInput = document.getElementById("confirm-password");
const showPasswordBox = document.getElementById("show-password");
const strengthMeter = document.getElementById("strength-meter");
const keyTeeth = strengthMeter.querySelectorAll(".tooth");   // the 5 teeth of the key (one per rule)
const strengthText = document.getElementById("strength-text");
const strengthFeedback = document.getElementById("strength-feedback");
const formMessage = document.getElementById("form-message");
const submitBtn = signupForm.querySelector("button[type='submit']");

const USERNAME_REGEX = /^[A-Za-z0-9_]{3,20}$/;  // same as the backend
const MIN_LENGTH = 8;
const STRONG_LENGTH = 12;
const MAX_LENGTH = 64;
const COMMON_PASSWORDS = [
  "password", "password1", "password123", "passw0rd", "p@ssw0rd", "p@ssword1",
  "12345678", "123456789", "1234567890", "11111111", "00000000", "87654321",
  "qwerty123", "qwertyuiop", "qwerty12", "1q2w3e4r", "1qaz2wsx", "asdfghjkl", "zxcvbnm1",
  "iloveyou", "welcome1", "welcome123", "letmein123", "monkey123", "dragon123", "football1",
  "baseball1", "superman1", "trustno1", "sunshine1", "princess1", "master123", "shadow123",
  "admin123", "administrator", "changeme", "default123", "abc12345", "abcd1234", "test1234"
];

function showMessage(text, type) {
  formMessage.textContent = text;
  formMessage.className = "form-message " + type;
}

// THE 5 RULES AS DATA (same rules, same order as RULES in backend/utils/passwordStrength.js).
//   label = the positive wording shown in the checklist, tip = the wording of the backend feedback
const RULES = [
  { label: "At least " + MIN_LENGTH + " characters",       tip: "Use at least " + MIN_LENGTH + " characters",             test: (p) => p.length >= MIN_LENGTH },
  { label: "A lowercase letter (a-z)",                     tip: "Add a lowercase letter",                                 test: (p) => /[a-z]/.test(p) },
  { label: "An uppercase letter (A-Z)",                    tip: "Add an uppercase letter",                                test: (p) => /[A-Z]/.test(p) },
  { label: "A number (0-9)",                               tip: "Add a number",                                           test: (p) => /[0-9]/.test(p) },
  { label: "A special character (! @ # $ %)",              tip: "Add a special character (for example ! @ # $ %)",        test: (p) => /[^A-Za-z0-9\s]/.test(p) }
];

// The same logic as checkPasswordStrength() in the backend.
// Returns { score (0..5), strength ("weak" | "medium" | "strong"), feedback: [...] }
function evaluatePassword(password, username) {
  if (password.trim().length === 0) {
    return { score: 0, strength: "weak", feedback: ["Password cannot be empty or only spaces"] };
  }
  if (password.length > MAX_LENGTH) {
    return { score: 0, strength: "weak", feedback: ["Password must be at most " + MAX_LENGTH + " characters"] };
  }

  const feedback = [];
  let score = 0;
  for (const rule of RULES) {
    if (rule.test(password)) score++;
    else feedback.push(rule.tip);
  }
  const longEnough = RULES[0].test(password);

  const isCommon = COMMON_PASSWORDS.includes(password.toLowerCase());
  if (isCommon) feedback.push("This password is too common");

  const name = (username || "").trim().toLowerCase();
  const hasUsername = name.length >= 3 && password.toLowerCase().includes(name);
  if (hasUsername) feedback.push("Password must not contain your username");

  let strength;
  if (!longEnough || isCommon || hasUsername || score <= 3) strength = "weak";
  else if (score === RULES.length && password.length >= STRONG_LENGTH) strength = "strong";
  else strength = "medium";

  return { score, strength, feedback };
}

// Add one <li> to the checklist. SECURITY: textContent, never innerHTML.
function addChecklistItem(text, className) {
  const li = document.createElement("li");
  li.textContent = text;
  if (className) li.className = className;
  strengthFeedback.appendChild(li);
}

// The strength meter is a key with one tooth per rule, in the same order as the checklist.
// A tooth gets the class "cut" (CSS makes it grow) when ITS rule is met: metRules is a list like [false, true, ...]
function cutTeeth(metRules) {
  keyTeeth.forEach((tooth, index) => tooth.classList.toggle("cut", Boolean(metRules[index])));
}

// PART A: update the meter and the rule checklist
function updateMeter() {
  const password = passwordInput.value;
  strengthFeedback.replaceChildren();

  if (password === "") {            // nothing typed: reset the meter, show the rules as a to-do list
    cutTeeth([]);
    strengthMeter.className = "strength-meter";
    strengthText.textContent = "No password yet";
    RULES.forEach((rule) => addChecklistItem(rule.label));
    return;
  }

  const result = evaluatePassword(password, usernameInput.value);

  // An empty or too long password is not checked rule by rule, so the key gets no teeth
  const checkable = password.trim().length > 0 && password.length <= MAX_LENGTH;
  cutTeeth(checkable ? RULES.map((rule) => rule.test(password)) : []);
  strengthMeter.className = "strength-meter " + result.strength;
  strengthText.textContent =
    "Strength: " + result.strength.charAt(0).toUpperCase() + result.strength.slice(1);

  // Checklist: each rule is "met" or not. (A too-long or empty password is shown only as a problem.)
  if (checkable) {
    RULES.forEach((rule) => addChecklistItem(rule.label, rule.test(password) ? "met" : ""));
  }
  // Extra problems that are not one of the 5 rules (common password, contains username, too long ...)
  const ruleTips = RULES.map((rule) => rule.tip);
  result.feedback
    .filter((tip) => !ruleTips.includes(tip))
    .forEach((tip) => addChecklistItem(tip, "problem"));
}

passwordInput.addEventListener("input", updateMeter);
usernameInput.addEventListener("input", updateMeter); // the "contains username" rule depends on it

updateMeter(); // draw the empty checklist when the page opens

// Show / hide password (both fields)
showPasswordBox.addEventListener("change", () => {
  const type = showPasswordBox.checked ? "text" : "password";
  passwordInput.type = type;
  confirmInput.type = type;
});

// Mark a field as invalid (red border, see style.css)
function setInvalid(input, isInvalid) {
  input.classList.toggle("invalid", isInvalid);
}

// PART B: submit
signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();   // stop the page from reloading

  const username = usernameInput.value.trim();
  const password = passwordInput.value;       // not trimmed: spaces can be part of a password
  const confirm = confirmInput.value;

  [usernameInput, passwordInput, confirmInput].forEach((i) => setInvalid(i, false));

  // Checks in the browser (fast feedback; the backend checks everything again)
  if (!USERNAME_REGEX.test(username)) {
    setInvalid(usernameInput, true);
    return showMessage("Username must be 3 to 20 characters: letters, numbers and underscore only", "error");
  }
  if (password === "") {
    setInvalid(passwordInput, true);
    return showMessage("Please enter a password", "error");
  }
  if (evaluatePassword(password, username).strength === "weak") {
    setInvalid(passwordInput, true);
    return showMessage("Your password is too weak. Follow the tips under the meter.", "error");
  }
  if (password !== confirm) {
    setInvalid(confirmInput, true);
    return showMessage("Passwords do not match", "error");
  }

  submitBtn.disabled = true;      // avoid double clicks
  try {
    const response = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const data = await response.json();

    if (!response.ok) {
      // Show the server's reason, plus its tips if the password was weak
      const tips = Array.isArray(data.feedback) && data.feedback.length ? " " + data.feedback.join(". ") : "";
      if (response.status === 409) setInvalid(usernameInput, true);
      showMessage((data.error || "Signup failed") + tips, "error");
      submitBtn.disabled = false;
      return;
    }

    showMessage("Account created! Taking you to the login page...", "success");
    setTimeout(() => { window.location.href = "index.html"; }, 1500);
  } catch (err) {
    showMessage("Cannot reach the server. Please try again.", "error");
    submitBtn.disabled = false;
  }
});
