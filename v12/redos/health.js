// Starts server.js, sends one slow /check request, then times /health while it runs.
const http = require('node:http');
const { spawn } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const N = 36;
const email = 'a'.repeat(N) + '!';

const srv = spawn(process.execPath, [__dirname + '/server.js'], { stdio: ['ignore', 'pipe', 'inherit'], timeout: 40000, killSignal: 'SIGKILL' });
const get = (port, path) => new Promise((resolve) => {
  const t0 = performance.now();
  http.get({ host: '127.0.0.1', port, path, agent: false }, (r) => { r.resume(); r.on('end', () => resolve(performance.now() - t0)); });
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

srv.stdout.once('data', async (d) => {
  const port = +String(d).match(/PORT (\d+)/)[1];
  try {
    console.log('node', process.version, 'input = "a" x', N, '+ "!"');
    console.log(`idle /health: ${(await get(port, '/health')).toFixed(3)} ms`);
    for (const mode of ['vuln', 'safe', 'limit']) {
      const slow = get(port, `/check?mode=${mode}&email=${email}`);
      await sleep(300);                         // let the request reach the server
      const health = await get(port, '/health');
      const total = await slow;
      console.log(`mode=${mode}: /health took ${health.toFixed(3)} ms while /check was in flight (/check total ${total.toFixed(3)} ms)`);
    }
  } finally { srv.kill('SIGKILL'); }
});
