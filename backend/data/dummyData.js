/*
 * dummyData.js
 * ------------------------------------------------------------
 * Fake data that the backend uses while there is NO real database yet.
 * Stage 2 allows the backend to "retrieve dummy data".
 *
 * Later (Milestone 3) you will delete this file and read/write the same
 * information from PostgreSQL instead (see backend/db/db.js).
 *
 * Notice the shape of each object: it is a hint for your database tables.
 *   users    -> id, username, role
 *   messages -> id, sender, text, sent_at
 */

const users = [
  { id: 1, username: "admin",  role: "admin" },
  { id: 2, username: "mariam", role: "moderator" },
  { id: 3, username: "omar",   role: "user" }
];

const messages = [
  { id: 1, sender: "admin",  text: "Welcome to Secure Chat!",            sent_at: "2026-11-10T09:00:00.000Z" },
  { id: 2, sender: "mariam", text: "Hi everyone, is the server running?", sent_at: "2026-11-10T09:01:30.000Z" },
  { id: 3, sender: "omar",   text: "Yes, it works on my machine :)",      sent_at: "2026-11-10T09:02:10.000Z" }
];

module.exports = { users, messages };
