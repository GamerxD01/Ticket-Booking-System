import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { setup, adminToken, tokenFor } from './helpers';

const future = (days: number) => new Date(Date.now() + days * 864e5).toISOString();

let ctx: ReturnType<typeof setup>;
let admin: string;
let alice: string;
let eventId: number;

const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
const createEvent = async (over: Record<string, unknown> = {}) =>
  (await request(ctx.app).post('/api/events').set(auth(admin)).send({
    code: `E${Math.random()}`, name: 'Show', venue: 'Hall', category: 'theatre',
    startsAt: future(5), price: 250, seats: 10, ...over,
  })).body.event.id as number;
const seatsOf = async (id: number) =>
  (await request(ctx.app).get('/api/events').set(auth(alice))).body.events.find((e: { id: number }) => e.id === id).seats;
const book = (id: number, tickets: unknown, token = alice) =>
  request(ctx.app).post(`/api/events/${id}/book`).set(auth(token)).send({ tickets });

beforeEach(async () => {
  ctx = setup();
  admin = await adminToken(ctx);
  alice = await tokenFor(ctx.app, 'alice@test.com');
  eventId = await createEvent();
});

describe('POST /api/events/:id/book', () => {
  it('books tickets, stores the total price and reduces seats', async () => {
    const res = await book(eventId, 3);
    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({ tickets: 3, totalPrice: 750, status: 'confirmed' });
    expect(res.body.booking.bookedAt).toBeDefined();
    expect(await seatsOf(eventId)).toBe(7);
  });

  it.each([0, -1, 1.5, '2', null])('rejects invalid ticket count %s and leaves seats unchanged', async (tickets) => {
    expect((await book(eventId, tickets)).status).toBe(400);
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('rejects more tickets than seats available', async () => {
    const res = await book(eventId, 11);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/seats/i);
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('rejects booking an event that has already started', async () => {
    const past = await createEvent({ startsAt: future(-1) });
    expect((await book(past, 1)).status).toBe(400);
  });

  it('keeps the price paid even if the event price changes later', async () => {
    await book(eventId, 2);
    await request(ctx.app).put(`/api/events/${eventId}`).set(auth(admin)).send({ price: 999 });
    const mine = await request(ctx.app).get('/api/bookings/me').set(auth(alice));
    expect(mine.body.bookings[0].totalPrice).toBe(500);
  });

  it('returns 404 for an unknown event', async () => {
    expect((await book(9999, 1)).status).toBe(404);
  });
});

describe('GET /api/bookings/me', () => {
  it('returns only the logged-in user\'s bookings with event details', async () => {
    const bob = await tokenFor(ctx.app, 'bob@test.com');
    await book(eventId, 1);
    await book(eventId, 2, bob);
    const res = await request(ctx.app).get('/api/bookings/me').set(auth(alice));
    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].event.name).toBe('Show');
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels a booking and returns the seats', async () => {
    const id = (await book(eventId, 4)).body.booking.id;
    const res = await request(ctx.app).post(`/api/bookings/${id}/cancel`).set(auth(alice));
    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe('cancelled');
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('cannot be cancelled twice', async () => {
    const id = (await book(eventId, 4)).body.booking.id;
    await request(ctx.app).post(`/api/bookings/${id}/cancel`).set(auth(alice));
    const res = await request(ctx.app).post(`/api/bookings/${id}/cancel`).set(auth(alice));
    expect(res.status).toBe(409);
    expect(await seatsOf(eventId)).toBe(10);
  });

  it('only the user who booked can cancel', async () => {
    const id = (await book(eventId, 1)).body.booking.id;
    const bob = await tokenFor(ctx.app, 'bob@test.com');
    expect((await request(ctx.app).post(`/api/bookings/${id}/cancel`).set(auth(bob))).status).toBe(403);
  });

  it('cannot cancel once the event has started', async () => {
    const id = (await book(eventId, 1)).body.booking.id;
    ctx.db.prepare('UPDATE events SET starts_at = ? WHERE id = ?').run(future(-1), eventId);
    expect((await request(ctx.app).post(`/api/bookings/${id}/cancel`).set(auth(alice))).status).toBe(400);
  });
});
