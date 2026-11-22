# v02 benchmarks: PostgreSQL vs MongoDB (L2) and the Week 2 Shorts (S4, S5, S6)

Measured 2026-11-22 on an Apple M4 (10 cores, 16 GB), macOS 27.2, Node v24.18.0, `pg` 8.23.1, `mongodb` driver 7.9.1. Machine otherwise idle (OBS/Resolve closed). Load generator runs on the same machine.

## L2: PostgreSQL 18.6 vs MongoDB 8.3 (`l2-bench.mjs`)
Both databases ran as Docker containers in the same Docker Desktop VM (10 CPUs, ~8 GB), default settings, single node. Postgres: `max_connections=100`, `shared_buffers=128MB`, `synchronous_commit=on`, `fsync=on`. MongoDB: single-member replica set (needed for transactions), default write concern `majority`. Client: one Node process, a pool of 20 connections for each database, 64 operations in flight. Data: 200,000 orders with 5 items each. Postgres is normalized (`orders` + `order_items`); MongoDB embeds the items.

Run: `PG_URL=postgres://postgres@127.0.0.1:5434/v02 node l2-bench.mjs`. The first three rows are medians of 3 runs of 20,000 operations; the transfer rows are one run.

| Workload | PostgreSQL | MongoDB |
|---|---|---|
| Read one order with its 5 items by id | 34,631 /s, p99 3.2 ms | 28,955 /s, p99 5.0 ms |
| Last 20 orders of a user (indexed on user + date) | 33,994 /s, p99 2.8 ms | 19,003 /s, p99 6.6 ms |
| Insert an order with 5 items | 19,052 /s, p99 5.5 ms | 13,915 /s, p99 8.7 ms |
| Transfers, 10 hot accounts, rows locked in the order the code happens to touch them | **3 /s**, p99 90 s, 183 deadlocks | n/a |
| Transfers, 10 hot accounts, Postgres locks rows in id order | 4,916 /s, p99 45 ms | 1,795 /s, p99 498 ms, 9,068 transaction retries |
| Transfers, 10,000 accounts (rare collisions) | 9,779 /s, p99 8 ms (naive order: 9,379 /s) | 7,109 /s, p99 19 ms, 83 retries |
Every transfer run kept the books exact: the total across all accounts was unchanged and no balance went negative.

### Read this before quoting a number
- This is **one node, trivial schema, Node drivers, a client on the same machine**. It says nothing about sharded clusters, huge data sets, or other drivers.
- An earlier run with Postgres installed natively on macOS and MongoDB in Docker gave Postgres 72,184 reads/s vs MongoDB 31,564. That comparison was unfair (different environments) and is **not used**; both are in Docker here.
- The hot-account Postgres result is a **client bug that Postgres does not forgive**, not a database limit: two transactions that take the same two row locks in opposite orders deadlock, and Postgres waits `deadlock_timeout` (1 s) before breaking it. Locking in a fixed order removes it.
- MongoDB's transaction retries are normal (the driver's `withTransaction` retries write conflicts). The cost shows up as latency.
- Write durability settings differ by default (Postgres fsyncs the WAL on commit; MongoDB acknowledges `majority` on a one-member set, journaled). Treat insert numbers as "defaults vs defaults".

## S4: connection pooling (`s04-pool.mjs`, Postgres 18.4 native, PgBouncer 1.26.1)
600 requests, 150 in flight, `select pg_sleep(0.02)`; 3 runs.
| Setup | OK | Failed | Peak server connections | Throughput | p99 |
|---|---|---|---|---|---|
| New connection per request | 564 | 36 (ECONNRESET) | 68 | ~1,800/s | ~90 ms |
| 10 x Pool(20), direct | 343 | 257 (mostly "sorry, too many clients already") | 99 | ~2,500/s | ~54 ms |
| 10 x Pool(20), via PgBouncer (transaction mode, pool 20) | 600 | 0 | 20 | ~920/s | ~180 ms |

## S5: MongoDB embedding vs referencing (`s05-mongo-embed.mjs`)
50,000 orders x 20 items, 20,000 reads, 50 in flight; median of 3 script runs.
| Shape | Reads/s | p99 |
|---|---|---|
| Embedded (1 query) | 30,934 | ~4 ms |
| Referenced (2 queries) | 13,306 | ~8.6 ms |
| Referenced (`$lookup`) | 17,945 | ~7.9 ms |
Document limit: `maxBsonObjectSize` 16,777,216 bytes; appending comments stopped after 120,000 (`Resulting document after update is larger than 16777216`).

## S6: GiST (`s06-gist.mjs`, Postgres 18.4 native)
1,000,000 bookings, 30 one-hour windows, 3 runs. Seq scan ~27 ms; B-tree on `(starts_at, ends_at)` ~4.8 ms; GiST on `tstzrange` ~0.1 ms. GiST index 65 MB, table 81 MB. Exclusion constraint rejected an overlapping insert and accepted an adjacent one.
