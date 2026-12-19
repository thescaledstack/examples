# The Scaled Stack: code examples

Code for the [The Scaled Stack](https://www.youtube.com/@thescaledstack) YouTube channel (full-stack JavaScript: Node.js, NestJS, PostgreSQL, WebRTC, DevOps).

All numbers shown in the videos were measured on an Apple M4 (Node 24.18); your results will differ. Each folder has its own README or BENCHMARK file with the commands and raw results.

| Folder | Video | What it is |
|---|---|---|
| [`v01`](v01) | [NestJS vs Express: When Does Clean Architecture Actually Matter?](https://youtu.be/g0Nei68fLd8) | The same "place order" feature in Express and NestJS, tests, benchmark |
| [`s01-json-parse-blocking`](s01-json-parse-blocking) | One JSON.parse() Freezes Your Whole Node.js Server | Blocking parse vs worker thread, event loop delay |
| [`s03-cluster-module`](s03-cluster-module) | Scale Node.js Across All CPU Cores (cluster module) | `cluster` demo with a CPU-bound route |
| [`v02`](v02) | PostgreSQL vs MongoDB for High-Concurrency Apps (+ Shorts on pooling, embedding, GiST) | Benchmarks, deadlock demo, PgBouncer, GiST |
| [`v03`](v03) | Build a Multi-Party Video App with mediasoup, Node.js and React (+ Shorts on mesh vs SFU, mediasoup basics, UDP ports) | SFU server, React client, mesh comparison, end-to-end test, benchmarks |
| [`v04`](v04) | Deploy Next.js + NestJS + mediasoup + Postgres with Docker Compose and Nginx (+ Shorts on crash debugging, Next.js image size, Nginx WebSockets) | Compose stack, 4 Next.js Dockerfiles, Nginx config, tests, systemd crash demo |
| [`v05`](v05) | Redis caching in Node.js: from 19 to 22,000 requests per second (+ Shorts on cache stampede, rate limiting, KEYS vs SCAN) | Cache-aside, single-flight, fixed vs sliding-window rate limit, KEYS vs SCAN benchmarks |
| [`v06`](v06) | Node.js authentication under load: bcrypt, JWT and refresh tokens (+ Shorts on bcrypt cost factor, bcryptjs blocking the event loop, JWT vs Redis session) | Hash cost timing, login-vs-ping event loop benchmark, JWT vs Redis lookup, refresh-token rotation with tests |
| [`v07`](v07) | What MCP connectors and Skills cost an AI agent (AI series) | Tool-definition sizes of 6 MCP servers, token cost with 0/1/3/6 servers, idle Skill cost, read-only Postgres task, prompt-injection canary |
| [`v08`](v08) | How big should your Postgres connection pool be? (Node.js + pg) | Connection cost, pool size sweep 1 to 128, Little's Law check, holding a connection across a slow call |
| [`v09`](v09) | Fine-tuning vs a good prompt, on a MacBook | A tiny model from scratch, prompt baselines, QLoRA fine-tune of Qwen2.5-0.5B, seed and data-size experiments |
| [`v10`](v10) | Works locally, breaks in production | Docker localhost ECONNREFUSED, IST vs UTC dates, container exit 137 (three small measured demos) |
| [`v12`](v12) | Works locally, breaks in production, part 2 | Case-sensitive imports, docker stop and exit 137, EMFILE, a regex that freezes the server, fetch without a timeout |

## Run
Node 24+. In each project folder: `npm i`, then see its README.

## Notes
- No secrets in this repo. Database passwords in `docker-compose.yml` files are throwaway local values.
- Found a mistake? Open an issue.
