// Smoke test for the running local stack: `docker compose --profile local-proxy up -d --wait`, then `npm run test:stack`.
// Checks: HTTP->HTTPS redirect, Next.js page reaches NestJS and Postgres, API health, and a 2-person mediasoup call through Nginx + TLS.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const curl = (args) => execFileSync('curl', ['-sk', '--resolve', 'app.localhost:8443:127.0.0.1', '--resolve', 'app.localhost:8080:127.0.0.1', '--max-time', '10', ...args]).toString();

// 1. redirect
const redirect = curl(['-o', '/dev/null', '-w', '%{http_code} %{redirect_url}', 'http://app.localhost:8080/']);
assert.match(redirect, /^301 https:\/\/app\.localhost\//, redirect);
console.log('redirect  ->', redirect);

// 2. API through Nginx
const health = JSON.parse(curl(['https://app.localhost:8443/api/health']));
assert.equal(health.status, 'ok');
console.log('api       ->', JSON.stringify(health));

// 3. Next.js server-side render talks to the API container (visits counter must grow)
const html1 = curl(['https://app.localhost:8443/']);
const html2 = curl(['https://app.localhost:8443/']);
const visits = (h) => Number(/visits: <code>(\d+)/.exec(h.replace(/<!-- -->/g, ''))?.[1]);
assert.match(html1, /ok/);
assert.ok(visits(html2) > visits(html1), `visits ${visits(html1)} -> ${visits(html2)}`);
console.log('web       -> visits', visits(html1), '->', visits(html2));

// 4. two browsers join a mediasoup room over https://call.localhost:8443 (signaling through Nginx, media over the published UDP range)
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--ignore-certificate-errors', '--autoplay-policy=no-user-gesture-required'] });
try {
  const pages = [];
  for (let i = 0; i < 2; i++) {
    const page = await browser.newPage();
    await page.goto('https://call.localhost:8443/?room=stack&auto=1');
    pages.push(page);
  }
  await Promise.all(pages.map((p) => p.waitForFunction(() => [...document.querySelectorAll('video')].filter((v) => !v.muted && v.currentTime > 0.3).length === 1, null, { timeout: 30000 })));
  console.log('call      -> both peers see each other');
} finally {
  await browser.close();
}
console.log('PASS');
