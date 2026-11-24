# v03 measurements (2026-11-24)

Reproduce: `NS=2,3,4,5,6,8 MODES=mesh,sfu REPEATS=3 TAG=final npm run bench`, then `node bench/report.mjs`. Ports: `npm run ports`. Test: `npm test`.

## Setup (read this before quoting any number)
- Apple M4 (10 cores), macOS 27.2.1, Node 24.18.0, Google Chrome 158.0.8127.88 (headless), mediasoup 3.32.2, mediasoup-client 3.26.0.
- **One machine, loopback.** N Chrome pages in one headless browser, each with Chrome's **fake camera** (`--use-fake-device-for-media-stream`, requested 640x480 @ 30 fps), all joining one room. Server (1 mediasoup worker) on the same machine. No real network, no packet loss, no TURN.
- 8 s warm-up, then a 20 s window. Median of 3 runs per cell. Chrome sometimes died at start-up; the harness relaunched and the run was repeated (never averaged with a dead run).
- Upload/download = RTP bytes from `getStats()` (video only, all outbound/inbound-rtp), averaged over the pages. CPU = CPU-time delta of all Chrome processes of that run (all pages together) and, for SFU, the Node server + mediasoup worker.
- VP8 (Chrome default), single encoding per stream (no simulcast), no bitrate caps.
- **Not measured:** 10 or more participants (headless Chrome kept dying with 10 pages, in both modes), real cameras, HD video, simulcast, packet loss, a remote server.

## Bandwidth: what each browser uploads and downloads
| Participants | Mesh: uploads per user | Mesh: upload/user | SFU: uploads per user | SFU: upload/user | Mesh: download/user | SFU: download/user |
|---|---|---|---|---|---|---|
| 2 | 1 | 479 kbps | 1 | 470 kbps | 479 kbps | 470 kbps |
| 3 | 2 | 956 kbps | 1 | 470 kbps | 956 kbps | 941 kbps |
| 4 | 3 | 1434 kbps | 1 | 474 kbps | 1434 kbps | 1421 kbps |
| 5 | 4 | 1912 kbps | 1 | 471 kbps | 1912 kbps | 1883 kbps |
| 6 | 5 | 2390 kbps | 1 | 466 kbps | 2390 kbps | 2330 kbps |
| 8 | 7 | 3347 kbps | 1 | 465 kbps | 3347 kbps | 3258 kbps |

Reading: mesh upload grows with N-1 (about 480 kbps per extra participant); SFU upload stays about 470 kbps. **Download is the same in both**: every participant still receives N-1 streams. An SFU saves upload and encoding, not download.

## CPU and frame rate
| Participants | Mesh: browsers (CPU cores, all pages) | SFU: browsers (CPU cores, all pages) | SFU: server (CPU cores) | Mesh: encoded fps/stream | SFU: encoded fps/stream | Quality limited by |
|---|---|---|---|---|---|---|
| 2 | 0.64 | 0.61 | 0.02 | 20.0 | 20.0 | nothing |
| 3 | 0.98 | 0.99 | 0.04 | 20.0 | 20.0 | nothing |
| 4 | 1.40 | 1.20 | 0.05 | 20.0 | 20.0 | nothing |
| 5 | 2.01 | 1.35 | 0.05 | 20.0 | 20.0 | nothing |
| 6 | 2.50 | 1.61 | 0.07 | 20.0 | 20.0 | nothing |
| 8 | 3.72 | 2.08 | 0.09 | 20.0 | 20.0 | nothing |

Reading: on this machine **mesh did not "fail"** at 5 users: frame rate stayed 20 fps and Chrome reported no quality limitation. What grew was upload and CPU: at 8 participants mesh used 3.72 cores vs 2.08 for SFU (the browsers encode 7 streams instead of 1), and the whole SFU server used 0.09 cores for 8 users. An M4 is far stronger than a typical laptop or phone, so treat the CPU numbers as a lower bound for the problem, not as a typical user's experience.

## Ports (`bench/ports.mjs`, loopback, 1 worker, 2 transports per peer)
| Mode | Peers | Transports | UDP sockets | TCP listeners |
|---|---|---|---|---|
| Port range (`portRange` 40000-40100, UDP+TCP enabled) | 1 | 2 | 2 | 2 |
| | 2 | 4 | 4 | 4 |
| | 4 | 8 | 8 | 8 |
| | 8 | 16 | 16 | 16 |
| Single port (`WebRtcServer`, 44444) | 1 / 2 / 4 / 8 | 2 / 4 / 8 / 16 | 1 | 1 |

Range mode takes **one port per transport per protocol**. Exhaustion test: a 4-port range (40000-40003) created exactly 4 transports, then failed with `no more available ports [protocol:udp, ip:'127.0.0.1', numAttempt:4]`.

## End-to-end test (`npm test`)
3 peers: 3 peers / 6 producers / 12 consumers / 6 transports; after one leaves: 2 / 4 / 4 / 4.

## Bug found while benchmarking (worth telling in the video)
The first SFU client lost a participant's video when that participant's `newProducer` notification arrived before the client had finished creating its transports (an exception inside a notification handler is silent). Fix: queue early notifications and drain them after `join()`, and de-duplicate by `producerId` (`client/src/sfu.js`).
