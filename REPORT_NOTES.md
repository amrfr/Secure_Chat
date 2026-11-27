# Report notes (Milestone 2, Stage 2): ready to adapt into your report

Write these in your own words. You will be asked about all of it in the discussion.

## 1. Requirement checklist

| Stage 2 requirement | Where | Status |
|---|---|---|
| At least two REST API endpoints | `routes/messages.js` (given), plus `auth.js`, `users.js` | Done, tested |
| Backend retrieves dummy data | `data/dummyData.js` via messages and users routes | Done |
| Signup / Login page | `index.html`, `signup.html`, `login.js`, `signup.js` | Done, tested |
| Chat user interface | `chat.html`, `style.css`, `chat.js` (history, send, users list with roles, logout) | Done |
| Frontend password strength checker | `signup.js` (live meter) | Done, tested |
| Backend password strength validation | `passwordStrength.js`, `POST /api/auth/password-strength`, signup rejects weak | Done, tested |
| Logout | `chat.js` clears the saved username | Done, tested |
| Unit tests | `tests/` (148 automated tests) | Done |
| Security rules (validation, XSS, generic errors, secrets) | see section 3 | Done |
| No database in Stage 2 | dummy data only | Done |

## 2. Password rules and why (for "Explain your rules")

| Rule | Why |
|---|---|
| At least 8 characters | Length is the biggest factor against brute force |
| Lowercase, uppercase, digit, special character | A bigger set of possible characters means more guesses for an attacker |
| 12+ characters and all 5 rules = strong | Rewards length, which matters most |
| Not on the common-password list | Attackers try common passwords first, even ones that pass the character rules (for example `Welcome1`) |
| Must not contain the username | Another first guess for an attacker |
| Maximum 64 characters | Stops huge inputs slowing the server |
| Empty or only spaces is weak | Spaces alone are not a password |

## 3. Security measures and where to find them

| Threat | Defence | File |
|---|---|---|
| Bypassing the browser | Every input re-validated on the server | `routes/auth.js`, `messages.js` |
| Stolen data | Passwords hashed with salted scrypt, never returned | `routes/auth.js` |
| Username guessing | Same generic 401 and same timing for wrong password / unknown user | `routes/auth.js` |
| Password guessing | 5 failed attempts lock IP + username for 15 minutes (429) | `routes/auth.js` |
| Privilege escalation | Role always `user` on signup, client value ignored | `routes/auth.js` |
| XSS | `textContent` only, never `innerHTML` | `chat.js`, `signup.js` |
| SQL injection | No SQL yet; parameterized queries planned for Stage 3 | `db/db.js` guide |
| Oversized requests | 10kb limit, 413 answer | `server.js` |
| Injected script / clickjacking / MIME sniffing | Content-Security-Policy, X-Frame-Options, nosniff, Referrer-Policy (hand-written headers) | `server.js` |
| Information leaks | Generic 500, details only in server log | `server.js` |

## 4. Unit test table (paste into your report)

Run on Node v22 with `npm test`. Result: 148 passed, 0 failed. Project line coverage 98.7%.

| ID | Component | Input | Expected | Actual | Result |
|---|---|---|---|---|---|
| T1 | checkPasswordStrength | `abc` | weak | weak | Pass |
| T2 | checkPasswordStrength | `Abcd123!` | medium | medium | Pass |
| T3 | checkPasswordStrength | `Tr0ub4dor&3x!` | strong | strong | Pass |
| T4 | checkPasswordStrength | empty text | weak, score 0 | weak, score 0 | Pass |
| T5 | checkPasswordStrength | only spaces | weak | weak | Pass |
| T6 | checkPasswordStrength | 64 chars / 65 chars | allowed / weak "at most" | as expected | Pass |
| T7 | checkPasswordStrength | 10 000 characters | weak, no crash | weak | Pass |
| T8 | checkPasswordStrength | number, null, object | weak, no crash | weak | Pass |
| T9 | checkPasswordStrength | `Welcome1`, `P@ssw0rd` | weak (common) | weak | Pass |
| T10 | checkPasswordStrength | password containing username | weak | weak | Pass |
| T11 | POST /api/auth/password-strength | missing / numeric password | 400 | 400 | Pass |
| T12 | POST /api/auth/signup | valid input | 201, role user, no password in answer | as expected | Pass |
| T13 | POST /api/auth/signup | `role: "admin"` in body | role stays user | user | Pass |
| T14 | POST /api/auth/signup | existing name (also other letter case) | 409 | 409 | Pass |
| T15 | POST /api/auth/signup | weak password | 400 + feedback | as expected | Pass |
| T16 | POST /api/auth/signup | `x'; DROP TABLE users; --`, `<script>` as username | 400 | 400 | Pass |
| T17 | POST /api/auth/login | correct credentials | 200 `{username, role}` | as expected | Pass |
| T18 | POST /api/auth/login | wrong password vs unknown user | identical 401 | identical | Pass |
| T19 | POST /api/auth/login | missing fields / wrong types | 400 | 400 | Pass |
| T20 | POST /api/auth/login | 5 wrong passwords, then correct one | 429 | 429 | Pass |
| T21 | GET /api/messages | none / `?limit=2` / `?limit=0` | 200 / last 2 / 400 | as expected | Pass |
| T22 | POST /api/messages | valid message | 201, server sets id and time | as expected | Pass |
| T23 | POST /api/messages | empty, spaces, 501 chars, wrong types | 400 | 400 | Pass |
| T24 | POST /api/messages | unknown sender | 404 | 404 | Pass |
| T25 | Frontend vs backend rules | 20 passwords | identical results | identical | Pass |
| T26 | Server | body over 10kb | 413 | 413 | Pass |
| T27 | Server | responses of users/messages/signup | no hash, salt or password | none found | Pass |
| T28 | Server | any page or API answer | CSP, nosniff, X-Frame-Options, Referrer-Policy; no X-Powered-By | present | Pass |
| T29 | HTML pages | scan for inline script, `style=`, `onclick=` | none (so the CSP never blocks the app) | none | Pass |
| T30 | CSS colours | 22 colour pairs in the light and the dark theme | text 4.5:1, input borders / focus rings / key 3:1 (WCAG AA) | all above the minimum | Pass |
| T31 | Server start-up | second copy on a port that is in use | short help message, exit code 1, no stack trace | as expected | Pass |

