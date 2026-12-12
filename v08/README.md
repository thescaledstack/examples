# v08: how big should a Postgres connection pool be?

Measured demos for The Scaled Stack (script `scripts/v08-postgres-pool-size-measured.md`). Results and caveats: [BENCHMARK.md](BENCHMARK.md).

```bash
npm install
npm run up             # Postgres 18 in Docker (local, throwaway data), port 56438
npm run bench:connect  # new connection per request vs pooled
npm run bench:size     # pool size 1..128 with 64 clients (about 3 minutes)
npm run bench:littles  # Little's Law: open loop 400 req/s, pool 2..8
npm run bench:hold     # slow external call inside a transaction vs after it
npm run down
```
Needs Node 22+ and Docker. Numbers depend on your machine (client and database share the CPUs here): compare shapes, not absolutes.
