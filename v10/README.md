# v10: three "works on my machine, breaks in production" cases, measured

Each folder is a tiny demo with its own `README.md` (one command to run) and `BENCHMARK.md` (exact commands, raw output, three runs). Measured on an Apple Silicon Mac with Docker Desktop (Docker 29.8.1, `node:24-slim`) and Node 24; Linux servers were not tested.

| Folder | Problem | What it shows |
|---|---|---|
| [`docker-localhost`](docker-localhost) | `connect ECONNREFUSED 127.0.0.1:3111` from a container while the host server is up | `localhost` inside a container is the container itself; `host.docker.internal` and a service name work |
| [`tz-date`](tz-date) | The same event gets one date on an IST laptop and another on a UTC server | Local getters use the machine's timezone; `toLocaleDateString('en-CA', { timeZone })` gives the same key everywhere; 5.5 h of every IST day has another UTC date |
| [`exit137`](exit137) | Container killed with exit code 137 and no error message | With `--memory=256m` the kernel kills Node before V8 reports; `--max-old-space-size` makes it a readable error but not a fix; off-heap Buffers are unaffected |
