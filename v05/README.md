# v05: Redis caching, stampede, rate limiting, KEYS vs SCAN

Measured demos for The Scaled Stack week 5 (L5 + S13 to S15). Results and caveats: [BENCHMARK.md](BENCHMARK.md).

```bash
npm install
npm run up              # Postgres 18 + Redis 8 in Docker, seeds 2,000,000 orders
npm run bench:cache     # L5: cache-aside vs no cache (autocannon)
npm run bench:stampede  # S13 / L5: 200 concurrent requests on an empty key, naive vs single-flight
npm run bench:ratelimit # S14: fixed window vs sliding window around a window boundary
npm run bench:keys      # S15: KEYS vs SCAN on 1,000,000 keys
npm run down            # remove containers and data
```
Needs Node 22+ and Docker. Ports used: 55435 (Postgres), 56379 (Redis), 3050 (bench server). Numbers depend on your machine: compare ratios.
