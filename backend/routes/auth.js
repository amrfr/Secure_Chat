/*
 * routes/auth.js
 * ------------------------------------------------------------
 * Signup, login and backend password strength validation.
 *
 *   POST /api/auth/password-strength  body: { password, username? }
 *   POST /api/auth/signup             body: { username, password }
 *   POST /api/auth/login              body: { username, password }
 *
 * Same pattern as routes/messages.js:
 *   1) read values from req.body
 *   2) validate them (type, empty, length, format)
 *   3) do the work
 *   4) answer with res.status(<code>).json({ ... })
 *
 * PASSWORD STORAGE
 *   Passwords are NEVER stored as plain text. We store a salted hash made with
 *   scrypt, which is built into Node.js (module "crypto"), so no extra package
 *   is needed. In Milestone 3 this Map is replaced by the password_hash column
 *   of the users table in PostgreSQL (the same idea as bcrypt in the lab).
 */

const crypto = require("crypto");
const express = require("express");
const router = express.Router();

const { users } = require("../data/dummyData");
const { checkPasswordStrength } = require("../utils/passwordStrength");

// ---------- settings ----------
const USERNAME_REGEX = /^[A-Za-z0-9_]{3,20}$/; // letters, numbers, underscore; 3 to 20 characters
const MAX_PASSWORD_LENGTH = 64;                // same limit as the strength checker

// ---------- password hashing (scrypt) ----------
// salt = random value, so two users with the same password get different hashes.
function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(salt.toString("hex") + ":" + derivedKey.toString("hex"));
    });
  });
}

function verifyPassword(password, stored) {
  return new Promise((resolve, reject) => {
    const [saltHex, hashHex] = stored.split(":");
    crypto.scrypt(password, Buffer.from(saltHex, "hex"), 64, (err, derivedKey) => {
      if (err) return reject(err);
      // timingSafeEqual compares in constant time (does not leak where the first difference is)
      resolve(crypto.timingSafeEqual(derivedKey, Buffer.from(hashHex, "hex")));
    });
  });
}

// ---------- credentials store (Stage 2: in memory) ----------
// username (lower case) -> "salt:hash".  The three dummy users get demo
// passwords so you can log in during Stage 2 (a dummy password is allowed).
//   admin  / Admin@Secure2026      mariam / Mariam@Secure2026      omar / Omar@Secure2026
const credentials = new Map();

const ready = Promise.all([
  ["admin", "Admin@Secure2026"],
  ["mariam", "Mariam@Secure2026"],
  ["omar", "Omar@Secure2026"]
].map(async ([name, pass]) => {
  credentials.set(name, await hashPassword(pass));
}));

// A fake hash used when the username does not exist. We still run the (slow)
// verify step, so a login for an unknown user takes the same time as a wrong
// password. Otherwise the response time would reveal which usernames exist.
const dummyHashPromise = hashPassword("not-a-real-password");

// ---------- brute-force protection (login attempts) ----------
// After MAX_FAILED_LOGINS wrong attempts, that (IP + username) is blocked for LOCK_MINUTES.
// Unknown usernames are counted too, so the lock never reveals which usernames exist.
// The key includes the IP so a stranger cannot lock YOUR account from another computer.
// Stage 2 keeps this in memory (it resets on restart); Milestone 3 can use the database.
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const failedLogins = new Map(); // key -> { count, firstAt }

function loginKey(req, username) {
  return req.ip + "|" + username.trim().toLowerCase();
}
function lockSecondsLeft(key) {
  const entry = failedLogins.get(key);
  if (!entry) return 0;
  const left = entry.firstAt + LOCK_MINUTES * 60 * 1000 - Date.now();
  if (left <= 0) { failedLogins.delete(key); return 0; }   // lock expired
  return entry.count >= MAX_FAILED_LOGINS ? Math.ceil(left / 1000) : 0;
}
function recordFailedLogin(key) {
  const entry = failedLogins.get(key);
  if (entry && entry.firstAt + LOCK_MINUTES * 60 * 1000 > Date.now()) entry.count++;
  else failedLogins.set(key, { count: 1, firstAt: Date.now() });
}

function findUser(username) {
  const wanted = username.toLowerCase();
  return users.find((u) => u.username.toLowerCase() === wanted);
}

