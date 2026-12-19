// usage: node client.js <silent|stall> <nofix|fix> <port>
const [kind, mode, port] = process.argv.slice(2);
const url = `http://127.0.0.1:${port}/${kind}`;
const t0 = Date.now(), ms = () => Date.now() - t0;
const log = (s) => console.log(`client[${kind},${mode}]: ${s}`);
(async () => {
  log(`node ${process.version} undici ${process.versions.undici}`);
  const signal = mode === 'fix' ? AbortSignal.timeout(2000) : undefined;
  let done = false;
  const watch = (t) => setTimeout(() => {
    log(`t=${t}s still pending=${!done} (elapsed ${ms()}ms)`);
    if (t === 45) { log('watchdog: giving up, exit'); process.exit(0); }
  }, t * 1000);
  if (mode === 'nofix') { watch(30); watch(45); }
  try {
    const res = await fetch(url, { signal });
    log(`headers received after ${ms()}ms status=${res.status}`);
    const body = await res.text();
    done = true;
    log(`body read after ${ms()}ms: ${JSON.stringify(body)}`);
  } catch (e) {
    done = true;
    log(`ERROR name=${e.name} message=${e.message} code=${e.code} ctor=${e.constructor.name} elapsed=${ms()}ms`);
  }
  if (mode === 'fix') process.exit(0);
})();
