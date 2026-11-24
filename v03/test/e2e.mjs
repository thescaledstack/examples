// End-to-end check: 3 browsers join one room, each must receive the other two (audio + video), then one leaves.
import assert from 'node:assert/strict';
import { launchChrome, sleep, startServer } from '../bench/lib.mjs';

const server = await startServer({ NUM_WORKERS: '2' });
const browser = await launchChrome();
try {
  const pages = [];
  for (let i = 0; i < 3; i++) {
    const page = await browser.newPage();
    await page.goto(`${server.url}/?room=e2e&auto=1`);
    pages.push(page);
  }
  const playing = (page, n) => page.waitForFunction(
    (want) => [...document.querySelectorAll('video')].filter((v) => !v.muted && v.currentTime > 0.3).length === want, n, { timeout: 20000 });

  await Promise.all(pages.map((p) => playing(p, 2)));
  const state = await (await fetch(`${server.url}/debug/state`)).json();
  const room = state.rooms.find((r) => r.id === 'e2e');
  console.log('3 peers  ->', JSON.stringify(room));
  assert.deepEqual([room.peers, room.producers, room.consumers, room.transports], [3, 6, 12, 6]);

  await pages[2].close();
  await Promise.all(pages.slice(0, 2).map((p) => playing(p, 1)));
  await sleep(500);
  const after = (await (await fetch(`${server.url}/debug/state`)).json()).rooms.find((r) => r.id === 'e2e');
  console.log('2 peers  ->', JSON.stringify(after));
  assert.deepEqual([after.peers, after.producers, after.consumers, after.transports], [2, 4, 4, 4]);
  console.log('PASS');
} finally {
  await browser.close();
  server.stop();
}