/* ------------------------------------------------------------------
 * POST /api/auth/password-strength
 * Body: { "password": "...", "username": "..." (optional) }
 * 200 -> { score, strength, feedback }      400 -> { error }
 * ------------------------------------------------------------------ */
router.post("/password-strength", (req, res) => {
  const { password, username } = req.body || {};

  if (typeof password !== "string") {
    return res.status(400).json({ error: "password is required" });
  }
  if (username !== undefined && typeof username !== "string") {
    return res.status(400).json({ error: "username must be text" });
  }

  res.status(200).json(checkPasswordStrength(password, username));
});

/* ------------------------------------------------------------------
 * POST /api/auth/signup
 * Body: { "username": "...", "password": "..." }
 * 201 -> { user: { id, username, role } }   (never the password)
 * 400 -> invalid username, or weak password (with feedback)
 * 409 -> username already taken
 * ------------------------------------------------------------------ */
router.post("/signup", async (req, res, next) => {
  try {
    const { username, password } = req.body || {};

    // 1) Validate the username
    if (typeof username !== "string" || username.trim() === "") {
      return res.status(400).json({ error: "username is required" });
    }
    const name = username.trim();
    if (!USERNAME_REGEX.test(name)) {
      return res.status(400).json({
        error: "username must be 3 to 20 characters: letters, numbers and underscore only"
      });
    }

    // 2) Validate the password (type first, then strength)
    if (typeof password !== "string" || password === "") {
      return res.status(400).json({ error: "password is required" });
    }
    if (password.length > MAX_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `password must be at most ${MAX_PASSWORD_LENGTH} characters` });
    }
    const result = checkPasswordStrength(password, name);
    if (result.strength === "weak") {
      return res.status(400).json({
        error: "password is too weak",
        strength: result.strength,
        feedback: result.feedback
      });
    }

    // 3) The username must not be taken (compare ignoring upper/lower case)
    if (findUser(name)) {
      return res.status(409).json({ error: "username is already taken" });
    }

    // 4) Create the user. Role is always "user": the client can NOT choose it.
    const hash = await hashPassword(password);
    // check again after the await: another signup could have used the name meanwhile
    if (findUser(name)) {
      return res.status(409).json({ error: "username is already taken" });
    }
    const newUser = {
      id: users.length ? Math.max(...users.map((u) => u.id)) + 1 : 1,
      username: name,
      role: "user"
    };
    users.push(newUser);
    credentials.set(name.toLowerCase(), hash);

    res.status(201).json({ user: newUser });
  } catch (err) {
    next(err); // Express 4 does not catch errors in async functions by itself
  }
});

/* ------------------------------------------------------------------
 * POST /api/auth/login
 * Body: { "username": "...", "password": "..." }
 * 200 -> { username, role }
 * 400 -> missing or wrong type of input
 * 401 -> GENERIC message: we never say if the username or the password was wrong
 * 429 -> too many failed attempts (5 in 15 minutes): temporarily blocked
 * ------------------------------------------------------------------ */
router.post("/login", async (req, res, next) => {
  try {
    await ready; // make sure the demo passwords are hashed (only matters just after start-up)

    const { username, password } = req.body || {};

    if (typeof username !== "string" || username.trim() === "" ||
        typeof password !== "string" || password === "") {
      return res.status(400).json({ error: "username and password are required" });
    }
    if (username.length > 50 || password.length > MAX_PASSWORD_LENGTH) {
      // too long to be real: same generic answer
      return res.status(401).json({ error: "invalid username or password" });
    }

    // Too many wrong attempts? Refuse BEFORE doing any password work.
    const key = loginKey(req, username);
    const wait = lockSecondsLeft(key);
    if (wait > 0) {
      res.set("Retry-After", String(wait));
      return res.status(429).json({ error: "too many failed attempts, try again later" });
    }

    const user = findUser(username.trim());
    const stored = user ? credentials.get(user.username.toLowerCase()) : undefined;

    // Always run one verify step (real hash, or the fake one) so timing is the same.
    const passwordOk = await verifyPassword(password, stored || (await dummyHashPromise));

    if (!user || !stored || !passwordOk) {
      recordFailedLogin(key);
      return res.status(401).json({ error: "invalid username or password" });
    }

    failedLogins.delete(key); // success: forget earlier mistakes
    res.status(200).json({ username: user.username, role: user.role });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
