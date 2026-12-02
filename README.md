# Secure Chat — Full-Stack Web Application

A secure, database-backed real-time-style chat application developed for **KH4021SCN — Introduction to Programming**, Web Development component.

The project evolved across **Milestone 2 and Milestone 3**, progressing from a browser-based chat prototype into a full-stack application with PostgreSQL persistence, account authentication, role-based authorization, secure session establishment and encrypted message storage.

Built with HTML5, CSS3, JavaScript, Node.js, Express and PostgreSQL.

---

## Overview

Secure Chat provides a browser-based messaging environment in which users can register, authenticate, exchange encrypted messages and interact according to their assigned permissions.

The application follows a three-tier architecture:

- **Frontend:** HTML, CSS and browser JavaScript provide the interface, user interactions, client-side validation and cryptographic operations.
- **Backend:** Node.js and Express expose REST API endpoints, validate requests, authenticate users, enforce permissions and process messages.
- **Database:** PostgreSQL persistently stores user accounts, password hashes, roles, permissions and encrypted messages.

Unlike the initial Milestone 2 prototype, the completed Milestone 3 architecture uses PostgreSQL as its persistent data source rather than relying on hardcoded in-memory dummy users and messages.

## Key Features

### User Interface
- Login and account registration.
- Interactive password-strength indicator with live rule validation.
- Chat interface with message history and timestamps.
- Automatic message refresh.
- Member sidebar displaying usernames and roles.
- Light and dark themes.
- Responsive layouts for desktop and mobile screens.
- Message grouping, date separators and character-count feedback.
- Accessible form labels, keyboard focus indicators and reduced-motion support.

### Authentication and Account Security
- Account registration with server-side validation.
- Password hashing using bcrypt.
- JWT-based authentication.
- Generic authentication errors to reduce username enumeration.
- Temporary account lockout following repeated failed login attempts.
- Protected API endpoints requiring valid authentication.
- New registrations receive the standard user role rather than selecting their own privileges.

### Role-Based Access Control

The application implements three application-level roles:

| Permission | User | Moderator | Admin |
|---|:---:|:---:|:---:|
| Send messages | ✓ | ✓ | ✓ |
| Read message history | ✓ | ✓ | ✓ |
| Delete messages | — | ✓ | ✓ |
| Manage user roles | — | — | ✓ |
| Administrative account management | — | — | ✓ |

Authorization is enforced by backend middleware and database-backed permission checks. Hiding a button in the frontend is not treated as an authorization mechanism.

### Secure Messaging
- P-256 Elliptic Curve Diffie–Hellman (ECDH) key agreement.
- HKDF-SHA256 key derivation.
- AES-256-GCM authenticated encryption.
- Random 12-byte initialization vectors.
- Authentication tags for message integrity verification.
- Separate server-side encryption key for messages stored in PostgreSQL.
- Session ownership checks and session expiration.
- Session-key destruction on logout.

### Database and Persistence
- PostgreSQL relational database.
- Persistent user accounts and message history.
- Separate roles and permissions tables.
- Many-to-many role-permission relationships.
- Foreign keys, unique constraints and indexes.
- Parameterized SQL queries.
- Encrypted message fields rather than plaintext message storage.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Page structure and semantic forms |
| CSS3 | Styling, responsive layouts and themes |
| JavaScript | Frontend behaviour and API communication |
| Web Crypto API | Browser-side cryptographic operations |
| Node.js | Server-side JavaScript runtime |
| Express.js | HTTP server, middleware and REST API |
| PostgreSQL | Persistent relational database |
| `pg` | PostgreSQL connection pooling and queries |
| bcrypt | Password hashing and verification |
| JSON Web Tokens | Authentication and identity verification |
| Node.js Crypto | Server-side cryptographic operations |
| Node.js Test Runner | Automated testing |

---

## Architecture

```text
                 CLIENT
        ┌──────────────────────┐
        │   Browser Interface  │
        │                      │
        │ HTML / CSS / JS      │
        │ Web Crypto API       │
        └──────────┬───────────┘
                   │
             HTTP / JSON
                   │
                   ▼
        ┌──────────────────────┐
        │   Express Backend    │
        │                      │
        │ Authentication       │
        │ JWT Verification     │
        │ RBAC Middleware      │
        │ Message Processing   │
        │ Session Management   │
        └──────────┬───────────┘
                   │
             Parameterized SQL
                   │
                   ▼
        ┌──────────────────────┐
        │     PostgreSQL       │
        │                      │
        │ Users                │
        │ Roles                │
        │ Permissions          │
        │ Role Permissions     │
        │ Encrypted Messages   │
        └──────────────────────┘
```

