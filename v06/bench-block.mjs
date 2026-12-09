// S17 / L6: 16 concurrent logins for 8 s while a separate loop pings /ping every 20 ms.
// Shows which password check keeps the event loop free (ping stays fast) and which blocks it.
import { spawn } from "node:child_process";
import autocannon from "autocannon";
import { median, pct, PASSWORD } from "./lib.mjs";

const VARIANTS = ["bcrypt-native", "bcryptjs", "bcrypt-native-sync", "scrypt", "scrypt-sync"];
const URL_BASE = "http://127.0.0.1:3060";
console.log(`node ${process.version} ${process.platform}/${process.arch}; bcrypt cost 10, scrypt Node defaults, 16 connections, 8 s, UV_THREADPOOL_SIZE default (4)`);
console.log("variant | logins/s | ping p50 ms | ping p99 ms | ping max ms");

async function run(variant) {
  const child = spawn(process.execPath, ["server.mjs", variant], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((res) => child.stdout.on("data", (d) => String(d).includes("ready") && res()));
  const lat = [];
  let stop = false;
  const pinger = (async () => {
    while (!stop) {
      const s = performance.now();
      try { await fetch(`${URL_BASE}/ping`); lat.push(performance.now() - s); } catch {}
      await new Promise((r) => setTimeout(r, 20));
    }
  })();
  const r = await autocannon({
    url: `${URL_BASE}/login`, method: "POST", connections: 16, duration: 8,
    headers: { "content-type": "application/json" }, body: JSON.stringify({ password: PASSWORD }),
  });
  stop = true; await pinger; child.kill();
  console.log(`${variant} | ${Math.round(r.requests.average)} | ${median(lat).toFixed(1)} | ${pct(lat, 99).toFixed(1)} | ${Math.max(...lat).toFixed(1)}`);
  await new Promise((r) => setTimeout(r, 500));
}
for (const v of VARIANTS) await run(v);
