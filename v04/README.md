# v04: deploy Next.js + NestJS + mediasoup + Postgres with Docker and Nginx

Apps in Docker Compose, Nginx in front. Versions: Next.js 16, NestJS 12, Postgres 18, mediasoup 3.32, Node 24. See `BENCHMARK.md` for measurements and caveats (everything was tested on a laptop, not a VPS).

```
cp .env.example .env                       # set POSTGRES_PASSWORD
./nginx/make-local-cert.sh                  # self-signed cert for local rehearsal only
docker compose --profile local-proxy up -d --build --wait    # first build compiles the mediasoup worker: it can take a long time
npm install && npm run test:stack          # smoke test (needs Google Chrome)
```
Open `https://app.localhost:8443` (Next.js + API + database) and `https://call.localhost:8443/?room=demo` (video call). Your browser will warn about the self-signed certificate.

| Path | What |
|---|---|
| `docker-compose.yml` | db, api, web, sfu (+ optional local `nginx` profile); apps bind to `127.0.0.1` |
| `api/`, `web/`, `sfu/` | NestJS API, Next.js app (4 Dockerfiles to compare image sizes), mediasoup SFU (a copy of `../v03`) |
| `nginx/app.conf.template` | the Nginx server blocks (HTTPS, WebSocket headers, `proxy_read_timeout`) |
| `test/` | `stack.mjs` (smoke test), `nginx-ws.mjs` (WebSocket behaviour behind Nginx) |
| `debug/` | an Ubuntu + systemd container that reproduces two Node crashes (`run.sh`) |

## On a VPS (not tested by the author, see the L4 script's checklist)
Set `PUBLIC_IP` (the server's public IP) in `.env`, open UDP+TCP `40000-40019` and TCP 80/443 in the firewall, install Nginx on the host with `app.conf.template` (variables replaced, `UPSTREAM_HOST=127.0.0.1`) and run Certbot for your domains.
