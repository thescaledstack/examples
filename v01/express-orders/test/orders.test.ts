import request from 'supertest';
import { app } from '../src/app.js';

// The Express handler is hard to test in isolation: we must mock the DB and mailer modules.
vi.mock('../src/db.js', () => ({
  pool: { query: async (_sql: string, [userId, total]: [string, number]) => ({ rows: [{ id: '1', userId, total }] }) },
}));
vi.mock('../src/mailer.js', () => ({ mailer: { send: async () => {} } }));

it('GET /health', () => request(app).get('/health').expect(200));
it('201 on valid order', () =>
  request(app).post('/orders').send({ userId: 'u1', items: [{ price: 10, qty: 2 }] }).expect(201));
it('400 on invalid body', () => request(app).post('/orders').send({}).expect(400));
it('422 on over limit', () =>
  request(app).post('/orders').send({ userId: 'u1', items: [{ price: 20000, qty: 1 }] }).expect(422));
