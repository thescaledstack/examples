# v05 measurements (2026-11-28)

## Setup (read before quoting any number)
- One Apple M4 Mac (10 cores). Node 24.18 runs on the host; Postgres 18.6 and Redis 8.10.2 run in Docker Desktop (arm64 VM). Everything on loopback: **no real network latency**, so absolute numbers are friendlier than a real deployment. Compare the *ratios*, not the absolutes.
- Data: 2,000,000 rows in `orders` (`seed.mjs`). The endpoint is a deliberately expensive aggregate (revenue per customer bucket). **One run of the query alone: 104 ms** (`EXPLAIN ANALYZE`, Postgres execution time). Real apps cache whatever is expensive for them; yours will differ.
- Redis: no persistence (`--save "" --appendonly no`), default config otherwise. Single instance.
- Each benchmark ran 2 times (alternating); both runs are listed.

## 1. Cache-aside vs no cache (`npm run bench:cache`: autocannon, 50 connections, 10 s per run, cache deleted before each run)
| Run | req/s | p50 latency | p99 latency | non-2xx |
|---|---|---|---|---|
| no cache #1 | 19 | 2,151 ms | 4,234 ms | 0 |
| cached #1 | 22,361 | 1 ms | 4 ms | 0 |
| no cache #2 | 24 | 1,926 ms | 3,032 ms | 0 |
| cached #2 | 24,946 | 1 ms | 3 ms | 0 |
Reading: with 50 clients at once, the uncached endpoint is limited by Postgres (about 20 requests per second); the cached one by Node (about 23,000 per second). About 1,000x on this expensive query. A cheap query (an indexed primary-key lookup) would show a far smaller gain; that case was **not measured**.

## 2. Cache stampede (`npm run bench:stampede`: cache key empty, 200 concurrent requests, route handlers called in-process)
| Run | DB queries run | Slowest request | p50 |
|---|---|---|---|
| naive cache-aside #1 | **200** | 7,209 ms | 3,884 ms |
| single-flight #1 | **1** | 88 ms | 87 ms |
| naive cache-aside #2 | **200** | 7,344 ms | 4,236 ms |
| single-flight #2 | **1** | 88 ms | 87 ms |
Reading: every request that arrives while the key is empty runs the query itself (200 queries; the pool of 20 connections queues them). Single-flight (concurrent misses share one in-flight promise) ran it once. **Single-flight is per process**: with 4 app instances you would still see up to 4 queries; use a Redis lock (`SET key NX PX`) for one query across instances (not measured here).
Why in-process: 200 simultaneous HTTP connections to the test server produced `ECONNRESET` on this machine, so handlers were called directly.

## 3. Rate limit boundary burst (`npm run bench:ratelimit`: limit 10 per second; 10 requests 100 ms before a window boundary, 10 more just after)
| Run | Algorithm | Allowed | Denied | Time span |
|---|---|---|---|---|
| 1 | fixed window (`INCR` + expire) | **20** | 0 | 125 ms |
| 1 | sliding window (sorted set + Lua) | **10** | 10 | 128 ms |
| 2 | fixed window | **20** | 0 | 128 ms |
| 2 | sliding window | **10** | 10 | 128 ms |
Reading: a fixed window resets at the boundary, so a client can send the full limit twice in about 125 ms (2x the limit). The sliding-window log kept it at 10. The cost of the sliding log is one sorted-set member per request (memory per user grows with the limit; not measured).
The window time comes from the client's `Date.now()`; production code should use Redis `TIME` inside the script.

## 4. `KEYS` vs `SCAN` on 1,000,000 keys (`npm run bench:keys`; a second thread sends `PING` about every 1 ms and records the worst wait)
| Run | Command | Keys returned | Command time | Worst PING wait |
|---|---|---|---|---|
| 1 | `KEYS user:*` | 1,000,000 | 233 ms | **126.4 ms** |
| 1 | `SCAN MATCH user:* COUNT 1000` | 1,000,000 | 467 ms | **5.6 ms** |
| 2 | `KEYS user:*` | 1,000,000 | 274 ms | **164.6 ms** |
| 2 | `SCAN MATCH user:* COUNT 1000` | 1,000,000 | 721 ms | **3.3 ms** |
Reading: `KEYS` blocks the single Redis command thread while it walks every key, so other clients wait (worst 126 to 165 ms here, in a database with only 1M tiny keys and nothing else running). `SCAN` is slower in total but lets other commands through between batches (worst wait 3 to 6 ms). A busier server or bigger keyspace would make `KEYS` worse; **not measured**.

## Not measured / not claimed
- Cache invalidation correctness under concurrent writes (race between a DB update and a cache fill).
- Redis cluster, replicas, eviction policies, memory use per key.
- Anything on a real VPS or over a real network.
