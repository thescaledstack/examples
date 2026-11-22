// S6: what a GiST index is for. Range overlap queries and "no double booking" constraints.
import pg from 'pg';
import { PG, median } from './lib.mjs';

const ROWS = Number(process.env.ROWS ?? 1_000_000);
const c = new pg.Client(PG); await c.connect();
const q = (sql, p) => c.query(sql, p).then((r) => r.rows);

await q('create extension if not exists btree_gist');
await q('drop table if exists bookings, bookings_safe');
await q(`create table bookings (
  id bigserial primary key, room_id int not null,
  starts_at timestamptz not null, ends_at timestamptz not null,
  during tstzrange generated always as (tstzrange(starts_at, ends_at)) stored)`);
// ROWS random 1-4 hour bookings spread over two years, 1000 rooms (overlaps across rooms are normal here)
await q(`insert into bookings (room_id, starts_at, ends_at)
  select (random()*999)::int, s, s + (1 + (random()*3)::int) * interval '1 hour'
  from (select timestamptz '2027-01-01' + random() * interval '730 days' s from generate_series(1, $1)) t`, [ROWS]);
await q('analyze bookings');

// 30 random 1-hour windows, executed with EXPLAIN ANALYZE so we measure server time (no network, no JSON)
const windows = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2027, 0, 1) + ((i * 7919) % 700) * 86400000 + (i % 24) * 3600000).toISOString());
const OVERLAP = "during && tstzrange($1::timestamptz, $1::timestamptz + interval '1 hour')";
const OVERLAP_BTREE = "starts_at < $1::timestamptz + interval '1 hour' and ends_at > $1::timestamptz"; // same meaning, written for a B-tree
async function bench(label, where) {
  const times = []; let plan = '';
  for (const w of windows) {
    const r = await q(`explain (analyze, format json) select id, room_id, starts_at from bookings where ${where}`, [w]);
    const p = r[0]['QUERY PLAN'][0]; times.push(p['Execution Time']);
    plan = JSON.stringify(p.Plan).match(/"Node Type":"([^"]+)"/g).map((s) => s.slice(13, -1)).join(' > ');
  }
  const cnt = (await q(`select count(*)::int n from bookings where ${where}`, [windows[0]]))[0].n;
  console.log(`${label.padEnd(34)} median ${median(times).toFixed(2).padStart(8)} ms   plan: ${plan}   (first window returns ${cnt} rows)`);
}
console.log(`${ROWS.toLocaleString()} bookings, 30 one-hour windows\n`);
await bench('no index (seq scan)', OVERLAP);
await q('create index bookings_start_end on bookings (starts_at, ends_at)');
await q('analyze bookings'); await bench('B-tree on (starts_at, ends_at)', OVERLAP_BTREE);
await q('drop index bookings_start_end');
await q('create index bookings_during_gist on bookings using gist (during)');
await q('analyze bookings'); await bench('GiST on during', OVERLAP);
const [sz] = await q(`select pg_size_pretty(pg_relation_size('bookings_during_gist')) gist, pg_size_pretty(pg_relation_size('bookings')) heap`);
console.log(`\nGiST index size ${sz.gist}, table size ${sz.heap}`);

// Part 2: a GiST exclusion constraint makes double booking impossible, even under concurrency
await q(`create table bookings_safe (id bigserial primary key, room_id int not null, during tstzrange not null,
  exclude using gist (room_id with =, during with &&))`);
await q(`insert into bookings_safe (room_id, during) values (1, '[2027-03-01 10:00, 2027-03-01 11:00)')`);
for (const [label, range] of [['overlaps 10:30-11:30', '[2027-03-01 10:30, 2027-03-01 11:30)'], ['touches 11:00-12:00 (half-open)', '[2027-03-01 11:00, 2027-03-01 12:00)']]) {
  try { await q('insert into bookings_safe (room_id, during) values (1, $1)', [range]); console.log(`insert ${label}: OK`); }
  catch (e) { console.log(`insert ${label}: REJECTED  ${e.message}`); }
}
await c.end();