The browser never connects directly to PostgreSQL. All database operations are performed by the backend.

---

## Secure Message Processing

The application uses two separate encryption layers.

### 1. Session key establishment

When an authenticated user opens the chat, the browser and server perform an ECDH key agreement using P-256 elliptic-curve keys.

Both parties independently derive a shared AES key through HKDF-SHA256. The private keys and resulting shared session key are not transmitted.

### 2. Message encryption

Messages are encrypted using AES-256-GCM with a randomly generated 12-byte initialization vector.

The encrypted payload contains the ciphertext, IV and authentication tag. The authentication tag allows the receiver to detect modifications to the encrypted message.

### 3. Database storage

The backend receives the encrypted client payload, decrypts it using the authenticated session key, validates the message and encrypts it again using a separate server-side storage key.

PostgreSQL stores the encrypted message fields rather than plaintext message content.

When history is requested, the backend decrypts the stored record and re-encrypts the message for the requesting user's active session.

**Important:** Application-level encryption does not replace HTTPS. A production deployment must also protect transport-level traffic, tokens and other HTTP data using TLS.

---

## Database Design

The PostgreSQL database uses a relational structure.

| Table | Responsibility |
|---|---|
| `users` | Account information, password hashes and role assignments |
| `roles` | Application roles |
| `permissions` | Individual application permissions |
| `role_permissions` | Many-to-many relationship between roles and permissions |
| `messages` | Encrypted message records, sender references and timestamps |

The design uses:

- Primary keys to identify records.
- Foreign keys to maintain referential integrity.
- Unique constraints to prevent duplicate usernames.
- Case-insensitive username uniqueness.
- Indexes to support account lookups and message-history queries.

Database configuration is provided through environment variables rather than embedded credentials.

---

## API Reference

All API request and response bodies use JSON.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/signup` | Register a new account |
| POST | `/api/auth/login` | Authenticate an account and issue a JWT |
| POST | `/api/auth/password-strength` | Evaluate password strength |
| GET | `/api/users` | Retrieve the member list |
| PATCH | `/api/users/:id/role` | Change an account's application role, subject to authorization |
| POST | `/api/session/handshake` | Establish a secure cryptographic session |
| DELETE | `/api/session` | Destroy the authenticated session |
| GET | `/api/messages` | Retrieve message history |
| POST | `/api/messages` | Submit a message |
| DELETE | `/api/messages/:id` | Delete a message, subject to permissions |

Protected endpoints require a valid bearer token. Message operations also require an appropriate secure session.

The server returns HTTP status codes to distinguish successful requests, validation failures, authentication failures, authorization failures and unexpected errors.

---

## Security Measures

| Security concern | Implemented control |
|---|---|
| Password disclosure | bcrypt password hashing |
| SQL injection | Parameterized PostgreSQL queries |
| Authentication bypass | JWT verification middleware |
| Privilege escalation | Backend-enforced permission checks |
| Username enumeration | Generic invalid-credentials responses |
| Brute-force login attempts | Temporary failed-login lockout |
| Cross-site scripting | Safe DOM rendering using `textContent` |
| Oversized requests | Express JSON body-size limit |
| Message confidentiality | AES-256-GCM encryption |
| Message tampering | GCM authentication-tag verification |
| Session misuse | Session ownership and expiry checks |
| Sensitive response headers | Security headers and API cache controls |

Security controls are implemented on the server wherever they affect access to protected data or operations. Client-side validation is used for usability, not as a substitute for backend enforcement.

---

## Testing and Verification

The project includes automated unit and integration tests.

The integration suite covers:

- Password hashes stored in PostgreSQL.
- Role and permission assignments.
- Successful and unsuccessful authentication.
- SQL injection attempts.
- Failed-login lockout.
- Registration and password validation.
- Missing and tampered JWTs.
- Unauthorized administrative operations.
- Secure session establishment and isolation.
- Session destruction on logout.
- Encrypted message persistence.
- Message-history retrieval and decryption.
- Tampered ciphertext and invalid message payloads.
- Message pagination.
- User-list data exposure.

### Latest confirmed integration-test result

```text
tests 19
pass  19
fail  0
```

This result was obtained from the PostgreSQL-backed integration test run during development.

The project also includes unit tests and frontend checks. Test results should be regenerated against the final submitted source revision before being treated as the final release verification.

---

## Project Structure

```text
secure-chat/
│
├── backend/
│   ├── server.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── messages.js
│   │   ├── users.js
│   │   └── session.js
│   │
│   ├── middleware/
│   │   ├── authentication
│   │   └── role/permission checks
│   │
│   ├── crypto/
│   │   └── secureChannel.js
│   │
│   ├── db/
│   │   ├── db.js
│   │   ├── schema.sql
│   │   ├── seed.js
│   │   └── migrations/
│   │
│   └── utils/
│
├── frontend/
│   ├── index.html
│   ├── signup.html
│   ├── chat.html
│   ├── css/
│   ├── fonts/
│   └── js/
│
├── tests/
│   ├── unit tests
│   ├── integration tests
│   └── manual UI checks
│
├── docs/
│   └── screenshots/
│
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

