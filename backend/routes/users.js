/*
 * routes/users.js
 * ------------------------------------------------------------
 * GET /api/users -> list of users for the chat sidebar.
 * Returns only id, username and role. Never passwords or hashes.
 *
 *   200 -> { count, users: [ { id, username, role } ] }
 */

const express = require("express");
const router = express.Router();

const { users } = require("../data/dummyData");

router.get("/", (req, res) => {
  const list = users.map(({ id, username, role }) => ({ id, username, role }));
  res.status(200).json({ count: list.length, users: list });
});

module.exports = router;
