# v01 benchmark: Express vs Nest `/health` overhead floor

Re-measured 2026-11-22 on an idle machine (OBS/Resolve closed). Apple M4 (10 cores), macOS 27.2, Node v24.18.0, Express 5.3.0, @nestjs/core 12.4.0 (default Express adapter).
Production builds (`NODE_ENV=production`), single process, `autocannon -c 100 -d 30` against `GET /health` (returns `{"ok":true}`), 5 s warmup before run 1, 3 runs each, load generator on the same machine.

| | Express | Nest | Difference |
|---|---|---|---|
| req/s (median of 3) | 75,392 | 68,097 | Nest ~9.7% lower |
| req/s (runs) | 75,392 / 75,612 / 74,965 | 68,228 / 68,097 / 66,311 | |
| latency p50 / p99 | 1 ms / 2 ms | 1 ms / 2 ms | none visible |
| cold start to first 200 (median of 5) | 93 ms | 217 ms | +124 ms |
| RSS under load, sampled 15 s into each run (median of 3) | 121 MB | 177 MB | +56 MB |

Derived: 1/75,392 = 13.3 µs vs 1/68,097 = 14.7 µs per request, so Nest adds roughly 1.4 µs per request on this route. A single Postgres query is typically orders of magnitude more.
Superseded: the 2026-11-06 run (74,848 vs 68,287 req/s, 129 vs 362 ms cold start, 148 vs 180 MB) was taken with other apps open.

Caveats to say on camera: trivial route (an overhead floor, not an app benchmark), load generator shares the CPU, one machine, no DB. Re-run before publishing if you change versions.
