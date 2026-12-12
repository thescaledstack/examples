import pg from "pg";

export const URL = "postgresql://demo:demo_local_only@127.0.0.1:56438/pool";
export const newPool = (max) => new pg.Pool({ connectionString: URL, max, connectionTimeoutMillis: 30000 });
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
export const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };
export const CPU_QUERY = "select sum(g::bigint * g) from generate_series(1, 60000) g"; // CPU-bound inside Postgres, a few ms
export const FAST_QUERY = "select id, name, price_cents from items where id = $1";

/** Closed loop: `workers` concurrent loops call fn() back to back for `seconds`. Returns throughput and latency percentiles (ms). */
export async function closedLoop({ workers, seconds, fn }) {
  const lat = []; let errors = 0, stop = false;
  const t0 = performance.now();
  await Promise.all(Array.from({ length: workers }, async () => {
    while (!stop) {
      const s = performance.now();
      try { await fn(); lat.push(performance.now() - s); } catch { errors++; }
      if (performance.now() - t0 > seconds * 1000) stop = true;
    }
  }));
  const el = (performance.now() - t0) / 1000;
  return { rps: lat.length / el, p50: pct(lat, 50), p99: pct(lat, 99), errors };
}
