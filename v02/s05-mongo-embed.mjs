// S5: embedding vs referencing in MongoDB. Same data, two shapes, then the 16 MiB document limit.
import { MongoClient } from 'mongodb';
import { MONGO, runLoad, median } from './lib.mjs';

const ORDERS = Number(process.env.ORDERS ?? 50_000);
const ITEMS = 20;
const READS = Number(process.env.READS ?? 20_000);
const client = new MongoClient(MONGO); await client.connect();
const db = client.db('v02_s05');
await db.dropDatabase();
const embedded = db.collection('orders_embedded'), orders = db.collection('orders_ref'), items = db.collection('order_items');

// seed: 50,000 orders x 20 line items
const mkItems = (o) => Array.from({ length: ITEMS }, (_, i) => ({ sku: `SKU-${(o * 7 + i) % 5000}`, qty: 1 + (i % 3), priceCents: 500 + i * 25 }));
for (let o = 0; o < ORDERS; o += 5000) {
  const ids = Array.from({ length: Math.min(5000, ORDERS - o) }, (_, k) => o + k);
  await embedded.insertMany(ids.map((id) => ({ _id: id, userId: id % 1000, items: mkItems(id) })), { ordered: false });
  await orders.insertMany(ids.map((id) => ({ _id: id, userId: id % 1000 })), { ordered: false });
  await items.insertMany(ids.flatMap((id) => mkItems(id).map((it) => ({ orderId: id, ...it }))), { ordered: false });
}
await items.createIndex({ orderId: 1 });

const pick = () => Math.floor(Math.random() * ORDERS);
const shapes = {
  'embedded: 1 query (findOne)': () => embedded.findOne({ _id: pick() }),
  'referenced: 2 queries (order + items)': async () => { const id = pick(); const [o, its] = await Promise.all([orders.findOne({ _id: id }), items.find({ orderId: id }).toArray()]); return { ...o, items: its }; },
  'referenced: 1 query ($lookup)': () => orders.aggregate([{ $match: { _id: pick() } }, { $lookup: { from: 'order_items', localField: '_id', foreignField: 'orderId', as: 'items' } }]).toArray(),
};
console.log(`${ORDERS.toLocaleString()} orders x ${ITEMS} items. ${READS.toLocaleString()} reads by _id, 50 in flight, 3 runs (median)\n`);
for (const [name, fn] of Object.entries(shapes)) {
  await runLoad({ total: 2000, concurrency: 50, task: fn }); // warmup
  const runs = []; for (let i = 0; i < 3; i++) runs.push(await runLoad({ total: READS, concurrency: 50, task: fn }));
  console.log(`${name.padEnd(40)} ${String(median(runs.map((r) => r.perSec))).padStart(6)} reads/s   p99 ${median(runs.map((r) => r.p99))} ms`);
}

// the limit: one order that keeps growing inside a single document
const { maxBsonObjectSize } = await db.command({ hello: 1 });
console.log(`\nserver maxBsonObjectSize: ${maxBsonObjectSize.toLocaleString()} bytes (16 MiB)`);
const big = db.collection('big');
await big.insertOne({ _id: 1, comments: [] });
const comment = { by: 'user-1', text: 'x'.repeat(100) };
let pushed = 0;
try {
  for (;;) { await big.updateOne({ _id: 1 }, { $push: { comments: { $each: Array.from({ length: 10_000 }, () => comment) } } }); pushed += 10_000; }
} catch (e) { console.log(`appending comments to ONE document: stopped after ${pushed.toLocaleString()} comments\n  server error: ${e.message.slice(0, 140)}`); }
await client.close();
