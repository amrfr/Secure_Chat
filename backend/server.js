/*
 * server.js
 * ------------------------------------------------------------
 * Entry point of the backend. Run it with:   npm start
 * Then open http://localhost:3000 in your browser.
 *
 * What this file does:
 *   1. creates an Express app
 *   2. lets the app read JSON request bodies
 *   3. serves the frontend files (HTML, CSS, JS) from the "frontend" folder
 *   4. connects the API routes
 *   5. starts listening on a port
 */

// (Database STEP 4: add require("dotenv").config(); here. See backend/db/db.js)

const path = require("path");
const express = require("express");

const messagesRoutes = require("./routes/messages");
const authRoutes = require("./routes/auth");
const usersRoutes = require("./routes/users");

const app = express();
const PORT = process.env.PORT || 3000;

// Don't tell attackers which framework we use (Express adds "X-Powered-By: Express" by default).
app.disable("x-powered-by");

// SECURITY HEADERS: instructions the browser must follow for every response.
//   Content-Security-Policy : only load scripts/styles/images from our own server, so even if
//                             an attacker managed to inject HTML, injected scripts would not run
//   X-Content-Type-Options  : the browser must not guess file types (stops disguised scripts)
//   X-Frame-Options         : our pages cannot be shown inside another site's <iframe> (clickjacking)
//   Referrer-Policy         : do not tell other sites which page the user came from
//   Cache-Control (API)     : answers with user data must not be stored by the browser
// (The "helmet" package does this too; we write it by hand to avoid a dependency and to understand it.)
app.use((req, res, next) => {
  res.set({
    "Content-Security-Policy":
      "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer"
  });
  if (req.path.startsWith("/api/")) res.set("Cache-Control", "no-store");
  next();
});

// Read JSON bodies, and refuse very large bodies (a simple protection
// against someone sending huge requests to slow the server down).
app.use(express.json({ limit: "10kb" }));

// Serve the frontend: http://localhost:3000/ opens frontend/index.html
app.use(express.static(path.join(__dirname, "..", "frontend")));

// API routes
app.use("/api/messages", messagesRoutes); // implemented for you
app.use("/api/auth", authRoutes);         // YOUR WORK
app.use("/api/users", usersRoutes);       // YOUR WORK: users list for the sidebar

// Any other /api/... path that does not exist -> 404 in JSON
app.use("/api", (req, res) => {
  res.status(404).json({ error: "endpoint not found" });
});

// Error handler: catches errors thrown inside routes (and bad JSON bodies).
// It logs the details on the server but only sends a generic message,
// so internal information is not leaked to the client.
app.use((err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "invalid JSON body" });
  }
  // ADDED: a body bigger than the 10kb limit is the client's mistake (413), not a server error (500).
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "request body too large" });
  }
  console.error(err);
  res.status(500).json({ error: "internal server error" });
});

// Only start listening when run with "npm start" (not when a test imports this file).
if (require.main === module) {
  const server = app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
    // (Database STEP 6: call testConnection() here.)
  });

  // Start-up problems get a short explanation instead of a long error trace.
  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(`\nPort ${PORT} is already in use: another copy of this server is probably still running.`);
      console.error("  1) Close the other terminal that runs the server (or press Ctrl+C in it), then try again, or");
      console.error("  2) Use another port:");
      console.error(`       Windows (Command Prompt):  set PORT=${PORT + 1} && npm start`);
      console.error(`       Windows (PowerShell):      $env:PORT=${PORT + 1}; npm start`);
      console.error(`       Mac / Linux:               PORT=${PORT + 1} npm start\n`);
    } else {
      console.error("The server could not start:", err.message);
    }
    process.exit(1);
  });
}

module.exports = app; // exported so tests can start the real app on a free port
