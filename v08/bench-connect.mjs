// M1: what does a connection cost? Query via a brand-new connection each time vs a pooled connection.
import pg from "pg";
import { URL, newPool, median, pct, closedLoop, FAST_QUERY } from "./lib.mjs";

const oneShot = async () => { const c = new pg.Client({ connectionString: URL }); await c.connect(); try { await c.query(FAST_QUERY, [1 + Math.floor(Math.random() * 100000)]); } finally { await c.end(); } };
const pool = newPool(10);
const pooled = () => pool.query(FAST_QUERY, [1 + Math.floor(Math.random() * 100000)]);
await pooled();
console.log(`node ${process.version} ${process.platform}/${process.arch}; Postgres 18 in Docker on loopback, query: primary-key lookup`);
console.log("variant | sequential p50 ms | sequential p99 ms | 32 workers req/s | 32 workers p99 ms");
for (const [name, fn] of [["new connection per request", oneShot], ["pooled (max 10)", pooled]]) {
  const t = []; for (let i = 0; i < 400; i++) { const s = performance.now(); await fn(); t.push(performance.now() - s); }
  const c = await closedLoop({ workers: 32, seconds: 5, fn });
  console.log(`${name} | ${median(t).toFixed(2)} | ${pct(t, 99).toFixed(2)} | ${Math.round(c.rps)} | ${c.p99.toFixed(1)}`);
}
await pool.end();
