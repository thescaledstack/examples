# v02: PostgreSQL vs MongoDB, plus the Week 2 Shorts

Node 24+. `npm i`, then start the databases (all local, throwaway):

```bash
# Postgres 18 and MongoDB 8 (single-node replica set, required for transactions)
docker run -d --name scaled-pg -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=v02 -p 5434:5432 postgres:18
docker run -d --name scaled-mongo -p 27017:27017 mongo:8 --replSet rs0 --bind_ip_all
docker exec scaled-mongo mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
```

| Script | Video | Command |
|---|---|---|
| `l2-bench.mjs` | PostgreSQL vs MongoDB for high-concurrency apps | `PG_URL=postgres://postgres@127.0.0.1:5434/v02 node l2-bench.mjs` (`STAGE=transfers` for only the transactions) |
| `s04-pool.mjs` | Postgres connection pooling | needs PgBouncer: `cd pgbouncer && pgbouncer -d pgbouncer.ini` (check the port in `pgbouncer.ini`; Postgres port 5433 by default), then `cd .. && CONC=150 node s04-pool.mjs`, then `CONC=150 node s04-pool.mjs` |
| `s05-mongo-embed.mjs` | MongoDB embedding vs referencing | `node s05-mongo-embed.mjs` |
| `s06-gist.mjs` | Postgres GiST index | `node s06-gist.mjs` (needs the `btree_gist` extension) |

Defaults point at Postgres on port 5433 (S4, S6) and MongoDB on 27017; override with `PG_URL`, `BOUNCER_URL`, `MONGO_URL`. Results and caveats: [BENCHMARK.md](BENCHMARK.md). Numbers are from one Apple M4; yours will differ.
