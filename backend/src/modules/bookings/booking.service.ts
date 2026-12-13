import { Db } from '../../db/connection';
import { AppError, badRequest, conflict, notFound } from '../../shared/errors';
import { EventRepository } from '../events/event.repository';
import { BookingRepository, BookingRow, BookingWithEvent } from './booking.repository';

const toDto = (b: BookingRow) => ({
  id: b.id, eventId: b.event_id, tickets: b.tickets,
  unitPrice: b.unit_price_cents / 100, totalPrice: b.total_price_cents / 100,
  status: b.status, bookedAt: b.booked_at, cancelledAt: b.cancelled_at,
});
const toDtoWithEvent = (b: BookingWithEvent) => ({
  ...toDto(b),
  event: { id: b.event_id, code: b.event_code, name: b.event_name, venue: b.event_venue, startsAt: b.event_starts_at },
});

export class BookingService {
  constructor(
    private readonly db: Db,
    private readonly bookings: BookingRepository,
    private readonly events: EventRepository,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  private hasStarted(startsAt: string) {
    return new Date(startsAt) <= this.clock();
  }

  /** Runs in one transaction: seat decrement and booking insert succeed or fail together. */
  book(userId: number, eventId: number, tickets: number) {
    return this.db.transaction(() => {
      const event = this.events.findById(eventId);
      if (!event) throw notFound('Event not found');
      if (this.hasStarted(event.starts_at)) throw badRequest('This event has already started and can no longer be booked');
      if (!this.events.takeSeats(eventId, tickets)) {
        throw badRequest(`Only ${event.seats_available} seats available`);
      }
      return toDto(this.bookings.create({
        user_id: userId, event_id: eventId, tickets,
        unit_price_cents: event.price_cents,
        total_price_cents: event.price_cents * tickets,
        status: 'confirmed', booked_at: this.clock().toISOString(),
      }));
    })();
  }

  mine(userId: number) {
    return this.bookings.forUser(userId).map(toDtoWithEvent);
  }

  cancel(userId: number, bookingId: number) {
    return this.db.transaction(() => {
      const booking = this.bookings.findById(bookingId);
      if (!booking) throw notFound('Booking not found');
      if (booking.user_id !== userId) throw new AppError(403, 'You can only cancel your own bookings');
      if (booking.status === 'cancelled') throw conflict('This booking is already cancelled');
      const event = this.events.findById(booking.event_id)!;
      if (this.hasStarted(event.starts_at)) throw badRequest('The event has started; this booking can no longer be cancelled');
      this.events.addSeats(event.id, booking.tickets);
      return toDto(this.bookings.markCancelled(bookingId, this.clock().toISOString()));
    })();
  }
}
