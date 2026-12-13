# Stub — Event Ticket Booking System

A full-stack event ticket booking app, built test-first for the Incubyte *Software Craftsperson* TDD kata.

People sign up, browse upcoming concerts, conferences, sports matches and plays, search and filter them, book tickets and cancel bookings. Admins create, edit and delete events and add seats.

![Upcoming events](docs/screenshots/02-events.png)

---

## Contents
1. [Tech stack](#tech-stack)
2. [Run it locally](#run-it-locally)
3. [Screenshots](#screenshots)
4. [Architecture](#architecture)
5. [Database schema](#database-schema)
6. [API reference](#api-reference)
7. [Business rules and how they are enforced](#business-rules-and-how-they-are-enforced)
8. [How it was built: TDD and the commit history](#how-it-was-built-tdd-and-the-commit-history)
9. [Test report](#test-report)
10. [Design decisions and trade-offs](#design-decisions-and-trade-offs)
11. [What I would do next](#what-i-would-do-next)
12. [My AI Usage](#my-ai-usage)

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| API | Node.js, TypeScript, Express 5 | Small and explicit: the structure is mine to show, not a framework's. Express 5 forwards errors from async handlers on its own. |
| Database | SQLite via `better-sqlite3` | A real on-disk database with zero setup and proper transactions. Its synchronous API keeps each transaction simple. |
| Validation | zod | Request bodies and query strings are checked at the edge with readable error messages. |
| Auth | JWT (`jsonwebtoken`) + `bcryptjs` | Stateless tokens; passwords are hashed with bcrypt and never returned. |
| Tests | Vitest + Supertest | Every test goes through real HTTP into a fresh SQLite database. |
| Frontend | React 19, TypeScript, Tailwind CSS 4, Vite | A single-page app with React Router. |
| CI | GitHub Actions | Type-checks and tests the backend and builds the frontend on every push. |

## Run it locally

Requires **Node.js 20+**.

### 1. Backend (http://localhost:4000)
```bash
cd backend
npm install

# create the admin account (admins cannot self-register)
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=admin123 npm run seed

# start the API
JWT_SECRET=change-me npm run dev

# run the test suite
npm test
```

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | API port |
| `DB_FILE` | `data.db` | SQLite file (created automatically with its schema) |
| `JWT_SECRET` | `dev-only-secret` | Secret used to sign login tokens. **Always set this outside development.** |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@example.com` / `admin123` | Used by `npm run seed` |

On Windows PowerShell, set variables with `$env:JWT_SECRET="change-me"; npm run dev`.

### 2. Frontend (http://localhost:5173)
```bash
cd frontend
npm install
npm run dev
```
In development, Vite forwards `/api` to `localhost:4000`. When the API is hosted elsewhere, build with `VITE_API_URL=https://your-api.example.com`.

Log in as the seeded admin to see the admin controls, or register a normal account to book.

## Screenshots

| | |
|---|---|
| **Login / register**<br>![Login](docs/screenshots/01-login.png) | **Upcoming events** (sold-out event has its Book button disabled)<br>![Events](docs/screenshots/02-events.png) |
| **Search and filters** (category = conference)<br>![Search](docs/screenshots/03-search.png) | **My bookings**, with Cancel only where still allowed<br>![Bookings](docs/screenshots/04-bookings.png) |
| **Admin: add / edit event**<br>![Admin](docs/screenshots/05-admin.png) | **Mobile**<br>![Mobile](docs/screenshots/06-mobile.png) |

## Architecture

```
backend/
  src/
    app.ts                 composition root: builds repositories → services → routes (no listen(), so tests can use it)
    server.ts              starts the HTTP server
    db/
      connection.ts        opens SQLite and creates the schema
      seed.ts              creates the admin user
    shared/
      errors.ts            AppError + helpers (badRequest, conflict, …) mapping to HTTP status codes
      validate.ts          zod → readable 400 errors
      middleware.ts        authenticate (JWT), requireAdmin, error handler
    modules/
      auth/                user.repository · auth.service · auth.routes
      events/              event.repository · event.service · event.mapper · event.routes
      bookings/            booking.repository · booking.service · booking.routes
  tests/                   auth · events · bookings (+ helpers)
frontend/
  src/
    api.ts                 typed fetch wrapper that attaches the JWT and surfaces API errors
    auth.tsx               auth context (login, register, logout)
    pages/                 AuthPage · EventsPage · BookingsPage
    components/            EventCard (ticket-stub card with quantity picker) · EventForm (admin)
```

Each module has three layers, and each layer has one job:

- **Routes** check the input (zod) and translate HTTP to and from service calls. They contain no business rules.
- **Services** hold every business rule: unique codes, ticket limits, who may cancel, and when. They throw `AppError`s that the error handler turns into status codes.
- **Repositories** are the only place SQL lives. Every query uses bound parameters, so search input can never be injected.

Dependencies are passed in through constructors and wired once in `app.ts`. That is why each test can build a fresh app on its own in-memory database, and why swapping SQLite for Postgres only touches the repositories. Services also take a clock function, so rules like "the event has already started" can be tested without waiting for real time to pass.

## Database schema

```
users     id · name · email (UNIQUE) · password_hash · role ('user'|'admin') · created_at
events    id · code (UNIQUE) · name · venue · category ('concert'|'conference'|'sports'|'theatre')
          · starts_at (ISO-8601 UTC) · price_cents (≥0) · seats_available (≥0)
bookings  id · user_id → users · event_id → events · tickets (≥1) · unit_price_cents · total_price_cents
          · status ('confirmed'|'cancelled') · booked_at · cancelled_at
```

- **Money is stored as whole paise** (`price_cents`), so totals never pick up floating-point rounding errors. The API sends and receives rupees.
- **The database enforces rules too**: `UNIQUE(code)`, `CHECK(seats_available >= 0)`, `CHECK(tickets >= 1)` and the category list. Even a bug in the service layer can't write an oversold event.
- **Each booking keeps its own copy of the price** (`unit_price_cents`, `total_price_cents`), so a later price change never rewrites what someone paid.

## API reference

All endpoints except register and login need `Authorization: Bearer <token>`. Errors always look like `{ "error": "message" }`.

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/api/auth/register` | public | `{ name, email, password }` → 201 `{ user }`. Any `role` field is ignored. 409 if the email exists. |
| POST | `/api/auth/login` | public | `{ email, password }` → `{ token, user }`. 401 on bad credentials. |
| GET | `/api/events` | user | Upcoming events only, soonest first. |
| GET | `/api/events/search` | user | Query: `name`, `venue` (partial match), `category`, `from`, `to` (dates), `minPrice`, `maxPrice`. Every filter is optional and they combine. |
| POST | `/api/events` | admin | `{ code, name, venue, category, startsAt, price, seats }` → 201. 409 on a duplicate code. |
| PUT | `/api/events/:id` | admin | Partial update. 409 if the new code belongs to another event. |
| DELETE | `/api/events/:id` | admin | 204, or 404 if it doesn't exist. |
| POST | `/api/events/:id/add-seats` | admin | `{ "seats": 50 }`; must be a positive whole number. |
| POST | `/api/events/:id/book` | user | `{ "tickets": 2 }` → 201 `{ booking }`. |
| GET | `/api/bookings/me` | user | The caller's bookings, newest first, with event details. |
| POST | `/api/bookings/:id/cancel` | owner | → `{ booking }` with status `cancelled`. |

Status codes: **400** invalid input or a broken rule · **401** missing or invalid token · **403** not allowed (non-admin, or not your booking) · **404** not found · **409** conflict (duplicate code or email, already cancelled).

## Business rules and how they are enforced

| Rule | Where | Test |
|---|---|---|
| Event codes are unique on add **and** update | `EventService.assertCodeFree` + `UNIQUE` column | `events.test.ts`: duplicate code on create and update → 409 |
| Tickets must be a whole number ≥ 1 | zod `z.number().int().min(1)` (rejects `0`, `-1`, `1.5`, `"2"`, `null`) | `bookings.test.ts`: `it.each` over invalid values |
| Tickets can't exceed seats available | `EventRepository.takeSeats`: `UPDATE … SET seats = seats - ? WHERE id = ? AND seats >= ?` | over-booking → 400 and seats unchanged |
| Seats never change on a failed booking | Validation happens before any write, and the decrement plus the insert run in one transaction | every failure test re-reads the seat count |
| No booking an event that has started | `BookingService.book` checks `startsAt` against the clock | past event → 400 |
| A booking stores user, event, tickets, total, booked-at, status | `bookings` table; total = price at booking × tickets | price edit after booking doesn't change the total |
| Only the owner can cancel | `BookingService.cancel` compares `user_id` | another user → 403 |
| Only before the event starts | Same, with the clock | started event → 400 |
| No cancelling twice | Status check → 409 | second cancel → 409 and seats unchanged |
| Cancelling returns the seats | `addSeats` in the same transaction as the status change | seats back to the original count |
| Admin-only management | `requireAdmin` middleware | user → 403, no token → 401 |
| Users can't make themselves admin | Register always creates `role = 'user'`; admins come from the seed | client-sent `role: 'admin'` is ignored |

**Why the conditional `UPDATE` matters:** a "read the seats, check them in code, then write" approach has a race. Two requests can both read "1 seat left" and both succeed. Putting the check inside the `UPDATE`'s `WHERE` clause makes the check and the decrement one atomic step. If it changes 0 rows, there weren't enough seats, the transaction rolls back, and the user gets a clear 400.

## How it was built: TDD and the commit history

The backend was built in red → green slices. For each feature, the failing tests were committed first, then the code that made them pass:

```
chore: scaffold TypeScript backend with Vitest and SQLite schema
test:  add failing tests for register and login                    ← red
feat:  implement register and login with JWT                       ← green
test:  add failing tests for event management and search           ← red
feat:  implement admin event management, listing and search        ← green
test:  add failing tests for booking and cancellation rules        ← red
feat:  implement booking, my bookings and cancellation             ← green
feat:  add React + Tailwind frontend
docs / fix / chore commits
```

The tests describe behaviour through the HTTP API rather than internal functions, so the internals can be refactored freely while the tests keep the rules in place. Each test builds its own app on its own in-memory SQLite database, so no test depends on another.

## Test report

```
cd backend && npm test
```

**3 test files · 33 tests · all passing.** The full verbose output is in [`TEST_REPORT.txt`](TEST_REPORT.txt).

| Suite | Tests | Covers |
|---|---|---|
| `auth.test.ts` | 7 | register, hidden password, role escalation, duplicate email, validation, login, wrong password, admin login |
| `events.test.ts` | 11 | admin-only access (401/403), create, duplicate code on create and update, category validation, upcoming-only listing and order, every search filter, update, delete, add seats |
| `bookings.test.ts` | 15 | booking and total price, 5 invalid ticket values, over-booking, started events, price snapshot, unknown event, my bookings, cancel, double cancel, owner-only, cancel after start |

CI (`.github/workflows/ci.yml`) runs the type check and tests for the backend and the production build for the frontend on every push and pull request.

## Design decisions and trade-offs

- **SQLite instead of Postgres.** It's ideal for a kata: a real database, nothing to install, and safe transactions. Its weak spot is many simultaneous writers, and it needs a persistent disk when deployed. For production I'd move to Postgres, and only the repositories would change, because the services depend on them rather than on SQL.
- **Upcoming-only listing.** `GET /api/events` and search both hide events that have already started, because nobody can book those. Booking and cancelling still double-check the start time on the server, since the UI can't be trusted.
- **Event deletion cascades to its bookings.** This keeps deletion simple. A real system would more likely soft-delete or block deleting events with confirmed bookings and refund them. That's a product decision I'd raise rather than guess.
- **No refresh tokens.** Tokens last 1 day and are kept in `localStorage`. An HTTP-only cookie would protect better against XSS; it's left as a known trade-off for the kata's scope.
- **Frontend design.** Each event is a printed ticket stub: serif headings, monospaced event codes, a perforated tear-off holding the price and the Book button. Instead of a generic card grid, the look follows the product. The Book button and quantity picker turn off when an event is sold out or has started, and the picker can't go above the seats left.

## What I would do next
- Add frontend component tests (Vitest + Testing Library) for the booking flow and disabled states
- Paginate event lists, and add an admin bookings view
- Postgres + migrations for production deployment, plus a seeded demo environment
- Rate-limit login to slow down password guessing

## My AI Usage

**Tool:** Claude (Anthropic), used as a pair programmer in a single chat session. The full, unedited transcript is in [`prompts/`](prompts/).

**How I used it**
- **Planning:** I asked Claude to propose the stack, folder structure, schema and the order of TDD slices, and to explain *why* for each choice. I challenged and kept the decisions I could defend: SQLite with a conditional seat update inside a transaction, money in paise, a price snapshot on every booking, and admins created only by a seed script.
- **Tests first:** for each slice (auth, events, bookings), Claude wrote the failing Supertest tests from the business rules in the brief. They were committed red before any implementation.
- **Implementation:** Claude wrote the repository/service/route code that turned each red commit green. I reviewed that every rule maps to a test (see the rules table above).
- **Frontend:** Claude built the React + Tailwind UI from my brief to avoid a generic template look, and it took the screenshots in this README with Playwright against a locally seeded app.
- **Docs and CI:** this README, the test report and the GitHub Actions workflow.
- Every commit Claude helped with carries `Co-authored-by: Claude <AI@users.noreply.github.com>`.

**Reflection**
AI made it possible to deliver the full brief under a tight deadline, but speed was only useful because of the guardrails I set: tests first, small commits, a clear layer for every responsibility, and asking for the reasoning behind every choice so I could own it in review. The most valuable moments weren't the code it wrote; they were the design questions it raised, like the race condition in "check seats then update" and what happens to old bookings when a price changes. The tests are what make AI-written code trustworthy here: every rule in the brief has a test that fails without it.
