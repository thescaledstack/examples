// M3: Little's Law check. Requests arrive at a fixed rate (open loop); each holds a connection ~10 ms (pg_sleep(0.01)).
// Connections needed ~ rate x hold time = 400/s x 0.011 s ~ 4.4. Does a pool of 4 fall behind and a pool of 6 keep up?
import { newPool, median, pct, sleep } from "./lib.mjs";

const RATE = 400, SECONDS = 8, SIZES = [2, 3, 4, 5, 6, 8], RUNS = 3;
console.log(`open loop ${RATE} req/s for ${SECONDS} s, query: select pg_sleep(0.01); median of ${RUNS} runs`);
console.log("pool size | completed/s | p50 ms | p99 ms | max queued in pool");
for (const size of SIZES) {
  const runs = [];
  for (let r = 0; r < RUNS; r++) {
    const pool = newPool(size); await pool.query("select 1");
    const lat = []; let maxWait = 0, inflight = 0; const t0 = performance.now(); const gap = 1000 / RATE; let n = 0;
    while (performance.now() - t0 < SECONDS * 1000) {
      const due = t0 + n * gap; const now = performance.now(); if (due > now) await sleep(due - now); n++;
      const s = performance.now(); inflight++;
      pool.query("select pg_sleep(0.01)").then(() => { lat.push(performance.now() - s); inflight--; });
      maxWait = Math.max(maxWait, pool.waitingCount);
    }
    while (inflight > 0) await sleep(20); // drain so late completions count in latency
    runs.push({ done: lat.length / SECONDS, p50: median(lat), p99: pct(lat, 99), maxWait });
    await pool.end();
  }
  console.log(`${size} | ${Math.round(median(runs.map((x) => x.done)))} | ${median(runs.map((x) => x.p50)).toFixed(1)} | ${median(runs.map((x) => x.p99)).toFixed(1)} | ${median(runs.map((x) => x.maxWait))}`);
}
