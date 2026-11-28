// S13 / L5: cold cache, 200 concurrent requests. How many times does Postgres run the expensive query?
// The route handlers are called in-process: opening 200 simultaneous HTTP connections tripped ECONNRESET on this machine.
import * as srv from './server.mjs';
import { pool, redis, pct, machine } from './lib.mjs';

console.log(await machine());
const N = 200;
for (const path of ['/naive', '/safe', '/naive', '/safe']) {
  await redis.del('stats'); srv.resetCounter();
  const t0 = performance.now(); const lat = [];
  await Promise.all(Array.from({ length: N }, async () => { const s = performance.now(); await srv.routes[path](); lat.push(performance.now() - s); }));
  console.log(`${path.padEnd(7)} ${N} concurrent requests, cold key: DB queries ${srv.dbQueries}, slowest ${Math.round(Math.max(...lat))} ms, p50 ${Math.round(pct(lat, 50))} ms, total ${Math.round(performance.now() - t0)} ms`);
}
await pool.end(); await redis.quit();
