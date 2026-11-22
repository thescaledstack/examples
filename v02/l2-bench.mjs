// L2: PostgreSQL vs MongoDB on the same "orders" workload. Same machine, same Node process, pool size 20 each.
// Postgres: normalized (orders + order_items). MongoDB: one document per order with embedded items.
import pg from 'pg';
import { MongoClient } from 'mongodb';
import { PG, MONGO, runLoad, median } from './lib.mjs';

const ORDERS = Number(process.env.ORDERS ?? 200_000);
const OPS = Number(process.env.OPS ?? 20_000);
const CONC = 64, USERS = 5000, ITEMS = 5;
const pool = new pg.Pool({ connectionString: PG, max: 20 });
const mongo = new MongoClient(MONGO, { maxPoolSize: 20 }); await mongo.connect();
const mdb = mongo.db('v02_l2');
const rnd = (n) => Math.floor(Math.random() * n);
const ONLY_TRANSFERS = process.env.STAGE === 'transfers'; // skip seeding + read/insert workloads
const doc = (id, userId) => ({ _id: id, userId, status: 'paid', totalCents: 5000, createdAt: new Date(Date.now() - Math.random() * 90 * 864e5), items: Array.from({ length: ITEMS }, (_, i) => ({ sku: `SKU-${rnd(5000)}`, qty: 1 + (i % 3), priceCents: 1000 })) });

// ---------- setup ----------
if (!ONLY_TRANSFERS) {
await pool.query(`drop table if exists order_items, orders, accounts;
  create table orders (id bigserial primary key, user_id int not null, status text not null, total_cents int not null, created_at timestamptz not null default now());
  create table order_items (order_id bigint not null references orders(id), sku text not null, qty int not null, price_cents int not null);
  create table accounts (id int primary key, balance bigint not null check (balance >= 0));`);
await pool.query(`insert into orders (user_id, status, total_cents, created_at)
  select (random()*${USERS - 1})::int, 'paid', 5000, now() - random() * interval '90 days' from generate_series(1, ${ORDERS})`);
await pool.query(`insert into order_items select o.id, 'SKU-' || (random()*4999)::int, 1 + (random()*2)::int, 1000 from orders o, generate_series(1, ${ITEMS})`);
await pool.query('create index on order_items (order_id); create index on orders (user_id, created_at desc); analyze');
await mdb.dropDatabase();
const moSeed = mdb.collection('orders');
for (let o = 1; o <= ORDERS; o += 10_000) await moSeed.insertMany(Array.from({ length: Math.min(10_000, ORDERS - o + 1) }, (_, k) => doc(o + k, rnd(USERS))), { ordered: false });
await moSeed.createIndex({ userId: 1, createdAt: -1 });
}
await pool.query('create table if not exists accounts (id int primary key, balance bigint not null check (balance >= 0))');
const mo = mdb.collection('orders');
console.log(`${ORDERS.toLocaleString()} orders x ${ITEMS} items each, ${OPS.toLocaleString()} ops per run, ${CONC} in flight, pools of 20, 3 runs (median)\n`);

