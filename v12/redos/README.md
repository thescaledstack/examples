# ReDoS: a regex that works on test input hangs your Node server

Pattern `/^([a-zA-Z0-9]+)*@example\.com$/` on `"a" x n + "!"`: ~2.1 s at n=36, ~8.9 s at n=38, killed at 20 s for n=40.
While it runs, the server cannot answer `/health` (event loop blocked). Fix (a): remove the nested quantifier. Fix (b): length check, only effective if the limit is tiny.

Run (about 35 s, every match is killable, bounded by timeout):

    cd demos/v12/redos && timeout 60 node bench.js

Server blocking demo (about 3 s): `timeout 30 node health.js`

Results: BENCHMARK.md. Files: bench.js, server.js, health.js, runs/.
