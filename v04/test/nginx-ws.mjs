// What does Nginx do to a WebSocket? Four configs in front of a plain WebSocket echo server (S12).
//   A: reverse proxy without the Upgrade headers      B: with the Upgrade headers, default timeouts
//   C: with the Upgrade headers + proxy_read_timeout 3600s
// Measures: does the handshake work, and how long an IDLE socket survives. Takes about 2 minutes.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';

const IDLE_SECONDS = Number(process.env.IDLE_SECONDS ?? 75);
const wss = new WebSocketServer({ port: 3902 });
wss.on('connection', (ws) => ws.on('message', (m) => ws.send(m)));

const common = `events {}\nhttp {\n  map $http_upgrade $connection_upgrade { default upgrade; '' close; }\n  server {\n    listen 80;\n    location /ws {\n      proxy_pass http://host.docker.internal:3902;\n`;
const upgrade = `      proxy_http_version 1.1;\n      proxy_set_header Upgrade $http_upgrade;\n      proxy_set_header Connection $connection_upgrade;\n`;
const configs = {
  A: { port: 8091, body: common + `    }\n  }\n}\n` },
  B: { port: 8092, body: common + upgrade + `    }\n  }\n}\n` },
  C: { port: 8093, body: common + upgrade + `      proxy_read_timeout 3600s;\n    }\n  }\n}\n` },
};

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nginx-ws-'));
for (const [k, c] of Object.entries(configs)) {
  fs.writeFileSync(path.join(dir, `${k}.conf`), c.body);
  execFileSync('docker', ['rm', '-f', `ws-test-${k}`], { stdio: 'ignore' });
  execFileSync('docker', ['run', '-d', '--name', `ws-test-${k}`, '--add-host', 'host.docker.internal:host-gateway', '-p', `${c.port}:80`, '-v', `${path.join(dir, `${k}.conf`)}:/etc/nginx/nginx.conf:ro`, 'nginx:alpine'], { stdio: 'ignore' });
}
await new Promise((r) => setTimeout(r, 2000));

function probe(name, port) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const out = { config: name };
    ws.on('unexpected-response', (_req, res) => { out.handshake = `failed (HTTP ${res.statusCode})`; resolve(out); });
    ws.on('error', (e) => { if (!out.handshake) { out.handshake = `error: ${e.message}`; resolve(out); } });
    ws.on('open', () => {
      out.handshake = 'ok';
      ws.send('hello');
    });
    ws.on('message', (m) => { out.echo = String(m); });
    ws.on('close', (code) => {
      out.closedAfterSeconds = (Date.now() - t0) / 1000;
      out.closeCode = code;
      resolve(out);
    });
    setTimeout(() => { if (out.handshake === 'ok') { out.stillOpenAfterSeconds = IDLE_SECONDS; ws.terminate(); } }, IDLE_SECONDS * 1000);
  });
}

const results = await Promise.all(Object.entries(configs).map(([k, c]) => probe(k, c.port)));
for (const r of results) console.log(JSON.stringify(r));
for (const k of Object.keys(configs)) execFileSync('docker', ['rm', '-f', `ws-test-${k}`], { stdio: 'ignore' });
wss.close();
process.exit(0);
