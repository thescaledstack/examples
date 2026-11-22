// S4: why Postgres falls over without a pooler. Three ways to serve the same burst of requests.
// Postgres is started with the default max_connections = 100.
import pg from 'pg';
import { PG, BOUNCER, runLoad } from './lib.mjs';

const TOTAL = Number(process.env.TOTAL ?? 600);
const CONC = Number(process.env.CONC ?? 200);
const INSTANCES = 10; // pretend we run 10 app instances, each with its own pool of 20
const QUERY = 'select pg_sleep(0.02)'; // a ~20 ms query

async function peakConnections(run) {
  const mon = new pg.Client(PG); await mon.connect();
  let peak = 0, stop = false;
  const poll = (async () => { while (!stop) { const r = await mon.query("select count(*)::int n from pg_stat_activity where backend_type='client backend' and pid <> pg_backend_pid()"); peak = Math.max(peak, r.rows[0].n); await new Promise((r) => setTimeout(r, 20)); } })();
  const result = await run();
  stop = true; await poll; await mon.end();
  return { ...result, peakServerConnections: peak };
}

const naive = () => runLoad({ total: TOTAL, concurrency: CONC, task: async () => {
  const c = new pg.Client(PG); await c.connect();
  try { await c.query(QUERY); } finally { await c.end().catch(() => {}); }
} });

const pooled = (url) => async () => {
  const pools = Array.from({ length: INSTANCES }, () => new pg.Pool({ connectionString: url, max: 20 }));
  pools.forEach((p) => p.on('error', () => {}));
  const r = await runLoad({ total: TOTAL, concurrency: CONC, task: (i) => pools[i % INSTANCES].query(QUERY) });
  await Promise.all(pools.map((p) => p.end()));
  return r;
};

const scenarios = [
  ['1. new connection per request, straight to Postgres', naive],
  [`2. ${INSTANCES} instances x Pool(max 20), straight to Postgres`, pooled(PG)],
  [`3. same ${INSTANCES} x Pool(max 20), through PgBouncer`, pooled(BOUNCER)],
];
console.log(`burst: ${TOTAL} requests, ${CONC} in flight, query = ${QUERY}\n`);
for (const [name, fn] of scenarios) {
  const r = await peakConnections(fn);
  console.log(name); console.log(JSON.stringify(r)); console.log();
}
