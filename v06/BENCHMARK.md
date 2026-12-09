# v06 benchmark: password hashing, event loop blocking, JWT vs session lookup

Measured 2026-12-07, three runs each, median reported. **One laptop, not a server:** Apple M4, macOS, Node v24.18.0, Redis 8 in Docker on loopback (127.0.0.1:56380). `bcrypt` 6.x (native), `bcryptjs` 3.x (pure JS), `jsonwebtoken` 9.x, Node's built-in `crypto.scrypt` (defaults N=16384, r=8, p=1). Default `UV_THREADPOOL_SIZE` (4). Compare ratios, not absolute numbers.

## 1. Cost factor (`npm run bench:hash`): time to hash one password, native bcrypt, median of 5 per run
| cost | run 1 | run 2 | run 3 | median of runs | x vs previous cost |
|---|---|---|---|---|---|
| 8 | 12.2 ms | 12.9 | 13.3 | 12.9 ms | |
| 9 | 24.5 | 25.7 | 26.4 | 25.7 ms | 2.0 |
| 10 | 49.3 | 52.3 | 52.9 | 52.3 ms | 2.0 |
| 11 | 99.9 | 105.7 | 106.0 | 105.7 ms | 2.0 |
| 12 | 201.1 | 210.4 | 211.5 | 210.4 ms | 2.0 |
| 13 | 473.5 | 421.2 | 421.5 | 421.5 ms | 2.0 |
| 14 | 832.3 | 846.6 | 839.2 | 839.2 ms | 2.0 |

Each +1 doubles the time. Run 1, cost 13 (473 ms) was noisy (the machine was busy while the first run started); runs 2 and 3 are 2.00x clean.

## 2. Does a login block other requests? (`npm run bench:block`)
16 concurrent `POST /login` (autocannon, 8 s) while a separate loop pings `GET /ping` every 20 ms. Bcrypt cost 10 for all bcrypt variants. Median of 3 runs (raw runs in brackets).
| variant | logins/s | ping p50 | ping p99 | ping max |
|---|---|---|---|---|
| `bcrypt.compare` (native, async) | 73 (73/73/73) | 1.8 ms | 3.9 ms | 18.5 ms |
| `bcryptjs.compare` (pure JS, "async") | 17 (17/19/17) | 356.7 ms | 786.8 ms | 786.8 ms |
| `bcrypt.compareSync` (native, sync) | 19 (19/19/19) | 402.0 ms | 778.5 ms | 778.5 ms |
| `crypto.scrypt` (async) | 173 (167/187/173) | 1.7 ms | 3.7 ms | 7.6 ms |
| `crypto.scryptSync` | 51 (51/52/49) | 555.6 ms | 607.8 ms | 607.8 ms |

Reading: anything that runs on the main thread (the JS implementation, every `*Sync`) makes a trivial `/ping` wait 350 to 550 ms at the median. Native async versions run on libuv's thread pool: ping stays at ~2 ms, and logins/s ≈ 4 threads / 52 ms ≈ 77/s matches. **`bcryptjs.compare` has an async API but still computes on the main thread.** Do NOT compare bcrypt-10 and scrypt defaults as "faster = better": the cost parameters are not equivalent in security.

## 3. JWT verify vs a Redis session lookup (`npm run bench:jwt`), median of 5 batches of 20,000 ops, median of 3 runs
| check | per request |
|---|---|
| JWT verify HS256 | 12.6 us |
| JWT verify RS256 (2048-bit key) | 13.0 us |
| Redis GET of a session key (awaited one by one, loopback) | 92.9 us |

About 7x, on loopback; a real network hop adds to the Redis number. This says nothing about revocation: a JWT cannot be revoked before it expires unless you add a lookup (a denylist) back.

## 4. Refresh-token rotation with reuse detection (`npm test`)
`refresh.mjs` + `refresh.test.mjs`, 3 tests passing: rotation issues a new token and the old one dies; replaying an old token revokes the whole family (including the legitimate user's newer token); unknown tokens are rejected. In memory only: **not** tested with concurrent refreshes (two tabs refreshing at once will trip the reuse detector: a real design problem, say so in the video).
