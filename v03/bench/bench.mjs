// Mesh vs SFU on ONE machine: N headless Chrome pages with a fake camera join one room; we measure what each page uploads,
// what it encodes, and how much CPU the browsers (and, for SFU, the server) burn.
//   NS=2,3,4,5,6,8 MODES=mesh,sfu REPEATS=3 WARM=8 WINDOW=20 node bench/bench.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { launchChrome, sleep, startServer } from './lib.mjs';

const NS = (process.env.NS ?? '2,3,4,5,6,8').split(',').map(Number);
const MODES = (process.env.MODES ?? 'mesh,sfu').split(',');
const REPEATS = Number(process.env.REPEATS ?? 1);
const WARM = Number(process.env.WARM ?? 8) * 1000;
const WINDOW = Number(process.env.WINDOW ?? 20) * 1000;

const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

// CPU seconds consumed so far by every process whose command line contains `needle` (macOS/Linux `ps`).
function cpuSeconds(needles) {
  const out = execFileSync('ps', ['-axo', 'pid=,cputime=,command=']).toString().split('\n');
  let total = 0;
  for (const line of out) {
    if (!needles.some((n) => line.includes(n))) continue;
    const t = line.trim().split(/\s+/)[1];
    total += t.split(':').reduce((acc, p) => acc * 60 + parseFloat(p), 0);
  }
  return total;
}

async function once(mode, n, server) {
  const browser = await launchChrome();
  let dead = false;
  browser.on('disconnected', () => { dead = true; }); // headless Chrome occasionally dies at start-up; fail fast and let the caller retry
  const room = `bench-${mode}-${n}-${Date.now()}`;
  try {
    const pages = [];
    for (let i = 0; i < n; i++) {
      const page = await browser.newPage();
      await page.goto(`${server.url}/?room=${room}&mode=${mode}&auto=1`);
      pages.push(page);
    }
    const snap = () => Promise.all(pages.map((p) => p.evaluate(() => window.__call.stats())));
    // wait until every page decodes video from the other n-1 participants
    const ready = Date.now() + 60000;
    for (;;) {
      const s = await Promise.all(pages.map((p) => p.evaluate(() => window.__call?.stats()).catch(() => null)));
      if (dead) throw new Error('chrome died');
      if (s.every((x) => x && x.inStreams === n - 1 && x.framesDecoded > 30)) break;
      if (Date.now() > ready) {
        const errs = await Promise.all(pages.map((p) => p.evaluate(() => document.querySelector('.error')?.textContent ?? document.body.innerText.slice(0, 80)).catch((e) => `eval: ${e.message}`)));
        throw new Error(`n=${n} ${mode}: not ready in 60 s: ${JSON.stringify(s.map((x) => x && [x.inStreams, x.framesDecoded]))} pages say: ${JSON.stringify(errs)}`);
      }
      await sleep(500);
    }
    await sleep(WARM);
    const chromeNeedle = ['playwright_chromiumdev_profile'];
    const serverNeedle = ['server/index.mjs', 'mediasoup-worker'];
    const c0 = cpuSeconds(chromeNeedle), s0 = cpuSeconds(serverNeedle), a = await snap(), t0 = Date.now();
    await sleep(WINDOW);
    const b = await snap(), dt = (Date.now() - t0) / 1000;
    const c1 = cpuSeconds(chromeNeedle), s1 = cpuSeconds(serverNeedle);
    const per = a.map((x, i) => {
      const y = b[i];
      return {
        upKbps: ((y.bytesSent - x.bytesSent) * 8) / dt / 1000,
        downKbps: ((y.bytesReceived - x.bytesReceived) * 8) / dt / 1000,
        encFpsPerStream: (y.framesEncoded - x.framesEncoded) / dt / y.outStreams,
        decFpsPerStream: (y.framesDecoded - x.framesDecoded) / dt / y.inStreams,
        outStreams: y.outStreams, inStreams: y.inStreams, limited: [...new Set(y.limited)],
      };
    });
    return {
      mode, n,
      outStreamsPerUser: per[0].outStreams, inStreamsPerUser: per[0].inStreams,
      upKbps: mean(per.map((p) => p.upKbps)), downKbps: mean(per.map((p) => p.downKbps)),
      encFps: mean(per.map((p) => p.encFpsPerStream)), decFps: mean(per.map((p) => p.decFpsPerStream)),
      limited: [...new Set(per.flatMap((p) => p.limited))],
      browserCores: (c1 - c0) / dt, serverCores: (s1 - s0) / dt,
    };
  } finally {
    await browser.close();
    await sleep(1500);
  }
}

const server = await startServer({ NUM_WORKERS: '1', PORT: '3101' });
const results = [];
try {
  for (const mode of MODES) {
    for (const n of NS) {
      const runs = [];
      for (let r = 0, tries = 0; r < REPEATS;) {
        try { runs.push(await once(mode, n, server)); r++; console.error(`  ${mode} N=${n} repeat ${r}/${REPEATS} ok`); }
        catch (e) { console.error(`  ${mode} N=${n} run failed (${e.message.split('\n')[0]}), try ${++tries}`); if (tries >= 6) throw e; }
      }
      const pick = (k) => median(runs.map((x) => x[k]));
      const row = { ...runs[0], upKbps: pick('upKbps'), downKbps: pick('downKbps'), encFps: pick('encFps'), decFps: pick('decFps'), browserCores: pick('browserCores'), serverCores: pick('serverCores'), runs: REPEATS };
      results.push(row);
      console.log(`${mode.padEnd(4)} N=${String(n).padEnd(2)} up ${row.upKbps.toFixed(0).padStart(5)} kbps (${row.outStreamsPerUser} stream)  down ${row.downKbps.toFixed(0).padStart(5)} kbps  enc ${row.encFps.toFixed(1)} fps  dec ${row.decFps.toFixed(1)} fps  browsers ${row.browserCores.toFixed(2)} cores  server ${row.serverCores.toFixed(2)} cores  limited=${row.limited.join('/') || '-'}`);
    }
  }
} finally {
  server.stop();
  await sleep(500);
  fs.writeFileSync(`bench/results-${process.env.TAG ?? 'latest'}.json`, JSON.stringify(results, null, 2));
}
