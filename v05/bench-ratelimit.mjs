// S14: limit = 10 requests per 1 s. Send 10 just before a window boundary and 10 just after. Fixed window vs sliding window.
import { redis, sleep, machine } from './lib.mjs';

const LIMIT = 10, WIN = 1000;
const fixedWindow = async (id) => { const k = `rl:fixed:${id}:${Math.floor(Date.now() / WIN)}`; const n = await redis.incr(k); if (n === 1) await redis.pExpire(k, WIN * 2); return n <= LIMIT; };
const SLIDING = `local now=tonumber(ARGV[1]) local win=tonumber(ARGV[2]) local lim=tonumber(ARGV[3])
redis.call('ZREMRANGEBYSCORE',KEYS[1],0,now-win)
if redis.call('ZCARD',KEYS[1])<lim then redis.call('ZADD',KEYS[1],now,ARGV[4]) redis.call('PEXPIRE',KEYS[1],win) return 1 end
return 0`;
let seq = 0;
const slidingWindow = async (id) => (await redis.eval(SLIDING, { keys: [`rl:sliding:${id}`], arguments: [String(Date.now()), String(WIN), String(LIMIT), `${Date.now()}-${seq++}`] })) === 1;

console.log(await machine());
for (const [name, fn] of [['fixed window', fixedWindow], ['sliding window', slidingWindow], ['fixed window', fixedWindow], ['sliding window', slidingWindow]]) {
  const id = `u${Math.random().toString(36).slice(2)}`;
  await sleep(WIN - (Date.now() % WIN) - 100); // 100 ms before the next window boundary
  const t0 = Date.now(); let allowed = 0, denied = 0;
  for (let i = 0; i < 10; i++) (await fn(id)) ? allowed++ : denied++;
  await sleep(WIN - (Date.now() % WIN) + 20); // just after the boundary
  for (let i = 0; i < 10; i++) (await fn(id)) ? allowed++ : denied++;
  console.log(`${name.padEnd(15)} limit ${LIMIT}/s: allowed ${allowed}, denied ${denied} within ${Date.now() - t0} ms`);
}
await redis.quit();
