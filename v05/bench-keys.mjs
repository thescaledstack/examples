// S15: KEYS vs SCAN on 1,000,000 keys. A second thread sends PING every ~1 ms and records the worst wait.
import { Worker } from 'node:worker_threads';
import { redis, sleep, machine } from './lib.mjs';

const probeCode = `
const { parentPort } = require('node:worker_threads');
(async () => {
  const { createClient } = await import('redis');
  const c = await createClient({ url: 'redis://localhost:56379' }).connect();
  const lat = []; let run = true;
  parentPort.on('message', () => { run = false; });
  while (run) { const s = performance.now(); await c.ping(); lat.push(performance.now() - s); await new Promise((r) => setTimeout(r, 1)); }
  parentPort.postMessage(lat); await c.quit();
})();`;
const probe = async (work) => {
  const w = new Worker(probeCode, { eval: true });
  await sleep(500);
  const t0 = performance.now(); const out = await work(); const took = performance.now() - t0;
  await sleep(200);
  const lat = await new Promise((res) => { w.once('message', res); w.postMessage('stop'); });
  return { took, maxPing: Math.max(...lat), pings: lat.length, out };
};

console.log(await machine());
await redis.flushAll();
const N = 1_000_000;
for (let i = 0; i < N; i += 20000) await Promise.all(Array.from({ length: 20000 }, (_, k) => redis.set(`user:${i + k}`, 'x')));
console.log('keys loaded:', await redis.dbSize());
for (const [name, work] of [
  ['KEYS user:*', async () => (await redis.keys('user:*')).length],
  ['SCAN COUNT 1000', async () => { let n = 0; for await (const batch of redis.scanIterator({ MATCH: 'user:*', COUNT: 1000 })) n += batch.length; return n; }],
  ['KEYS user:*', async () => (await redis.keys('user:*')).length],
  ['SCAN COUNT 1000', async () => { let n = 0; for await (const batch of redis.scanIterator({ MATCH: 'user:*', COUNT: 1000 })) n += batch.length; return n; }],
]) {
  const r = await probe(work);
  console.log(`${name.padEnd(16)} returned ${r.out} keys in ${Math.round(r.took)} ms; worst PING wait from another client: ${r.maxPing.toFixed(1)} ms (${r.pings} pings)`);
}
await redis.flushAll(); await redis.quit();
