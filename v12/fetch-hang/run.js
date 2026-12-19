// One run: server proc + client procs (separate processes), all killed at the end. Hard cap 60 s.
const { spawn } = require('node:child_process');
const kids = [];
const sp = (args) => { const c = spawn(process.execPath, args, { cwd: __dirname }); kids.push(c);
  c.stdout.on('data', (d) => process.stdout.write(d)); return c; };
const exited = (c) => new Promise((r) => c.on('exit', r));
const cap = setTimeout(() => { console.log('run: 60s cap hit'); cleanup(); }, 60000);
function cleanup() { kids.forEach((c) => c.kill('SIGKILL')); clearTimeout(cap); }
(async () => {
  const server = sp(['server.js']);
  const port = await new Promise((r) => server.stdout.on('data', (d) => { const m = /listening (\d+)/.exec(d); if (m) r(m[1]); }));
  console.log('--- NO FIX (45s watchdog), both cases in parallel');
  await Promise.all([sp(['client.js', 'silent', 'nofix', port]), sp(['client.js', 'stall', 'nofix', port])].map(exited));
  console.log('--- FIX: AbortSignal.timeout(2000)');
  await exited(sp(['client.js', 'silent', 'fix', port]));
  await exited(sp(['client.js', 'stall', 'fix', port]));
  await new Promise((r) => setTimeout(r, 300)); // let server log closes
  cleanup();
})();
