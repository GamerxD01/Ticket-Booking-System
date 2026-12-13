import { RequestHandler, Router } from 'express';
import { z } from 'zod';
import { AuthedRequest } from '../../shared/middleware';
import { validate } from '../../shared/validate';
import { BookingService } from './booking.service';

// z.number().int() rejects strings, decimals and null, so "2", 1.5 and null all fail with 400.
const bookSchema = z.object({ tickets: z.number({ message: 'tickets must be a whole number' }).int('tickets must be a whole number').min(1, 'tickets must be at least 1') });
const idSchema = z.coerce.number().int().positive();

/** Booking endpoints live under two prefixes: /api/events/:id/book and /api/bookings/*. */
export function bookingRoutes(bookings: BookingService, auth: RequestHandler) {
  const onEvents = Router();
  onEvents.post('/:id/book', auth, (req: AuthedRequest, res) => {
    const { tickets } = validate(bookSchema, req.body);
    res.status(201).json({ booking: bookings.book(req.user!.id, validate(idSchema, req.params.id), tickets) });
  });

  const onBookings = Router();
  onBookings.use(auth);
  onBookings.get('/me', (req: AuthedRequest, res) => { res.json({ bookings: bookings.mine(req.user!.id) }); });
  onBookings.post('/:id/cancel', (req: AuthedRequest, res) => {
    res.json({ booking: bookings.cancel(req.user!.id, validate(idSchema, req.params.id)) });
  });
  return { onEvents, onBookings };
}
