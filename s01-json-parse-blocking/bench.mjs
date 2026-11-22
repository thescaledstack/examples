// Usage: node server.mjs & node bench.mjs [MB] [path]   (path: /parse-blocking | /parse-worker)
const MB = Number(process.argv[2] ?? 50);
const path = process.argv[3] ?? '/parse-blocking';
const base = `http://localhost:${process.env.PORT ?? 3000}`;

const items = Array.from({ length: Math.ceil((MB * 1024 * 1024) / 100) }, (_, i) => ({ id: i, name: `user-${i}`, email: `u${i}@example.com`, active: true }));
const payload = JSON.stringify(items);

let worst = 0;
let pings = 0;
const timer = setInterval(async () => {
  const t = performance.now();
  await fetch(`${base}/health`).then((r) => r.text());
  worst = Math.max(worst, performance.now() - t);
  pings++;
}, 20);

const t0 = performance.now();
const r = await fetch(base + path, { method: 'POST', body: payload }).then((r) => r.json());
const total = performance.now() - t0;
clearInterval(timer);
const { maxMs } = await fetch(`${base}/lag`).then((r) => r.json());
console.log(JSON.stringify({ path, payloadMB: +(payload.length / 1048576).toFixed(1), items: r.items, parseMs: r.parseMs && Math.round(r.parseMs), requestTotalMs: Math.round(total), worstHealthPingMs: Math.round(worst), pingsDuringTest: pings, eventLoopMaxDelayMs: Math.round(maxMs) }));
