// How many ports does mediasoup open? (S9)  node bench/ports.mjs
//  A) port-range mode: count the worker's UDP sockets and TCP listeners as peers join
//  B) single-port mode (WebRtcServer): the same peers, one port
//  C) exhaust a tiny range and show the error
import { execFileSync } from 'node:child_process';
import { WebSocket } from 'ws';
import { startServer } from './lib.mjs';

function connect(url) {
  const ws = new WebSocket(url.replace('http', 'ws') + '/ws');
  const pending = new Map();
  let next = 1;
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    const p = pending.get(m.id);
    if (p) { pending.delete(m.id); m.ok ? p.resolve(m.data) : p.reject(new Error(m.error)); }
  });
  const request = (type, data) => new Promise((resolve, reject) => { const id = next++; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, type, data })); });
  return new Promise((resolve) => ws.on('open', () => resolve({ ws, request })));
}

const lsof = (pid, args) => {
  try { return Math.max(0, execFileSync('lsof', ['-nP', '-a', '-p', String(pid), ...args]).toString().trim().split('\n').length - 1); } catch { return 0; }
};
const sockets = (pid) => ({ udp: lsof(pid, ['-iUDP']), tcpListen: lsof(pid, ['-iTCP', '-sTCP:LISTEN']) });

async function scenario(label, env, peerCounts) {
  const server = await startServer({ NUM_WORKERS: '1', PORT: '3104', ...env });
  const { workers } = await (await fetch(`${server.url}/debug/state`)).json();
  const pid = workers[0];
  const rows = [];
  const clients = [];
  let transports = 0;
  try {
    console.log(`\n${label}  (worker pid ${pid})   idle: ${JSON.stringify(sockets(pid))}`);
    for (const target of peerCounts) {
      while (clients.length < target) {
        const c = await connect(server.url);
        await c.request('join', { roomId: 'ports' });
        await c.request('createTransport', { direction: 'send' });
        await c.request('createTransport', { direction: 'recv' });
        clients.push(c); transports += 2;
      }
      const row = { peers: target, transports, ...sockets(pid) };
      rows.push(row);
      console.log(`  ${String(row.peers).padStart(3)} peers, ${String(row.transports).padStart(3)} transports -> ${row.udp} UDP sockets, ${row.tcpListen} TCP listeners`);
    }
  } finally {
    clients.forEach((c) => c.ws.close());
    await server.stop();
  }
  return rows;
}

async function exhaust(min, max) {
  const server = await startServer({ NUM_WORKERS: '1', PORT: '3105', RTC_MIN_PORT: String(min), RTC_MAX_PORT: String(max) });
  const c = await connect(server.url);
  await c.request('join', { roomId: 'exhaust' });
  let ok = 0, error = '';
  try { for (;;) { await c.request('createTransport', { direction: 'send' }); ok++; if (ok > 50) break; } } catch (e) { error = e.message; }
  c.ws.close(); await server.stop();
  console.log(`\nrange ${min}-${max} (${max - min + 1} ports): ${ok} transports created, then: ${error || '(no error)'}`);
  return { min, max, ports: max - min + 1, transportsCreated: ok, error };
}

const out = {
  range: await scenario('A) port range 40000-40100 (default config)', {}, [1, 2, 4, 8]),
  single: await scenario('B) single port (WEBRTC_SERVER_PORT=44444)', { WEBRTC_SERVER_PORT: '44444' }, [1, 2, 4, 8]),
  exhaust: await exhaust(40000, 40003),
};
console.log('\n' + JSON.stringify(out));
