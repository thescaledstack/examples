import express from 'express';
import { pool } from './db.js';
import { mailer } from './mailer.js';

export const app = express();
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

// Everything in the route: HTTP, rule, DB, side effect.
app.post('/orders', async (req, res) => {
  const { userId, items } = req.body ?? {};
  if (!userId || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'invalid order' });
  }
  const total = items.reduce((s: number, i: { price: number; qty: number }) => s + i.price * i.qty, 0);
  if (total > 10_000) return res.status(422).json({ error: 'over limit' }); // business rule
  const { rows } = await pool.query(
    'insert into orders (user_id, total) values ($1, $2) returning id::text, user_id as "userId", total::float8 as total',
    [userId, total],
  );
  await mailer.send(userId, `Order ${rows[0].id} placed`);
  res.status(201).json(rows[0]); // Express 5 forwards rejected async handlers to the error handler
});
