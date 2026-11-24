# v04 measurements (2026-11-24)

## Setup (read before quoting any number)
- Docker Desktop 29.8.1 on an Apple M4 Mac: a Linux **arm64 VM with 10 CPUs and 8 GB**. This is NOT a VPS. Everything here ran on one laptop; no real network, DNS or public IP.
- Next.js 16.4.6, NestJS 12.6.0, Node 24, Postgres 18 (alpine), nginx:alpine, mediasoup 3.32.2.
- The apps are minimal (one Next.js page, one NestJS endpoint with a Postgres query, the v03 SFU). Real apps are bigger.
- Not run by me (needs a real server and domain): UFW/firewall rules, DNS, Certbot / Let's Encrypt, SSH hardening.

## Image sizes (`docker image inspect`, MB)
| Image | Size |
|---|---|
| web (Next.js standalone, node:24-alpine) | 292 |
| api (NestJS, node:24-alpine, prod deps) | 266 |
| sfu (mediasoup, node:24-slim + worker) | 398 |
| db (postgres:18-alpine) | 425 |
| nginx:alpine | 102 |
Next.js image variants (S11): naive 2,401 / multi-stage slim 886 / standalone + alpine 292 / distroless 275. Base images: node:24-alpine 238, node:24-slim 349, distroless nodejs24 222.

## Stack behaviour
| What | Result |
|---|---|
| `docker compose --profile local-proxy up -d --wait` from `down -v` (images built, fresh database) | **17.1 s** until all containers healthy |
| Idle memory (`docker stats`, ~20 s after start, single sample) | db 90.6 MiB, api 84.8, sfu 55.5, web 49.1, nginx 11.3 |
| Next.js images, first HTTP 200 after `docker run` (image present) | 0.33 to 0.52 s (all four variants) |
| Node process in the api container exits (SIGTERM to PID 1) | Docker restarted it (`restart: unless-stopped`): healthy again after **10.5 s**, RestartCount 1 |
| `docker kill` on the api container | **NOT restarted** (stayed `Exited (137)`, RestartCount 0): Docker treats a manual kill/stop as intentional |
| `docker compose down` then `up` (no `-v`) | database kept: visits counter continued (18 -> 21) |
| `npm run test:stack` | PASS: HTTP->HTTPS 301, API health via Nginx, Next.js page reaches API + Postgres, 2-person mediasoup call over TLS through Nginx |

## Building mediasoup in Docker
- On Docker Desktop's kernel the downloaded **prebuilt mediasoup worker did not run** ("fetched mediasoup-worker prebuilt binary fails to run in this host") and mediasoup then tried to compile it, which failed on a stock `node:24-slim` (no Python/pip, no compiler).
- Fix in `sfu/Dockerfile`: compile in a full `node:24` stage (needs `python3-pip`, `PIP_BREAK_SYSTEM_PACKAGES=1`, `MEDIASOUP_SKIP_WORKER_PREBUILT_DOWNLOAD=true`), copy only the `mediasoup-worker` binary to the slim runtime image and point `MEDIASOUP_WORKER_BIN` at it.
- **That build took 1,933.6 s (32 minutes) from scratch** on this machine. A VPS kernel may accept the prebuilt binary (not tested), so the same build could be much faster there.

## Nginx and WebSockets (`npm run test:nginx`, nginx:alpine in Docker, 75 s idle window)
| Config | Handshake | Idle connection |
|---|---|---|
| A: `proxy_pass` only | fails, HTTP 426 | n/a |
| B: + `proxy_http_version 1.1`, `Upgrade`, `Connection` | ok | closed after 60.08 s (code 1006) |
| C: B + `proxy_read_timeout 3600s` | ok | still open at 75 s |

## Debugging a crashed service (`debug/run.sh`, Ubuntu 24.04 container with systemd, Node 24)
Outputs of `systemctl status`, `journalctl -u` and `ss -ltnp` for two crashes (missing `DATABASE_URL`, `EADDRINUSE`) are in `debug/captured-output.txt`.