// ---------- workloads ----------
if (!ONLY_TRANSFERS) {
const report = async (name, pgTask, moTask) => {
  const out = {};
  for (const [db, task] of [['postgres', pgTask], ['mongodb', moTask]]) {
    await runLoad({ total: 2000, concurrency: CONC, task }); // warmup
    const runs = []; for (let i = 0; i < 3; i++) runs.push(await runLoad({ total: OPS, concurrency: CONC, task }));
    out[db] = { perSec: median(runs.map((r) => r.perSec)), p99: median(runs.map((r) => r.p99)), failed: runs.reduce((a, r) => a + r.failed, 0) };
  }
  console.log(name.padEnd(34), `postgres ${String(out.postgres.perSec).padStart(6)}/s p99 ${String(out.postgres.p99).padStart(5)} ms   |   mongodb ${String(out.mongodb.perSec).padStart(6)}/s p99 ${String(out.mongodb.p99).padStart(5)} ms`);
};

await report('read order + items by id',
  () => pool.query(`select o.id, o.user_id, o.status, o.total_cents, (select json_agg(i) from order_items i where i.order_id = o.id) items from orders o where o.id = $1`, [1 + rnd(ORDERS)]),
  () => mo.findOne({ _id: 1 + rnd(ORDERS) }));

await report('last 20 orders of a user (indexed)',
  () => pool.query('select id, total_cents, created_at from orders where user_id = $1 order by created_at desc limit 20', [rnd(USERS)]),
  () => mo.find({ userId: rnd(USERS) }, { projection: { totalCents: 1, createdAt: 1 } }).sort({ createdAt: -1 }).limit(20).toArray());

let nextId = ORDERS + 1;
await report('insert order with 5 items',
  () => pool.query(`with o as (insert into orders (user_id, status, total_cents) values ($1, 'paid', 5000) returning id)
    insert into order_items select o.id, 'SKU-' || $2::int, 1, 1000 from o, generate_series(1, ${ITEMS})`, [rnd(USERS), rnd(5000)]),
  () => mo.insertOne(doc(nextId++, rnd(USERS))));

}
// ---------- money transfers: do concurrent transactions keep the books balanced? ----------
async function transfers(ACCOUNTS) {
  const START = 1_000_000;
  await pool.query('truncate accounts'); await pool.query('insert into accounts select g, $1 from generate_series(1, $2) g', [START, ACCOUNTS]);
  const ac = mdb.collection('accounts'); await ac.deleteMany({});
  await ac.insertMany(Array.from({ length: ACCOUNTS }, (_, i) => ({ _id: i + 1, balance: START })));
  const pick = () => { const a = 1 + rnd(ACCOUNTS); let b = 1 + rnd(ACCOUNTS); while (b === a) b = 1 + rnd(ACCOUNTS); return [a, b, 1 + rnd(1000)]; };
  let pgRetries = 0, moRetries = 0;
  const pick0 = null;
  // Postgres, naive: update "from" first, then "to". Two transactions that cross over deadlock; Postgres detects it after deadlock_timeout (1 s).
  const pgTx = (ordered) => async () => {
    const [a, b, amt] = pick();
    const steps = [[a, -amt], [b, amt]]; if (ordered) steps.sort((x, y) => x[0] - y[0]); // fix: always lock rows in id order
    for (;;) {
      const c = await pool.connect();
      try {
        await c.query('begin');
        for (const [id, d] of steps) await c.query('update accounts set balance = balance + $2 where id = $1', [id, d]);
        await c.query('commit'); return;
      } catch (e) { await c.query('rollback').catch(() => {}); if (e.code === '40P01' || e.code === '40001') { pgRetries++; continue; } throw e; }
      finally { c.release(); }
    }
  };
  const moTask = async () => {
    const [a, b, amt] = pick(); const s = mongo.startSession();
    try { await s.withTransaction(async () => {
      moRetries++; // counts every attempt; subtract the successful ones later
      await ac.updateOne({ _id: a }, { $inc: { balance: -amt } }, { session: s });
      await ac.updateOne({ _id: b }, { $inc: { balance: amt } }, { session: s });
    }); } finally { await s.endSession(); }
  };
  const res = {}, extra = {};
  const variants = [['postgres, naive lock order', pgTx(false), ACCOUNTS === 10 ? 300 : 5000], ['postgres, rows locked in id order', pgTx(true), 5000], ['mongodb', moTask, 5000]];
  for (const [name, task, total] of variants) {
    pgRetries = 0; moRetries = 0;
    res[name] = await runLoad({ total, concurrency: CONC, task });
    extra[name] = name.startsWith('postgres') ? `deadlock retries ${pgRetries}` : `conflict retries ${moRetries - res[name].ok}`;
    const sum = name.startsWith('postgres')
      ? (await pool.query('select sum(balance)::bigint s from accounts')).rows[0].s
      : (await ac.aggregate([{ $group: { _id: null, s: { $sum: '$balance' } } }]).toArray())[0].s;
    extra[name] += `, failed ${res[name].failed}, total ${sum} (expected ${ACCOUNTS * START})`;
    // a variant is only valid if no money was created or lost
    if (String(sum) !== String(ACCOUNTS * START)) console.log('!! BOOKS DO NOT BALANCE for', name);
  }
  console.log(`\ntransfers between ${ACCOUNTS} accounts, ${CONC} in flight`);
  for (const [name] of variants) console.log(`  ${name.padEnd(34)} ${String(res[name].perSec).padStart(6)} tx/s  p99 ${String(res[name].p99).padStart(7)} ms  ${extra[name]}`);
}
await transfers(10);       // hot: everyone fights over 10 rows
await transfers(10_000);   // spread out: rare collisions
await pool.end(); await mongo.close();
