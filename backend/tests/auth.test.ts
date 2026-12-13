import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { setup, adminToken } from './helpers';

describe('POST /api/auth/register', () => {
  it('creates a user and never returns the password', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Asha', email: 'asha@test.com', password: 'secret123' });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Asha', email: 'asha@test.com', role: 'user' });
    expect(res.body.user.password_hash).toBeUndefined();
  });

  it('ignores a role sent by the client', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Eve', email: 'eve@test.com', password: 'secret123', role: 'admin' });
    expect(res.body.user.role).toBe('user');
  });

  it('rejects a duplicate email with 409', async () => {
    const { app } = setup();
    const body = { name: 'A', email: 'dup@test.com', password: 'secret123' };
    await request(app).post('/api/auth/register').send(body);
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(409);
  });

  it('rejects invalid input with 400', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/auth/register').send({ email: 'nope', password: '1' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
});

describe('POST /api/auth/login', () => {
  it('returns a JWT for valid credentials', async () => {
    const { app } = setup();
    await request(app).post('/api/auth/register').send({ name: 'A', email: 'a@test.com', password: 'secret123' });
    const res = await request(app).post('/api/auth/login').send({ email: 'a@test.com', password: 'secret123' });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
  });

  it('rejects a wrong password with 401', async () => {
    const { app } = setup();
    await request(app).post('/api/auth/register').send({ name: 'A', email: 'a@test.com', password: 'secret123' });
    const res = await request(app).post('/api/auth/login').send({ email: 'a@test.com', password: 'wrong999' });
    expect(res.status).toBe(401);
  });

  it('logs in a seeded admin with the admin role', async () => {
    const ctx = setup();
    const token = await adminToken(ctx);
    expect(token).toBeTruthy();
  });
});
