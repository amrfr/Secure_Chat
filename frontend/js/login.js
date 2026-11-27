/*
 * login.js
 * ------------------------------------------------------------
 * Sends the login form to POST /api/auth/login.
 *
 * Steps:
 *   1. "submit" event + event.preventDefault(): the page does not reload.
 *   2. Read the values (the username is trimmed; the password is NOT,
 *      because spaces can be part of a password).
 *   3. Basic checks for empty fields.
 *   4. Send the data with fetch().
 *   5. Success: save the username in localStorage and open chat.html.
 *      Failure: show the server's message.
 *
 * SECURITY NOTE: localStorage only remembers WHO is logged in so the chat page
 * can show the name. It is not real protection: in Milestone 3 the server
 * must verify a session or token on every request.
 */

const loginForm = document.getElementById("login-form");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const showPasswordBox = document.getElementById("show-password");
const formMessage = document.getElementById("form-message");
const submitBtn = loginForm.querySelector("button[type='submit']");

// Helper: show a message under the form. type is "error" or "success".
// The key on the page (see index.html). A wrong password shakes it, a correct one slides it into the lock.
const keyImage = document.getElementById("key");

function playKey(animationClass) {
  if (!keyImage) return;
  keyImage.classList.remove("shake", "insert");
  void keyImage.getBoundingClientRect();        // lets the browser restart the animation if it is played twice
  keyImage.classList.add(animationClass);
}

function showMessage(text, type) {
  formMessage.textContent = text;
  formMessage.className = "form-message " + type;
}

function setInvalid(input, isInvalid) {
  input.classList.toggle("invalid", isInvalid);
}

// Show / hide password
showPasswordBox.addEventListener("change", () => {
  passwordInput.type = showPasswordBox.checked ? "text" : "password";
});

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const username = usernameInput.value.trim();
  const password = passwordInput.value;

  setInvalid(usernameInput, false);
  setInvalid(passwordInput, false);

  if (username === "") {
    setInvalid(usernameInput, true);
    return showMessage("Please enter your username", "error");
  }
  if (password === "") {
    setInvalid(passwordInput, true);
    return showMessage("Please enter your password", "error");
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "Logging in...";
  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const data = await response.json();

    if (!response.ok) {
      showMessage(data.error || "Login failed", "error");
      playKey("shake");
      submitBtn.disabled = false;
      submitBtn.textContent = "Log in";
      return;
    }

    localStorage.setItem("username", data.username);
    playKey("insert");
    // Wait for the key animation, unless the person asked their system for less motion
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => { window.location.href = "chat.html"; }, reduceMotion ? 0 : 450);
  } catch (err) {
    showMessage("Cannot reach the server. Please try again.", "error");
    submitBtn.disabled = false;
    submitBtn.textContent = "Log in";
  }
});
