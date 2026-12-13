import { EventRow } from './event.repository';

export const toCents = (rupees: number) => Math.round(rupees * 100);

/** Shape exposed by the API: camelCase, price in rupees. */
export const toEventDto = (e: EventRow) => ({
  id: e.id, code: e.code, name: e.name, venue: e.venue, category: e.category,
  startsAt: e.starts_at, price: e.price_cents / 100, seats: e.seats_available,
});
