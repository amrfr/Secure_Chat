/*
 * chat.js
 * ------------------------------------------------------------
 * Connects the chat page to the REST API:
 *   GET  /api/messages  -> load the chat history (and check for new messages every few seconds)
 *   POST /api/messages  -> send a new message
 *   GET  /api/users     -> fill the users list in the sidebar
 *
 * The starter version (given) loaded the history and sent messages. Changes and additions
 * are listed in README.md: login check, logout, users list, auto-refresh,
 * grouped messages, date separators, character counter.
 *
 * SECURITY: every piece of user text is put on the page with textContent, never innerHTML.
 */

// ---------- who is logged in? ----------
// login.js saves the username in localStorage after a successful login.
// If nobody is logged in, go back to the login page and do NOT start the chat code.
// (replace() instead of href: the Back button does not bring the user back to this page.)
// This only improves the user experience. Real protection needs the server
// to check a session or token: Milestone 3.
const savedUser = localStorage.getItem("username");
if (savedUser) {
  startChat(savedUser);
} else {
  window.location.replace("index.html");
}

// Everything the chat page does lives inside this function, so it only runs for a logged in user.
function startChat(currentUser) {

  const MAX_MESSAGE_LENGTH = 500;   // same limit as the backend
  const REFRESH_MS = 5000;          // how often we ask the server for new messages

  const messagesBox = document.getElementById("messages");
  const messageForm = document.getElementById("message-form");
  const messageInput = document.getElementById("message-input");
  const sendBtn = document.getElementById("send-btn");
  const charCount = document.getElementById("char-count");
  const statusLabel = document.getElementById("status");
  const currentUserLabel = document.getElementById("current-user");
  const logoutBtn = document.getElementById("logout-btn");
  const userList = document.getElementById("user-list");
  const userCount = document.getElementById("user-count");

  currentUserLabel.textContent = currentUser;

  // ---------- small helpers ----------

  // Turn an ISO date string into a short time like "09:02"
  function formatTime(isoString) {
    return new Date(isoString).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  // "Today", "Yesterday" or a date, used for the separators between days
  function dayLabel(isoString) {
    const date = new Date(isoString);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
    return date.toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" });
  }

  function setStatus(text, isError) {
    statusLabel.textContent = text;
    statusLabel.classList.toggle("error", Boolean(isError));
  }

  // ---------- showing messages ----------

  const shownIds = new Set();   // ids already on the page (so a message is never shown twice)
  let lastDay = "";             // the day of the last message shown (to add a separator when it changes)
  let lastSender = "";          // who wrote the last message shown, and when: a message from the same
  let lastSentAt = 0;           // person within 5 minutes is grouped under the same name
  const GROUP_MINUTES = 5;

  // Build one message: time | name + text.
  // SECURITY: we use textContent, NOT innerHTML. If a user sends
  // "<img src=x onerror=alert(1)>", textContent shows it as plain text,
  // while innerHTML would RUN it (Cross-Site Scripting, XSS).
  function renderMessage(message) {
    if (shownIds.has(message.id)) return false;   // already shown
    shownIds.add(message.id);

    const empty = document.getElementById("empty-state");
    if (empty) empty.remove();

    // A "Today" / "Yesterday" line when the day changes
    const day = dayLabel(message.sent_at);
    const newDay = day !== lastDay;
    if (newDay) {
      const separator = document.createElement("div");
      separator.className = "day-separator";
      separator.textContent = day;
      messagesBox.appendChild(separator);
      lastDay = day;
    }

    const sentAt = new Date(message.sent_at).getTime();
    const continued = !newDay && message.sender === lastSender && sentAt - lastSentAt < GROUP_MINUTES * 60 * 1000;
    lastSender = message.sender;
    lastSentAt = sentAt;

    const row = document.createElement("div");
    row.className = "message";
    if (message.sender === currentUser) row.classList.add("mine");
    if (continued) row.classList.add("continued");     // same sender as above: the name is not repeated

    const time = document.createElement("time");
    time.className = "message-time";
    time.dateTime = message.sent_at;
    time.textContent = formatTime(message.sent_at);

    const body = document.createElement("div");
    body.className = "message-body";

    if (!continued) {
      const author = document.createElement("p");
      author.className = "message-author";
      author.textContent = message.sender;
      body.appendChild(author);
    }

    const text = document.createElement("p");
    text.className = "message-text";
    text.textContent = message.text;
    body.appendChild(text);

    row.append(time, body);
    messagesBox.appendChild(row);
    return true;
  }

  function scrollToBottom() {
    messagesBox.scrollTop = messagesBox.scrollHeight;
  }

  // Is the reader already at (or near) the bottom? If yes, new messages can scroll into view;
  // if they are reading old messages we do not pull them away.
  function isNearBottom() {
    return messagesBox.scrollHeight - messagesBox.scrollTop - messagesBox.clientHeight < 80;
  }

  function showEmptyState() {
    const empty = document.createElement("p");
    empty.id = "empty-state";
    empty.className = "empty-state";
    empty.textContent = "No messages yet. Write the first one below.";
    messagesBox.appendChild(empty);
  }

  // ---------- GET /api/messages ----------
  // Used for the first load AND for the automatic refresh. Only messages that are not
  // on the page yet are added.
  async function loadMessages(firstLoad) {
    try {
      const response = await fetch("/api/messages");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load messages");
      }

      const stickToBottom = firstLoad || isNearBottom();
      const added = data.messages.filter(renderMessage).length;

      if (data.count === 0 && firstLoad) showEmptyState();
      if (stickToBottom && added > 0) scrollToBottom();

      setStatus(data.count === 1 ? "1 message" : data.count + " messages");
    } catch (err) {
      setStatus("Can't reach the server. Trying again in a few seconds.", true);
    }
  }

  // ---------- POST /api/messages ----------
  async function sendMessage(text) {
    const response = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sender: currentUser, text })
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Could not send message");
    }
    return data.message;
  }

  messageForm.addEventListener("submit", async (event) => {
    event.preventDefault(); // stop the page from reloading

    const text = messageInput.value.trim();
    if (text === "") return;

    sendBtn.disabled = true;      // avoid sending the same message twice with a double click
    try {
      const saved = await sendMessage(text);
      renderMessage(saved);
      scrollToBottom();
      messageInput.value = "";
      updateCounter();
      setStatus("Sent");
    } catch (err) {
      setStatus("Error: " + err.message, true);
    } finally {
      sendBtn.disabled = false;
      messageInput.focus();
    }
  });

  // Character counter under the message box: turns red near the limit
  function updateCounter() {
    const length = messageInput.value.length;
    charCount.textContent = length + "/" + MAX_MESSAGE_LENGTH;
    charCount.classList.toggle("warn", length >= MAX_MESSAGE_LENGTH - 50);
  }
  messageInput.addEventListener("input", updateCounter);

  // ---------- Logout ----------
  // Forget the saved username and go back to the login page.
  logoutBtn.addEventListener("click", () => {
    localStorage.removeItem("username");
    window.location.href = "index.html";
  });

  // ---------- GET /api/users ----------
  // Fills the sidebar list. SECURITY: textContent, never innerHTML.
  async function loadUsers() {
    try {
      const response = await fetch("/api/users");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not load users");
      }

      userList.replaceChildren();
      userCount.textContent = data.count;
      data.users.forEach((user) => {
        const item = document.createElement("li");
        item.className = "user-item";
        if (user.username === currentUser) item.classList.add("me");

        const name = document.createElement("span");
        name.className = "user-name";
        name.textContent = user.username;

        const role = document.createElement("span");
        role.className = "user-role role-" + user.role;
        role.textContent = user.role;

        item.append(name, role);
        userList.appendChild(item);
      });
    } catch (err) {
      const item = document.createElement("li");
      item.className = "user-item";
      item.textContent = "Could not load users";
      userList.replaceChildren(item);
    }
  }

  // ---------- start ----------
  // Stage 2 uses plain HTTP requests (no sockets), so to see messages from OTHER users
  // the page simply asks the server again every few seconds ("polling").
  // It pauses while the browser tab is hidden, and refreshes at once when you come back.
  loadMessages(true);
  loadUsers();

  setInterval(() => {
    if (document.hidden) return;
    loadMessages(false);
    loadUsers();           // new sign-ups appear in the list too
  }, REFRESH_MS);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) loadMessages(false);
  });

}
