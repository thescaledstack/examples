# v08 benchmark: how big should a Postgres connection pool be?

Measured 2026-12-12. **One laptop, everything shared:** Apple M4, macOS, Node v24.18.0 (`pg` 8.13.1), Postgres 18 in Docker (Docker Desktop VM, 10 CPUs, ~8 GB, `max_connections=300`), loopback. The Node client and the database compete for the same 10 CPUs, so compare shapes and ratios, not absolute numbers. Raw output: this file; commands in README.

## 1. What a connection costs (`npm run bench:connect`, 3 runs, query = primary-key lookup, median)
| variant | sequential p50 | sequential p99 | 32 workers req/s | 32 workers p99 |
|---|---|---|---|---|
| new connection per request | 5.25 ms (3.30 / 5.25 / 5.35) | 8.88 ms | 1,297 (1,357 / 1,297 / 409) | 166.5 ms (76 / 166.5 / 3,787) |
| pooled (max 10) | 0.13 ms | 0.23 ms | 28,127 (28,475 / 28,127 / 21,681) | 1.7 ms |
About 40x per request sequentially and about 22x in throughput. The "new connection" variant is also erratic under concurrency (one run had a 3.8 s p99 and 409 req/s): opening many connections at once is unstable, not just slow.

## 2. Pool size sweep (`npm run bench:size`): 64 clients, CPU-bound query (`select sum(g::bigint * g) from generate_series(1, 60000) g`), 6 s per run, 3 runs, median
| pool size | req/s | p50 | p99 | runs (req/s) |
|---|---|---|---|---|
| 1 | 330 | 192.5 ms | 207.9 ms | 330, 326, 333 |
| 2 | 616 | 103.6 | 112.4 | 616, 617, 604 |
| 4 | 928 | 67.8 | 80.7 | 967, 927, 928 |
| 8 | 1,373 | 46.4 | 55.2 | 1,393, 1,373, 1,349 |
| **10** | **1,464** | **43.3** | **52.1** | 1,280, 1,464, 1,478 |
| 16 | 1,414 | 43.3 | 93.1 | 1,487, 1,414, 813 |
| 32 | 730 | 57.9 | 415.6 | 730, 973, 577 |
| 64 | 811 | 55.5 | 466.1 | 887, 811, 712 |
| 128 | 1,067 | 54.3 | 183.2 | 685, 1,067, 1,110 |
Reading: throughput rises almost linearly up to about 8, peaks at 10 (= the 10 CPUs of the Docker VM), then is **no better, and erratic**, beyond 16: pools of 32 and 64 were 25 to 50 percent below the peak and their p99 was 8 to 9 times worse. Runs above 16 vary a lot (for example 32: 577 to 973 req/s), so do not read the ordering among 32, 64 and 128 as meaningful. What is solid: past about the core count, more connections did not add throughput. One workload, one machine.

## 3. Little's Law (`npm run bench:littles`): open loop, 400 req/s for 8 s, `select pg_sleep(0.01)` (hold time ~11 ms), median of 3
Connections needed ~ rate x hold time = 400 x 0.011 = about 4.4.
| pool size | p50 | p99 | max requests queued in the pool |
|---|---|---|---|
| 2 | 5,918 ms | 11,640 ms | 1,910 |
| 3 | 2,613 ms | 5,132 ms | 1,264 |
| 4 | 827 ms | 1,677 ms | 537 |
| 5 | 12.8 ms | 26.5 ms | 7 |
| 6 | 11.6 ms | 13.9 ms | 3 |
| 8 | 11.7 ms | 13.8 ms | 2 |
Pools below the predicted 4.4 (2, 3, 4) fell behind and the queue grew for the whole run; 5 and up kept up. The measured breakpoint matches the formula. (Latencies include draining the queue after the 8 s of arrivals.)

## 4. A slow call inside a transaction (`npm run bench:hold`): pool max 10, 100 clients, each request = 1 fast query + a 100 ms external call, median of 3
| variant | req/s | p50 | p99 |
|---|---|---|---|
| slow call INSIDE the transaction (connection held) | 94 | 1,053 ms | 1,066 ms |
| slow call AFTER releasing the connection | 957 | 103 ms | 120 ms |
Ceiling when a connection is held for the whole request = pool size / hold time = 10 / 0.1 s = 100 req/s; measured 94. About 10x from moving one `await` outside the transaction.

## Not measured
PgBouncer and RDS Proxy (see `demos/v02`, S4, for PgBouncer), many app instances sharing one Postgres (S4), serverless, pool leaks, stale connections, MySQL, network latency (loopback only), I/O-bound queries (the sweep used a CPU-bound query; the best pool size depends on the workload), and the "cores x 2 + disks" rule of thumb (not tested as such: the measured peak was at about the core count, 10).
