// Usage: node bench.js            -> runs all sections (each match in its own killable child)
//        node bench.js one <pattern-name> <n>  -> internal: one timed match
const { spawnSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');

const PATTERNS = {
  vuln: /^([a-zA-Z0-9]+)*@example\.com$/,
  safe: /^[a-zA-Z0-9]+@example\.com$/,
};
const KILL_MS = 20000;

if (process.argv[2] === 'one') {
  const [, , , name, n] = process.argv;
  const input = 'a'.repeat(+n) + '!';
  const t0 = performance.now();
  const r = PATTERNS[name].test(input);
  const ms = performance.now() - t0;
  console.log(JSON.stringify({ ms, r }));
  process.exit(0);
}

function timeOne(name, n) {
  const p = spawnSync(process.execPath, [__filename, 'one', name, String(n)],
    { timeout: KILL_MS, killSignal: 'SIGKILL', encoding: 'utf8' });
  if (p.error || p.signal) return { killed: true };
  return JSON.parse(p.stdout);
}

console.log('node', process.version);
console.log('vuln pattern:', PATTERNS.vuln.toString());
console.log('safe pattern:', PATTERNS.safe.toString());
console.log('input: "a" x n + "!"   (non-matching)');

console.log('\n== A. vulnerable pattern ==');
let prev = null;
for (const n of [20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40]) {
  const o = timeOne('vuln', n);
  if (o.killed) { console.log(`n=${n} vuln: KILLED after ${KILL_MS} ms (exceeded 20 s), stopping`); break; }
  console.log(`n=${n} vuln: ${o.ms.toFixed(3)} ms match=${o.r}` + (prev ? ` ratio_vs_prev=${(o.ms / prev).toFixed(2)}` : ''));
  prev = o.ms;
}

console.log('\n== B. fix (a): safe pattern, same inputs + longer ==');
for (const n of [20, 22, 24, 26, 28, 30, 100000]) {
  const o = timeOne('safe', n);
  console.log(`n=${n} safe: ${o.killed ? 'KILLED' : o.ms.toFixed(3) + ' ms match=' + o.r}`);
}

console.log('\n== C. fix (b): length check before the vulnerable regex ==');
function check(input, max) {
  if (input.length > max) return 'rejected';
  return PATTERNS.vuln.test(input) ? 'match' : 'no-match';
}
for (const [n, max] of [[30, 20], [100000, 20], [100000, 254]]) {
  const input = 'a'.repeat(n) + '!';
  const t0 = performance.now();
  const r = check(input, max);
  console.log(`n=${n} limit=${max}: ${r} in ${(performance.now() - t0).toFixed(3)} ms`);
}
// limit 254 (max email length) but input that passes the check: still slow
for (const n of [34]) {
  const o = timeOne('vuln', n);
  console.log(`n=${n} limit=254 (length ${n + 1} passes check): ` + (o.killed ? 'KILLED' : o.ms.toFixed(3) + ' ms'));
}
