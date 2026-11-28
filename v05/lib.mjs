import pg from 'pg';
import { createClient } from 'redis';

export const pool = new pg.Pool({ connectionString: 'postgresql://postgres:pw@localhost:55435/shop', max: 20 });
export const redis = await createClient({ url: 'redis://localhost:56379' }).connect();
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const pct = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.ceil((p / 100) * a.length) - 1)]; };
export const machine = async () => {
  const v = (await pool.query('show server_version')).rows[0].server_version;
  return `Node ${process.version}, Postgres ${v}, Redis ${(await redis.info('server')).match(/redis_version:(\S+)/)[1]} (both in Docker), loopback, ${process.arch}`;
};
