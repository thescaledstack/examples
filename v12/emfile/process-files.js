// usage: node process-files.js <bounded|unbounded> [N=10000] [CAP=100]
// Creates N small files, then open+read+close each one, with or without a concurrency cap.
const fs = require('fs'), fsp = fs.promises, path = require('path');
const [mode, N = '10000', CAP = '100'] = process.argv.slice(2);
process.stdout; // allocate stdout now, or console.log itself hits EMFILE once fds run out
const n = +N, cap = +CAP;
const dir = fs.mkdtempSync('work-'); // relative to cwd, so error messages show no host path
for (let i = 0; i < n; i++) fs.writeFileSync(path.join(dir, i + '.txt'), 'x');
let inFlight = 0, maxInFlight = 0, done = 0;
async function one(i) {
  const h = await fsp.open(path.join(dir, i + '.txt'), 'r');
  inFlight++; maxInFlight = Math.max(maxInFlight, inFlight);
  try { await h.read(Buffer.alloc(1), 0, 1, 0); done++; } finally { await h.close(); inFlight--; }
}
async function main() {
  if (mode === 'unbounded') await Promise.all(Array.from({ length: n }, (_, i) => one(i)));
  else { // worker pool: `cap` workers pull the next index
    let next = 0;
    await Promise.all(Array.from({ length: cap }, async () => { while (next < n) await one(next++); }));
  }
}
main().then(
  () => console.log(`mode=${mode} files=${n} done=${done} max_open_at_once=${maxInFlight} result=OK`),
  (e) => console.log(`mode=${mode} files=${n} done=${done} max_open_at_once=${maxInFlight} result=FAIL code=${e.code} message=${e.message}`)
).finally(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });
