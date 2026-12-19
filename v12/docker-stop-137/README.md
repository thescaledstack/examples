# docker stop: 137 vs 0 vs 143 (Node as PID 1)

Plain `node server.js` as PID 1 ignores SIGTERM (no handler), so `docker stop` waits out the grace period, then SIGKILLs it: exit code 137.

Run (needs Docker + node:24-slim already local):

    ./demos/v12/docker-stop-137/run.sh     # one round; BENCHMARK.md holds 3 rounds

Files: `server.js` (no handler), `server-sigterm.js` (SIGTERM -> server.close() -> exit 0), `run.sh`, `raw-output.txt`.

Important: on this machine the DEFAULT `docker stop` grace was 3.1 s, not 10 s. 10 s only appeared with explicit `-t 10`. See BENCHMARK.md.
