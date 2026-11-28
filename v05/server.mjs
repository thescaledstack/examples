// Minimal API: one expensive endpoint (revenue by customer bucket over 2M orders) served four ways.
import http from 'node:http';
import { pool, redis } from './lib.mjs';

export let dbQueries = 0;
export const resetCounter = () => { dbQueries = 0; };

const loadStats = async () => {
  dbQueries++;
  const { rows } = await pool.query(`select customer_id % 50 as bucket, count(*)::int as orders, round(sum(amount))::int as revenue from orders group by 1 order by 1`);
  return rows;
};

// cache-aside: look in Redis, on a miss load from Postgres and store with a TTL
export async function cacheAside(key, ttlSeconds, load) {
  const hit = await redis.get(key);
  if (hit) return JSON.parse(hit);
  const value = await load();
  await redis.set(key, JSON.stringify(value), { EX: ttlSeconds });
  return value;
}

// single-flight: concurrent misses in THIS process share one load() call
const inflight = new Map();
const single = (key, load) => {
  if (!inflight.has(key)) inflight.set(key, load().finally(() => inflight.delete(key)));
  return inflight.get(key);
};

export const routes = {
  '/nocache': () => loadStats(),
  '/cached': () => cacheAside('stats', 60, loadStats),
  '/naive': () => cacheAside('stats', 60, loadStats),
  '/safe': () => cacheAside('stats', 60, () => single('stats', loadStats)),
};

export const server = http.createServer(async (req, res) => {
  const h = routes[req.url];
  if (!h) { res.statusCode = 404; return res.end(); }
  try { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(await h())); }
  catch (e) { res.statusCode = 500; res.end(String(e)); }
});
