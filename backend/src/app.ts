import cors from 'cors';
import express from 'express';
import { Db } from './db/connection';
import { BookingRepository } from './modules/bookings/booking.repository';
import { bookingRoutes } from './modules/bookings/booking.routes';
import { BookingService } from './modules/bookings/booking.service';
import { authRoutes } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { UserRepository } from './modules/auth/user.repository';
import { EventRepository } from './modules/events/event.repository';
import { eventRoutes } from './modules/events/event.routes';
import { EventService } from './modules/events/event.service';
import { authenticate, errorHandler } from './shared/middleware';

export interface AppDeps { db: Db; jwtSecret: string }

/** Composition root: wires repositories → services → routes. Kept free of listen() so tests can use it. */
export function createApp({ db, jwtSecret }: AppDeps) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const authService = new AuthService(new UserRepository(db), jwtSecret);
  app.use('/api/auth', authRoutes(authService));

  const requireAuth = authenticate(jwtSecret);
  const eventRepository = new EventRepository(db);
  const bookingService = new BookingService(db, new BookingRepository(db), eventRepository);
  const booking = bookingRoutes(bookingService, requireAuth);
  app.use('/api/events', booking.onEvents);
  app.use('/api/bookings', booking.onBookings);
  app.use('/api/events', eventRoutes(new EventService(eventRepository), requireAuth));

  app.use(errorHandler);
  return app;
}
