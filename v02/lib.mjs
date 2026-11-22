// Shared helpers for the v02 demos. Everything is configurable by env so the same scripts run on any machine.
export const PG = process.env.PG_URL ?? 'postgres://postgres@127.0.0.1:5433/v02';
export const BOUNCER = process.env.BOUNCER_URL ?? 'postgres://postgres@127.0.0.1:6432/v02';
export const MONGO = process.env.MONGO_URL ?? 'mongodb://127.0.0.1:27017/?replicaSet=rs0&directConnection=true';

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];

/** Run `total` tasks with at most `concurrency` in flight. Returns throughput, latency percentiles and error counts. */
export async function runLoad({ total, concurrency, task }) {
  const lat = [];
  const errors = new Map();
  let next = 0;
  const t0 = performance.now();
  const worker = async () => {
    while (next < total) {
      const i = next++;
      const s = performance.now();
      try {
        await task(i);
        lat.push(performance.now() - s);
      } catch (e) {
        const k = String(e.message ?? e).slice(0, 70);
        errors.set(k, (errors.get(k) ?? 0) + 1);
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  const secs = (performance.now() - t0) / 1000;
  lat.sort((a, b) => a - b);
  return {
    ok: lat.length,
    failed: total - lat.length,
    errors: Object.fromEntries(errors),
    perSec: Math.round(lat.length / secs),
    p50: lat.length ? +pct(lat, 0.5).toFixed(1) : null,
    p99: lat.length ? +pct(lat, 0.99).toFixed(1) : null,
    seconds: +secs.toFixed(2),
  };
}

export const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
