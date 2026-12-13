import request from 'supertest';
import { createApp } from '../src/app';
import { createDb } from '../src/db/connection';
import { createAdmin } from '../src/db/seed';

/** Builds a fresh app on an isolated SQLite database for every test. */
export function setup() {
  const db = createDb(':memory:');
  const app = createApp({ db, jwtSecret: 'test-secret' });
  return { db, app };
}

export async function tokenFor(app: ReturnType<typeof setup>['app'], email = 'user@test.com') {
  await request(app).post('/api/auth/register').send({ name: 'User', email, password: 'secret123' });
  const res = await request(app).post('/api/auth/login').send({ email, password: 'secret123' });
  return res.body.token as string;
}

export async function adminToken(ctx: ReturnType<typeof setup>) {
  await createAdmin(ctx.db, 'admin@test.com', 'admin123');
  const res = await request(ctx.app).post('/api/auth/login').send({ email: 'admin@test.com', password: 'admin123' });
  return res.body.token as string;
}
