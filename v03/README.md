# v03: multi-party video with mediasoup

A small, real SFU video-call app: Node.js + mediasoup server, React + mediasoup-client browser app, and a mesh mode for comparison.
Versions pinned in `package.json`: mediasoup 3.32, mediasoup-client 3.26, React 19, Node 24.

```
npm install
npm run build        # React client -> client/dist
npm start            # http://127.0.0.1:3000/?room=demo   (open it in 2-3 tabs, allow camera)
npm test             # end-to-end: 3 headless Chrome peers with a fake camera (needs Google Chrome installed)
```
npm may print an `allow-scripts` warning for mediasoup's postinstall. If the worker binary is missing (`Error: mediasoup-worker not found`), run `npm rebuild mediasoup`.

URL options: `?room=NAME`, `?mode=mesh` (peer-to-peer comparison, default is `sfu`), `?auto=1` (join immediately).

## Layout
| Path | What |
|---|---|
| `server/sfu.mjs` | Workers (one per core), Rooms (one Router each), Peers, transport creation |
| `server/index.mjs` | HTTP static + WebSocket signaling (`join`, `createTransport`, `connectTransport`, `produce`, `consume`, `resume`) |
| `server/config.mjs` | Everything you change for a VPS: `LISTEN_IP`, `ANNOUNCED_ADDRESS`, `RTC_MIN_PORT`/`RTC_MAX_PORT`, `WEBRTC_SERVER_PORT`, `NUM_WORKERS` |
| `client/src/sfu.js` | mediasoup-client: Device, send/recv transports, produce, consume |
| `client/src/mesh.js` | plain `RTCPeerConnection` mesh, for the comparison |
| `test/e2e.mjs` | joins 3 peers, checks 6 producers / 12 consumers, then one leaves |
| `bench/bench.mjs` | mesh vs SFU: upload, CPU, frame rate for N participants |
| `bench/ports.mjs` | how many UDP/TCP ports the worker opens, and what happens when the range runs out |

## Run it on a VPS (preview of L4)
```
LISTEN_IP=0.0.0.0 ANNOUNCED_ADDRESS=<public ip> RTC_MIN_PORT=40000 RTC_MAX_PORT=40100 npm start
# firewall: allow tcp 3000 (or your reverse proxy), and udp+tcp 40000-40100
```
Browsers only allow the camera on `https://` or `localhost`, so put the app behind TLS (Nginx + Certbot, covered in L4).

## Benchmark
See `BENCHMARK.md` for the setup, results and caveats. Reproduce: `NS=2,3,4,5,6,8,10,12 REPEATS=3 TAG=final npm run bench`.
