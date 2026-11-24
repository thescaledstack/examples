// node bench/report.mjs [results-file]  -> markdown tables for BENCHMARK.md
import fs from 'node:fs';

const rows = JSON.parse(fs.readFileSync(process.argv[2] ?? 'bench/results-final.json', 'utf8'));
const ns = [...new Set(rows.map((r) => r.n))];
const get = (mode, n) => rows.find((r) => r.mode === mode && r.n === n);
const f = (x, d = 0) => (x === undefined ? 'n/a' : x.toFixed(d));

console.log('| Participants | Mesh: uploads per user | Mesh: upload/user | SFU: uploads per user | SFU: upload/user | Mesh: download/user | SFU: download/user |');
console.log('|---|---|---|---|---|---|---|');
for (const n of ns) {
  const m = get('mesh', n), s = get('sfu', n);
  console.log(`| ${n} | ${m?.outStreamsPerUser} | ${f(m?.upKbps)} kbps | ${s?.outStreamsPerUser} | ${f(s?.upKbps)} kbps | ${f(m?.downKbps)} kbps | ${f(s?.downKbps)} kbps |`);
}
console.log('\n| Participants | Mesh: browsers (CPU cores, all pages) | SFU: browsers (CPU cores, all pages) | SFU: server (CPU cores) | Mesh: encoded fps/stream | SFU: encoded fps/stream | Quality limited by |');
console.log('|---|---|---|---|---|---|---|');
for (const n of ns) {
  const m = get('mesh', n), s = get('sfu', n);
  console.log(`| ${n} | ${f(m?.browserCores, 2)} | ${f(s?.browserCores, 2)} | ${f(s?.serverCores, 2)} | ${f(m?.encFps, 1)} | ${f(s?.encFps, 1)} | ${[...(m?.limited ?? []), ...(s?.limited ?? [])].join(', ') || 'nothing'} |`);
}
