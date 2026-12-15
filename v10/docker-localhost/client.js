// Usage: node client.js URL  -> prints one line of JSON (raw error fields, elapsed ms)
const dns = require('dns').promises;
const url = process.argv[2];
(async () => {
  const t = performance.now();
  const o = { url, node: process.version };
  try { o.resolved = (await dns.lookup(new URL(url).hostname, { all: true })).map(a => a.address); }
  catch (e) { o.resolved = 'lookup failed: ' + e.code; }
  const t0 = performance.now();
  try {
    const r = await fetch(url);
    o.ok = true; o.body = (await r.text()).trim();
  } catch (e) {
    o.ok = false; o.message = e.message;
    const c = e.cause;
    if (c) { o.causeName = c.name; o.causeCode = c.code; o.causeMessage = c.message;
      if (c.errors) o.inner = c.errors.map(x => x.message); }
  }
  o.elapsedMs = +(performance.now() - t0).toFixed(1);
  console.log(JSON.stringify(o));
})();