The structure above is a functional overview; consult the repository for the exact filenames and test modules.

---

## Installation and Setup

### Prerequisites

- Node.js 18 or newer.
- npm.
- PostgreSQL.
- Git.

### 1. Clone the repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd secure-chat
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure environment variables

Create a `.env` file in the project root using `.env.example` as a reference.

The configuration includes:

```env
PORT=3000

DB_HOST=localhost
DB_PORT=5432
DB_NAME=your_database
DB_USER=your_postgres_user
DB_PASSWORD=your_database_password

JWT_SECRET=your_long_random_secret
STORAGE_KEY=your_64_character_hex_key
```

Use your actual database credentials and generate unique cryptographic secrets.

**Never commit `.env` or real credentials to GitHub.**

### 4. Create the PostgreSQL database

Create the database specified by `DB_NAME` in your environment configuration.

Open the database in pgAdmin or connect through `psql`, then execute:

```text
backend/db/schema.sql
```

The initial schema script may recreate existing tables. Use a fresh coursework database or take a backup before executing it against an existing database.

Apply any additional migrations included in `backend/db/migrations/` in the documented order.

### 5. Seed initial accounts

Run:

```bash
node backend/db/seed.js
```

This initializes the configured demonstration accounts and their application roles.

Do not publish seed passwords or production credentials. Change or remove demonstration accounts before any real deployment.

### 6. Start the application

```bash
npm start
```

Open:

**http://localhost:3000**

Use the Express server as the application entry point rather than opening the HTML files directly or serving them from an unrelated development server.

---

## Running Tests

Run the unit test suite:

```bash
npm test
```

Run the PostgreSQL-backed integration suite:

```bash
npm run test:integration
```

The integration suite requires a reachable PostgreSQL service, correctly configured environment variables, an initialized schema and the required seeded test data.

A database connection error must be diagnosed separately from an application authentication, authorization or schema error.

---

## Development Milestones

### Milestone 2 — Web Application Development

The initial implementation established the browser-based application:

- HTML page structure and forms.
- CSS layout, visual design and responsive behaviour.
- JavaScript form handling and validation.
- Login and registration interfaces.
- Password-strength feedback.
- Chat interface and message presentation.
- Client/server communication through HTTP endpoints.

### Milestone 3 — Database Integration and Security

The project was extended into a persistent, authenticated application:

- PostgreSQL database integration.
- Relational database design and constraints.
- bcrypt password hashing.
- JWT authentication.
- Role-based access control.
- Secure session establishment using ECDH and HKDF.
- AES-256-GCM message encryption.
- Encrypted message persistence.
- Session isolation and logout handling.
- Database-backed integration testing.

Together, these milestones demonstrate the progression from frontend development and basic backend communication to full-stack application architecture and security engineering.

---

## Limitations and Future Improvements

The application is a university coursework project and is not presented as a production-ready messaging service.

Potential improvements include:

- HTTPS deployment and secure token-cookie configuration.
- Persistent and distributed session management.
- Centralized rate limiting.
- Multi-factor authentication.
- Security audit logging.
- Automated database backups and recovery.
- Formal key rotation and recovery procedures.
- External security testing and penetration testing.
- Broader browser and physical-device compatibility testing.
- Production deployment monitoring.

---

## Academic Context

**Module:** KH4021SCN — Introduction to Programming  
**Component:** Web Development  
**Project:** Secure Chat Web Application  
**Milestones:** Milestone 2 and Milestone 3

This project was developed as part of the university's programming coursework, combining frontend development, backend engineering, database design, authentication, authorization and applied cryptography.

