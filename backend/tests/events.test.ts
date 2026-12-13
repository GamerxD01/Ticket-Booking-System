import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { setup, adminToken, tokenFor } from './helpers';

const future = (days: number) => new Date(Date.now() + days * 864e5).toISOString();
const event = (over: Record<string, unknown> = {}) => ({
  code: 'ROCK-01', name: 'Rock Night', venue: 'Lucknow Arena', category: 'concert',
  startsAt: future(10), price: 499.5, seats: 100, ...over,
});

let ctx: ReturnType<typeof setup>;
let admin: string;
let user: string;
beforeEach(async () => {
  ctx = setup();
  admin = await adminToken(ctx);
  user = await tokenFor(ctx.app);
});
const create = (body = event()) =>
  request(ctx.app).post('/api/events').set('Authorization', `Bearer ${admin}`).send(body);

describe('POST /api/events', () => {
  it('lets an admin create an event', async () => {
    const res = await create();
    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({ code: 'ROCK-01', price: 499.5, seats: 100 });
  });
  it('requires a token (401) and admin role (403)', async () => {
    expect((await request(ctx.app).post('/api/events').send(event())).status).toBe(401);
    const res = await request(ctx.app).post('/api/events').set('Authorization', `Bearer ${user}`).send(event());
    expect(res.status).toBe(403);
  });
  it('rejects a duplicate event code with 409', async () => {
    await create();
    const res = await create(event({ name: 'Other' }));
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/code/i);
  });
  it('rejects an unknown category with 400', async () => {
    expect((await create(event({ category: 'party' }))).status).toBe(400);
  });
});

describe('GET /api/events', () => {
  it('lists only upcoming events, soonest first', async () => {
    await create(event({ code: 'LATER', startsAt: future(20) }));
    await create(event({ code: 'SOON', startsAt: future(2) }));
    await create(event({ code: 'PAST', startsAt: future(-1) }));
    const res = await request(ctx.app).get('/api/events').set('Authorization', `Bearer ${user}`);
    expect(res.body.events.map((e: { code: string }) => e.code)).toEqual(['SOON', 'LATER']);
  });
});

describe('GET /api/events/search', () => {
  beforeEach(async () => {
    await create(event({ code: 'A', name: 'Jazz Evening', venue: 'Delhi Hall', category: 'concert', price: 300, startsAt: future(3) }));
    await create(event({ code: 'B', name: 'Tech Summit', venue: 'Lucknow Expo', category: 'conference', price: 1500, startsAt: future(30) }));
  });
  const search = (q: string) =>
    request(ctx.app).get(`/api/events/search?${q}`).set('Authorization', `Bearer ${user}`)
      .then((r) => r.body.events.map((e: { code: string }) => e.code));

  it('filters by name, venue and category', async () => {
    expect(await search('name=jazz')).toEqual(['A']);
    expect(await search('venue=lucknow')).toEqual(['B']);
    expect(await search('category=conference')).toEqual(['B']);
  });
  it('filters by price and date range', async () => {
    expect(await search('minPrice=1000')).toEqual(['B']);
    expect(await search('maxPrice=500')).toEqual(['A']);
    expect(await search(`to=${encodeURIComponent(future(10))}`)).toEqual(['A']);
  });
});

describe('PUT /api/events/:id and DELETE /api/events/:id', () => {
  it('updates an event', async () => {
    const id = (await create()).body.event.id;
    const res = await request(ctx.app).put(`/api/events/${id}`).set('Authorization', `Bearer ${admin}`).send({ name: 'Renamed' });
    expect(res.status).toBe(200);
    expect(res.body.event.name).toBe('Renamed');
  });
  it('rejects updating to another event code with 409', async () => {
    await create(event({ code: 'TAKEN' }));
    const id = (await create(event({ code: 'MINE' }))).body.event.id;
    const res = await request(ctx.app).put(`/api/events/${id}`).set('Authorization', `Bearer ${admin}`).send({ code: 'TAKEN' });
    expect(res.status).toBe(409);
  });
  it('deletes an event, then 404s', async () => {
    const id = (await create()).body.event.id;
    expect((await request(ctx.app).delete(`/api/events/${id}`).set('Authorization', `Bearer ${admin}`)).status).toBe(204);
    expect((await request(ctx.app).delete(`/api/events/${id}`).set('Authorization', `Bearer ${admin}`)).status).toBe(404);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('adds seats (admin only) and rejects non-positive numbers', async () => {
    const id = (await create()).body.event.id;
    const ok = await request(ctx.app).post(`/api/events/${id}/add-seats`).set('Authorization', `Bearer ${admin}`).send({ seats: 50 });
    expect(ok.body.event.seats).toBe(150);
    const bad = await request(ctx.app).post(`/api/events/${id}/add-seats`).set('Authorization', `Bearer ${admin}`).send({ seats: 0 });
    expect(bad.status).toBe(400);
  });
});
