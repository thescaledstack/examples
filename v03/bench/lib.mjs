import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

/** Start server/index.mjs on a free-ish port and wait until it prints its URL. */
export async function startServer(env = {}) {
  const port = env.PORT ?? 3100;
  const proc = spawn('node', ['server/index.mjs'], { env: { ...process.env, PORT: String(port), DEBUG_ROUTES: '1', ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    proc.stdout.on('data', (d) => /http:\/\//.test(String(d)) && resolve());
    proc.once('exit', (c) => reject(new Error(`server exited early (${c})`))); // no-op once started: the promise already resolved
  });
  return { proc, url: `http://127.0.0.1:${port}`, stop: () => new Promise((resolve) => {
      proc.once('exit', resolve);
      proc.kill('SIGTERM');
      setTimeout(() => proc.kill('SIGKILL'), 1000).unref(); // the server (and its mediasoup workers) must be gone before the port is reused
    }) };
}

/** Chrome with a fake camera/microphone: no hardware needed, same synthetic video for every participant. */
export function launchChrome() {
  return chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--disable-features=WebRtcHideLocalIpsWithMdns', '--autoplay-policy=no-user-gesture-required'],
  });
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
