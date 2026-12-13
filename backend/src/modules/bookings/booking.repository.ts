import { Db } from '../../db/connection';

export interface BookingRow {
  id: number; user_id: number; event_id: number; tickets: number;
  unit_price_cents: number; total_price_cents: number;
  status: 'confirmed' | 'cancelled'; booked_at: string; cancelled_at: string | null;
}
export type BookingWithEvent = BookingRow & { event_name: string; event_venue: string; event_starts_at: string; event_code: string };

export class BookingRepository {
  constructor(private readonly db: Db) {}

  findById(id: number) {
    return this.db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as BookingRow | undefined;
  }

  create(b: Omit<BookingRow, 'id' | 'cancelled_at'>): BookingRow {
    const { lastInsertRowid } = this.db.prepare(`INSERT INTO bookings
      (user_id, event_id, tickets, unit_price_cents, total_price_cents, status, booked_at)
      VALUES (@user_id, @event_id, @tickets, @unit_price_cents, @total_price_cents, @status, @booked_at)`).run(b);
    return this.findById(Number(lastInsertRowid))!;
  }

  markCancelled(id: number, at: string) {
    this.db.prepare("UPDATE bookings SET status = 'cancelled', cancelled_at = ? WHERE id = ?").run(at, id);
    return this.findById(id)!;
  }

  forUser(userId: number) {
    return this.db.prepare(`SELECT b.*, e.name AS event_name, e.venue AS event_venue,
        e.starts_at AS event_starts_at, e.code AS event_code
      FROM bookings b JOIN events e ON e.id = b.event_id
      WHERE b.user_id = ? ORDER BY b.booked_at DESC, b.id DESC`).all(userId) as BookingWithEvent[];
  }
}
