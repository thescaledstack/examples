// M2: pool size sweep. 64 concurrent clients run a CPU-bound query (a few ms inside Postgres) for 6 s per pool size, 3 runs.
import { newPool, median, closedLoop, CPU_QUERY } from "./lib.mjs";

const SIZES = [1, 2, 4, 8, 10, 16, 32, 64, 128], RUNS = 3, WORKERS = 64;
console.log(`node ${process.version}; 64 clients, query: ${CPU_QUERY}; median of ${RUNS} runs (6 s each)`);
console.log("pool size | req/s | p50 ms | p99 ms | errors");
for (const size of SIZES) {
  const runs = [];
  for (let r = 0; r < RUNS; r++) {
    const pool = newPool(size);
    await Promise.all(Array.from({ length: Math.min(size, 8) }, () => pool.query("select 1"))); // warm up
    runs.push(await closedLoop({ workers: WORKERS, seconds: 6, fn: () => pool.query(CPU_QUERY) }));
    await pool.end();
  }
  console.log(`${size} | ${Math.round(median(runs.map((x) => x.rps)))} | ${median(runs.map((x) => x.p50)).toFixed(1)} | ${median(runs.map((x) => x.p99)).toFixed(1)} | ${runs.reduce((s, x) => s + x.errors, 0)}   (runs: ${runs.map((x) => Math.round(x.rps)).join(", ")})`);
}
