// L5 / main benchmark: same endpoint with and without a Redis cache (autocannon, 10 s, 50 connections).
import autocannon from 'autocannon';
import { server } from './server.mjs';
import { pool, redis, machine } from './lib.mjs';

await new Promise((r) => server.listen(3050, r));
console.log(await machine());
const run = (path) => autocannon({ url: `http://localhost:3050${path}`, connections: 50, duration: 10 });
const row = (name, r) => console.log(`${name.padEnd(10)} req/s ${String(Math.round(r.requests.average)).padStart(7)}   p50 ${String(r.latency.p50).padStart(5)} ms   p99 ${String(r.latency.p99).padStart(5)} ms   non-2xx ${r.non2xx}`);

await redis.del('stats');
await run('/nocache'); // warm Postgres (shared buffers) so neither side pays for a cold database
for (const [n, p] of [['no cache', '/nocache'], ['cached', '/cached'], ['no cache', '/nocache'], ['cached', '/cached']]) { await redis.del('stats'); row(n, await run(p)); }
server.close(); await pool.end(); await redis.quit();
