import { Db } from '../../db/connection';

export interface EventRow {
  id: number; code: string; name: string; venue: string; category: string;
  starts_at: string; price_cents: number; seats_available: number;
}
export interface EventFilters {
  name?: string; venue?: string; category?: string;
  from?: string; to?: string; minPriceCents?: number; maxPriceCents?: number;
}

export class EventRepository {
  constructor(private readonly db: Db) {}

  findById(id: number) {
    return this.db.prepare('SELECT * FROM events WHERE id = ?').get(id) as EventRow | undefined;
  }

  findByCode(code: string) {
    return this.db.prepare('SELECT * FROM events WHERE code = ?').get(code) as EventRow | undefined;
  }

  /** Upcoming events matching every given filter; filters are bound parameters, never string-concatenated. */
  search(f: EventFilters, now: string): EventRow[] {
    const where = ['starts_at > @now'];
    if (f.name) where.push("name LIKE '%' || @name || '%'");
    if (f.venue) where.push("venue LIKE '%' || @venue || '%'");
    if (f.category) where.push('category = @category');
    if (f.from) where.push('starts_at >= @from');
    if (f.to) where.push('starts_at <= @to');
    if (f.minPriceCents !== undefined) where.push('price_cents >= @minPriceCents');
    if (f.maxPriceCents !== undefined) where.push('price_cents <= @maxPriceCents');
    return this.db
      .prepare(`SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY starts_at`)
      .all({ ...f, now }) as EventRow[];
  }

  create(e: Omit<EventRow, 'id'>): EventRow {
    const { lastInsertRowid } = this.db.prepare(`INSERT INTO events (code, name, venue, category, starts_at, price_cents, seats_available)
      VALUES (@code, @name, @venue, @category, @starts_at, @price_cents, @seats_available)`).run(e);
    return this.findById(Number(lastInsertRowid))!;
  }

  update(e: EventRow): EventRow {
    this.db.prepare(`UPDATE events SET code=@code, name=@name, venue=@venue, category=@category,
      starts_at=@starts_at, price_cents=@price_cents, seats_available=@seats_available WHERE id=@id`).run(e);
    return this.findById(e.id)!;
  }

  delete(id: number) {
    return this.db.prepare('DELETE FROM events WHERE id = ?').run(id).changes > 0;
  }

  addSeats(id: number, seats: number) {
    this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(seats, id);
  }

  /** Atomic decrement: only succeeds if enough seats remain, so concurrent bookings can't oversell. */
  takeSeats(id: number, seats: number): boolean {
    return this.db.prepare('UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?')
      .run(seats, id, seats).changes === 1;
  }
}
