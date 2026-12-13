import { RequestHandler, Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../../shared/middleware';
import { validate } from '../../shared/validate';
import { EventService } from './event.service';

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;
const isoDate = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'must be a valid date');

const eventSchema = z.object({
  code: z.string().trim().min(1),
  name: z.string().trim().min(1),
  venue: z.string().trim().min(1),
  category: z.enum(CATEGORIES),
  startsAt: isoDate,
  price: z.number().nonnegative(),
  seats: z.number().int().nonnegative(),
});
const searchSchema = z.object({
  name: z.string().optional(), venue: z.string().optional(), category: z.enum(CATEGORIES).optional(),
  from: isoDate.optional(), to: isoDate.optional(),
  minPrice: z.coerce.number().nonnegative().optional(), maxPrice: z.coerce.number().nonnegative().optional(),
});
const seatsSchema = z.object({ seats: z.number().int().positive() });
const idSchema = z.coerce.number().int().positive();

export function eventRoutes(events: EventService, auth: RequestHandler) {
  const router = Router();
  router.use(auth);
  const id = (raw: unknown) => validate(idSchema, raw);

  router.get('/', (_req, res) => { res.json({ events: events.search() }); });
  router.get('/search', (req, res) => { res.json({ events: events.search(validate(searchSchema, req.query)) }); });

  router.post('/', requireAdmin, (req, res) => {
    res.status(201).json({ event: events.create(validate(eventSchema, req.body)) });
  });
  router.put('/:id', requireAdmin, (req, res) => {
    res.json({ event: events.update(id(req.params.id), validate(eventSchema.partial(), req.body)) });
  });
  router.delete('/:id', requireAdmin, (req, res) => {
    events.remove(id(req.params.id));
    res.status(204).end();
  });
  router.post('/:id/add-seats', requireAdmin, (req, res) => {
    res.json({ event: events.addSeats(id(req.params.id), validate(seatsSchema, req.body).seats) });
  });
  return router;
}
