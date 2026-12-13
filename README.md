# Stub — Event Ticket Booking System

A full-stack event ticket booking app built test-first for the Incubyte TDD kata.
Users browse and search upcoming events, book tickets and cancel bookings; admins manage events and seats.

- **Backend:** Node.js, TypeScript, Express, SQLite (`better-sqlite3`), JWT auth, zod validation
- **Frontend:** React, TypeScript, Tailwind CSS (Vite)
- **Tests:** Vitest + Supertest, 33 API tests against a real SQLite engine

## Design decisions

- **Layered modules.** Each feature (`auth`, `events`, `bookings`) has routes → service → repository. Routes only parse input, services own the business rules, repositories own SQL. `app.ts` is the single place where dependencies are wired (no `listen()`, so tests spin up a fresh app per test).
- **SQLite.** A real database file with zero setup. Booking and cancellation each run in one transaction, and seats are taken with a conditional `UPDATE ... WHERE seats_available >= ?`, so two requests can never oversell the last seat. Postgres would be the production choice for many concurrent writers; only the repositories would change.
- **Money as integer paise.** Avoids floating-point rounding; the API speaks rupees.
- **Price snapshot.** Each booking stores the unit price and total at booking time, so later price edits never change past bookings.
- **Admins can't self-register.** The register endpoint ignores any `role` field; admins are created with the seed script.
- **Injected clock** in services keeps "upcoming" and "already started" rules deterministic.

## Business rules covered by tests
Unique event code (create and update, 409) · whole-number tickets ≥ 1 and ≤ seats available, with seats unchanged on failure · no booking started events · booking stores user, event, tickets, total price, booked-at and status · only the owner can cancel, only before start, never twice, and cancelling returns seats.

## API
| Method | Path | Access |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | public |
| GET | `/api/events`, `/api/events/search?name&venue&category&from&to&minPrice&maxPrice` | logged in |
| POST / PUT / DELETE | `/api/events`, `/api/events/:id` | admin |
| POST | `/api/events/:id/add-seats` `{ "seats": 50 }` | admin |
| POST | `/api/events/:id/book` `{ "tickets": 2 }` | logged in |
| GET | `/api/bookings/me` | logged in |
| POST | `/api/bookings/:id/cancel` | booking owner |

## Run locally

Requires Node.js 20+.

**Backend**
```bash
cd backend
npm install
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=admin123 npm run seed   # creates the admin user
JWT_SECRET=change-me npm run dev                                      # http://localhost:4000
npm test                                                              # run the test suite
```
Environment: `PORT` (4000), `DB_FILE` (`data.db`), `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

**Frontend**
```bash
cd frontend
npm install
npm run dev          # http://localhost:5173, proxies /api to the backend
```
Set `VITE_API_URL` when the API is hosted elsewhere.

## Test report
Full verbose output: [`TEST_REPORT.txt`](TEST_REPORT.txt). Summary: **3 test files, 33 tests, all passing.** CI runs the backend tests, type check and frontend build on every push (`.github/workflows/ci.yml`).

## Screenshots
_To be added._

## My AI Usage

**Tool:** Claude (Anthropic), used as a pair programmer in one chat session. The full, unedited transcript is in [`prompts/`](prompts/).

**How I used it**
- Planned the stack, folder structure, database schema and the order of TDD slices with Claude, and asked it to explain each choice (e.g. SQLite with a conditional seat UPDATE inside a transaction, money in paise, price snapshot on bookings).
- Claude wrote the failing tests for each slice first (auth, events, bookings), which were committed red, then the implementation that made them pass.
- Claude generated the React + Tailwind UI from my brief ("ticket stub" look, not a generic template).
- Every commit Claude helped with carries `Co-authored-by: Claude`.

**Reflection**
AI let me cover the full spec under a tight deadline, but the value came from steering it: I set the rules (tests first, layered design, no role escalation through register) and reviewed each step. The tests are what make the AI-written code trustworthy: every business rule in the brief has a test that fails without it.
