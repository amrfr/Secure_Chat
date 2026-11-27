/*
 * routes/messages.js
 * ------------------------------------------------------------
 * The TWO REST API endpoints for the chat. These are FULLY IMPLEMENTED for you.
 * Read them carefully: use them as a model for the endpoints you write yourself.
 *
 *   GET  /api/messages   -> return the chat history (dummy data)
 *   POST /api/messages   -> add a new message to the chat history
 *
 * REST reminder:
 *   - The URL names the RESOURCE (messages).
 *   - The HTTP METHOD says what to do with it (GET = read, POST = create).
 *   - The server answers with JSON and a meaningful STATUS CODE
 *     (200 OK, 201 Created, 400 Bad Request, 404 Not Found, 500 Server Error).
 */

const express = require("express");
const router = express.Router();

// Dummy data for now. In Milestone 3 this is replaced by database queries.
const { users, messages } = require("../data/dummyData");

const MAX_MESSAGE_LENGTH = 500;

/* ------------------------------------------------------------------
 * Endpoint 1: GET /api/messages
 * Returns all messages, oldest first.
 * Optional query string: /api/messages?limit=20  (returns the last 20)
 *
 * Example response (200):
 *   { "count": 3, "messages": [ { "id": 1, "sender": "admin", ... } ] }
 * ------------------------------------------------------------------ */
router.get("/", (req, res) => {
  let result = [...messages].sort(
    (a, b) => new Date(a.sent_at) - new Date(b.sent_at)
  );

  // Validate the optional "limit" query parameter (never trust user input).
  if (req.query.limit !== undefined) {
    const limit = Number(req.query.limit);
    if (!Number.isInteger(limit) || limit <= 0) {
      return res.status(400).json({ error: "limit must be a positive whole number" });
    }
    result = result.slice(-limit);
  }

  res.status(200).json({ count: result.length, messages: result });
});

/* ------------------------------------------------------------------
 * Endpoint 2: POST /api/messages
 * Body (JSON):  { "sender": "omar", "text": "Hello!" }
 *
 * Responses:
 *   201 Created     -> { "message": { id, sender, text, sent_at } }
 *   400 Bad Request -> { "error": "..." }   (invalid input)
 *   404 Not Found   -> { "error": "..." }   (sender is not a known user)
 * ------------------------------------------------------------------ */
router.post("/", (req, res) => {
  const { sender, text } = req.body || {};

  // 1) Input validation: check type, emptiness and length on the SERVER.
  //    Frontend checks can be bypassed (e.g. with Postman or curl), so the
  //    backend must always validate again.
  if (typeof sender !== "string" || sender.trim() === "") {
    return res.status(400).json({ error: "sender is required" });
  }
  if (typeof text !== "string" || text.trim() === "") {
    return res.status(400).json({ error: "text is required" });
  }
  if (text.length > MAX_MESSAGE_LENGTH) {
    return res
      .status(400)
      .json({ error: `text must be at most ${MAX_MESSAGE_LENGTH} characters` });
  }

  // 2) Make sure the sender is a real user.
  const user = users.find((u) => u.username === sender.trim());
  if (!user) {
    return res.status(404).json({ error: "unknown sender" });
  }

  // 3) Create the new message. The SERVER sets id and time, not the client,
  //    so a user cannot fake when a message was sent.
  const newMessage = {
    id: messages.length ? Math.max(...messages.map((m) => m.id)) + 1 : 1,
    sender: user.username,
    text: text.trim(),
    sent_at: new Date().toISOString()
  };

  messages.push(newMessage); // stored in memory only, lost on server restart

  res.status(201).json({ message: newMessage });
});

module.exports = router;