Frontend behaviour was checked with `tests/manual/ui-check.js`: 38 of 38 checks passed (strength key, checklist, errors, XSS, message grouping, auto-refresh, theme, logout, no JavaScript errors). All pages were also loaded in headless Chromium with the CSP enforced: 0 console errors. Screenshots: `docs/screenshots/` (use them in the report).

Bugs found by testing and fixed (good material for "testing and evaluation"): oversized body returned 500 instead of 413; Log out unreachable on phones; chat script kept running after redirecting a logged-out visitor; input borders (1.77:1) were below the 3:1 minimum for form controls; the key stayed grey instead of changing colour (a CSS variable set on the wrong element); each key tooth did not match its own rule.

## 5. Likely discussion questions

1. Why validate on the backend if the frontend already checks? Requests can skip the browser (curl, Postman).
2. Why hash, and why a salt? A leaked database should not reveal passwords; the salt gives equal passwords different hashes.
3. Why the same error for wrong user and wrong password? To stop attackers finding valid usernames.
4. Why `textContent` and not `innerHTML`? `innerHTML` would run injected HTML/script (XSS).
5. Why is localStorage not real login security? Anyone can edit it; the server must check a session or token (Milestone 3).
6. What would you change for Stage 3? PostgreSQL with parameterized queries, a `password_hash` column, sessions/JWT, role checks.
7. What is the weakness of the in-memory lock? It resets on restart and is per IP.
8. Why a Content-Security-Policy? If an attacker ever got HTML into a page, the browser would still refuse to run scripts that are not from our server.
9. Why does the chat poll every 5 seconds? Stage 2 uses plain HTTP; WebSockets/Socket.IO would push messages instantly and are the better design later.
10. Why are the rules a data table? One row per rule means score and feedback come from one loop; adding a rule is one line, and the frontend and backend tables stay easy to compare (a test proves they agree).

## 6. Design rationale (for the "UI design" part of the report)

**Concept.** Secure Chat is about locks, so the one memorable element is a key. On the signup page the key *is* the password strength meter: it has five teeth, one per rule, in the same order as the checklist. A tooth grows when its rule is met and the key changes colour with the strength. Everything else is deliberately quiet.

| Choice | Decision | Why |
|---|---|---|
| Palette | steel paper `#e9edf0`, ink `#14202b`, brass `#946a10` (light) / `#e3a63a` (dark), oxide red, patina green | Locksmith materials. Brass is used only for the key, focus rings and your own messages, so it keeps its meaning. |
| Type | Young Serif for headings, Hanken Grotesk for text, both self-hosted | A characterful serif for names and titles, a plain friendly sans for reading. Self-hosting means no third-party requests and a strict CSP. |
| Layout | form on flat paper (left), dark key panel (right); chat as a log | No cards, shadows or gradients: structure comes from lines and spacing. |
| Chat | grouped messages, brass rule for your own, roles as words with a dot (filled = admin, hollow = moderator) | Colour is never the only signal; fewer repeated names makes long conversations easier to scan. |
| Motion | the key cuts its teeth once on the login page; it shakes on a wrong password and slides into the lock on success | Motion only where it shows what happened. Everything is switched off for people who prefer reduced motion. |
| Copy | plain verbs, sentence case, errors say what to do ("Can't reach the server. Trying again in a few seconds.") | Words are part of usability. |

**What I changed after reviewing my first design:** the first version (indigo gradient, rounded cards, coloured avatars, capital-letter labels, pill badges) looked like a generic template. It was replaced because the guide asks you to make the design your own.

**Likely discussion questions:** Why is the key tied to the rules? (each tooth = one rule, so the picture is the same information as the checklist.) Why not colour alone? (the checklist ticks, the text says Weak/Medium/Strong, and the brass rule marks your messages.) Why self-host fonts? (no external requests, the CSP stays `default-src 'self'`.)
