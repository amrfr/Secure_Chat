# Secure Chat: Milestone 2, Stage 2 (Web Component)

KH4021SCN Introduction to Programming. A small chat web app with signup, login, a live password
strength meter and a chat page. Plain HTML/CSS/JavaScript frontend and an Express backend.
There is **no database in Stage 2**: users and messages are kept in memory (`backend/data/dummyData.js`),
so everything created while the server runs is lost when it restarts.

## Run it

Requires Node.js 18 or newer.

```bash
npm install
npm start          # http://localhost:3000
npm test           # runs all automated tests
```

If you see `Port 3000 is already in use`, another copy of the server is still running: close it, or use another port
(`set PORT=3001 && npm start` on Windows Command Prompt).

Demo accounts (so you can log in straight away):

| Username | Password | Role |
|---|---|---|
| admin | `Admin@Secure2026` | admin |
| mariam | `Mariam@Secure2026` | moderator |
| omar | `Omar@Secure2026` | user |

Or click **Sign up** and create your own account (role is always `user`).

## Features

- **The key:** the signup strength meter is a brass key with one tooth per password rule. A tooth grows when its rule is met, and the key turns red, amber or green with the strength. On the login page the key cuts its teeth once when the page opens, shakes after a wrong password and slides into the lock after a correct one.
- Rule checklist that ticks as you type (same order as the teeth)
- Login with generic errors and a brute-force lock
- Chat as a typographic log: grouped messages, a brass rule marks your own, day separators, a character counter, and **auto-refresh every 5 seconds** so other users' messages appear without reloading
- Member list with roles; **light and dark theme** (remembered, follows your computer's setting the first time)
- Responsive: on phones the key becomes a banner and the sidebar a top bar (Log out stays reachable)
- Accessible: labels, `aria` hints, visible keyboard focus, reduced-motion support, WCAG AA contrast (tested)

## Pages

| URL | What it is |
|---|---|
| `/` (index.html) | Login |
| `/signup.html` | Signup with live password strength meter |
| `/chat.html` | Chat: message history, send box, users list with roles, Log out |

## Folder structure

```
backend/
  server.js                 Express app: JSON parsing (10kb limit), serves frontend, routes, error handler
  routes/messages.js        GIVEN: GET/POST /api/messages (not modified)
  routes/auth.js            password-strength, signup, login
  routes/users.js           GET /api/users (sidebar list)
  utils/passwordStrength.js checkPasswordStrength(): the backend rules
  data/dummyData.js         dummy users and messages
  db/db.js                  GIVEN: PostgreSQL guide for Stage 3 (unused)
frontend/
  index.html, signup.html, chat.html, css/style.css
  fonts/                    Young Serif + Hanken Grotesk (self-hosted, SIL Open Font License, licence files included)
  js/theme.js (light/dark), js/login.js, js/signup.js (strength meter + signup), js/chat.js (chat, refresh, logout)
tests/                      automated tests (see below)
docs/screenshots/           screenshots of every page (light, dark, phone) for your report
REPORT_NOTES.md             requirement checklist, security table, unit test table for your report
```

## API documentation

All bodies are JSON. Errors always look like `{ "error": "message" }`.

| Method | URL | Body | Success | Errors |
|---|---|---|---|---|
| GET | `/api/messages` | optional `?limit=N` | 200 `{ count, messages }` | 400 bad limit |
| POST | `/api/messages` | `{ sender, text }` | 201 `{ message }` | 400 invalid input, 404 unknown sender |
| GET | `/api/users` | none | 200 `{ count, users: [{ id, username, role }] }` | none |
| POST | `/api/auth/password-strength` | `{ password, username? }` | 200 `{ score, strength, feedback }` | 400 |
| POST | `/api/auth/signup` | `{ username, password }` | 201 `{ user: { id, username, role } }` | 400 invalid username / weak password (with `feedback`), 409 username taken |
| POST | `/api/auth/login` | `{ username, password }` | 200 `{ username, role }` | 400 missing fields, 401 `"invalid username or password"`, 429 too many failed attempts |
| any | unknown `/api/...` | | | 404 `endpoint not found` |
| any | body over 10kb | | | 413 `request body too large` |

```bash
curl -X POST localhost:3000/api/auth/password-strength -H "Content-Type: application/json" -d '{"password":"Tr0ub4dor&3x!"}'
curl -X POST localhost:3000/api/auth/login -H "Content-Type: application/json" -d '{"username":"omar","password":"Omar@Secure2026"}'
```

## Password rules

Each rule passed gives 1 point (score 0 to 5). The rules are a data table (`RULES`) in both `passwordStrength.js` and `signup.js`:

1. at least 8 characters
2. a lowercase letter
3. an uppercase letter
4. a digit
5. a special character (anything that is not a letter, digit or space)

**Weak** if any of these is true: fewer than 8 characters, score 3 or less, the password is on a short list of very
common passwords, or it contains the username (3+ letters, any letter case). Empty/spaces-only and
more than 64 characters are also weak (hard limits).
**Strong**: all 5 rules and 12 or more characters. **Medium**: everything else.
Signup rejects **weak** passwords. The frontend (`signup.js`) and backend (`passwordStrength.js`) use the same rules,
and `tests/parity.test.js` proves they give identical answers.

Why: length and character variety make brute-force guessing much slower; the common-password and username checks
stop the guesses an attacker tries first; the 64-character cap stops huge inputs.

## Security measures

- **Backend validation** of every input (type, empty, length, format), even though the frontend also checks.
- **Passwords are hashed** with salted `scrypt` (built into Node, no extra package); never stored or returned in plain text.
  Comparison uses `timingSafeEqual`.
- **Generic login error**: wrong password and unknown user return the identical 401, and both run a hash check so response time does not reveal which usernames exist.
- **Role cannot be chosen by the client**: signup always creates role `user`.
- **Security headers** on every response: Content-Security-Policy (only our own scripts/styles/images), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, API answers `no-store`, and no `X-Powered-By`. Written by hand in `server.js` (no `helmet` package) so it can be explained.
- **XSS**: user content is displayed with `textContent`, never `innerHTML`.
- **Request size limit** (10kb) and a generic 500 error (details only in the server log).
- **Brute-force protection**: 5 wrong logins for the same IP + username block it for 15 minutes (429 + `Retry-After`). Unknown usernames are counted too, so the lock does not reveal which names exist.
- Passwords are never put in `localStorage`; only the username is.

## Tests and actual results

Run `npm test` (Node's built-in test runner, no extra packages). Last run on Node v22: **148 tests, 148 passed, 0 failed** (line coverage of the whole project 98.7%).

| File | Tests | Passed | What it covers |
|---|---|---|---|
| `tests/passwordStrength.test.js` | 22 | 22 | weak / medium / strong, score, feedback, empty, only spaces, 64 vs 65 chars, 10 000 chars, non-text input, unicode |
| `tests/api.test.js` | 35 | 35 | password-strength, signup (valid, duplicate, case, weak, wrong types, SQL/HTML in username, role injection), login (right/wrong password, unknown user, same 401, injection, long input), brute-force lockout (429), users list has no passwords |
| `tests/messages.test.js` | 15 | 15 | the given GET/POST endpoints: ordering, `limit`, trimming, server-set id/time, 500/501 chars, unknown sender, wrong types, bad JSON, HTML stored as text |
| `tests/parity.test.js` | 20 | 20 | frontend `evaluatePassword()` equals backend `checkPasswordStrength()` for 20 passwords |
| `tests/server.test.js` | 12 | 12 | pages are served, API 404, 413 for oversized body, bad JSON, no hash/password in responses, security headers, no inline scripts/styles (CSP-safe), friendly message when the port is already in use |
| `tests/contrast.test.js` | 44 | 44 | WCAG AA colour contrast in the light AND dark theme: 4.5:1 for text, 3:1 for input borders, focus rings and the key |

**Frontend check (optional, manual):** `tests/manual/ui-check.js` runs the real frontend scripts in jsdom against the running
server (38 checks, all passed): strength key and rule checklist, mismatch and duplicate errors, generic login error,
localStorage content, member list, message grouping, character counter, auto-refresh from another user (no duplicates),
theme toggle, XSS payload shown as plain text, logout, and **no JavaScript errors on any page**.
Run: `npm start`, then `npm install --no-save jsdom`, then `node tests/manual/ui-check.js`.

**Real browser check:** all pages were also opened in headless Chromium (desktop light, desktop dark, phone size) with the
Content-Security-Policy enforced: 0 console errors, 0 CSP violations. Screenshots (10, light, dark, phone) are in `docs/screenshots/`.
The self-hosted fonts were confirmed to load under the CSP.
I have not tested on a physical phone or in Safari/Firefox.

## Changes to the given code (explained for the report)

- `routes/messages.js` is **not modified**.
- `server.js`: added a 413 response for oversized bodies (previously a 500) and `module.exports = app` with
  `if (require.main === module)` around `listen`, so tests can start the real app.
- `chat.js`: the starter fell back to user `omar`; it now redirects to the login page when nobody is logged in (and does not run the chat code), and adds logout, users list, auto-refresh, grouped messages, date separators and the character counter. It still uses only `GET/POST /api/messages` and `GET /api/users`.
- `server.js` also gained the security headers (see above) and a short help message when port 3000 is already in use.

## Known limitations (Stage 2)

- Data is in memory only; restart = new accounts and messages are lost (Stage 3 adds PostgreSQL).
- `localStorage` only remembers the username for display. It is **not** real authentication: the server does not check a
  session/token, and the given `POST /api/messages` trusts the `sender` field. Real sessions/tokens belong in Milestone 3.
- The login lock is in memory (resets on restart, keyed by IP). Production would store it in the database and add CAPTCHA/MFA.
- The common-password list has 40 entries; a real system would use a list of thousands.
