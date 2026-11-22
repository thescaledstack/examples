// Node 24, no dependencies. Shows JSON.parse on a big body blocking every other request.
import http from 'node:http';
import { Worker } from 'node:worker_threads';
import { monitorEventLoopDelay } from 'node:perf_hooks';

const lag = monitorEventLoopDelay({ resolution: 10 });
lag.enable();

const body = (req) =>
  new Promise((ok, fail) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c)).on('end', () => ok(Buffer.concat(chunks))).on('error', fail);
  });

// Parse off the main thread; return only what the caller needs (cloning a huge object back would block again).
const parseInWorker = (buf) =>
  new Promise((ok, fail) => {
    const w = new Worker(
      `const { parentPort, workerData } = require('node:worker_threads');
       parentPort.postMessage(JSON.parse(Buffer.from(workerData)).length);`,
      { eval: true, workerData: buf },
    );
    w.once('message', ok).once('error', fail);
  });

http
  .createServer(async (req, res) => {
    if (req.url === '/health') return res.end('ok');
    if (req.url === '/lag') {
      res.end(JSON.stringify({ maxMs: lag.max / 1e6 }));
      return lag.reset();
    }
    if (req.method === 'POST' && req.url === '/parse-blocking') {
      const buf = await body(req);
      const t = performance.now();
      const n = JSON.parse(buf).length; // blocks the event loop for the whole parse
      return res.end(JSON.stringify({ items: n, parseMs: performance.now() - t }));
    }
    if (req.method === 'POST' && req.url === '/parse-worker') {
      const buf = await body(req);
      return res.end(JSON.stringify({ items: await parseInWorker(buf) }));
    }
    res.statusCode = 404;
    res.end();
  })
  .listen(Number(process.env.PORT ?? 3000));
