import Database from 'better-sqlite3';

export type Db = Database.Database;

/** Opens a SQLite database (a file path, or ':memory:' for isolated tests) and ensures the schema exists. */
export function createDb(file: string): Db {
  const db = new Database(file);
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      venue TEXT NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('concert','conference','sports','theatre')),
      starts_at TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      seats_available INTEGER NOT NULL CHECK (seats_available >= 0)
    );
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      tickets INTEGER NOT NULL CHECK (tickets >= 1),
      unit_price_cents INTEGER NOT NULL,
      total_price_cents INTEGER NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('confirmed','cancelled')),
      booked_at TEXT NOT NULL,
      cancelled_at TEXT
    );
  `);
  return db;
}
