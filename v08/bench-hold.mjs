// M4: a slow external call (100 ms) inside a transaction vs after it. Pool of 10, 100 concurrent clients, 6 s, 3 runs.
import { newPool, median, closedLoop, sleep, FAST_QUERY } from "./lib.mjs";

const id = () => 1 + Math.floor(Math.random() * 100000);
const variants = {
  "slow call INSIDE the transaction": async (pool) => { const c = await pool.connect(); try { await c.query("begin"); await c.query(FAST_QUERY, [id()]); await sleep(100); await c.query("commit"); } finally { c.release(); } },
  "slow call AFTER releasing the connection": async (pool) => { await pool.query(FAST_QUERY, [id()]); await sleep(100); },
};
console.log("pool max 10, 100 clients, each request = 1 fast query + a 100 ms external call; median of 3 runs");
console.log("variant | req/s | p50 ms | p99 ms");
for (const [name, fn] of Object.entries(variants)) {
  const runs = [];
  for (let r = 0; r < 3; r++) { const pool = newPool(10); await pool.query("select 1"); runs.push(await closedLoop({ workers: 100, seconds: 6, fn: () => fn(pool) })); await pool.end(); }
  console.log(`${name} | ${Math.round(median(runs.map((x) => x.rps)))} | ${median(runs.map((x) => x.p50)).toFixed(0)} | ${median(runs.map((x) => x.p99)).toFixed(0)}`);
}
