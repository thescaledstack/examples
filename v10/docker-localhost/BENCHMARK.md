# BENCHMARK

## Versions (from the first line of raw output)

    versions: host node v24.18.0; container v24.22.3; docker 29.8.1 linux/arm64; macOS 27.2.1

Image: `node:24-slim` (local, not pulled). Host: Apple Silicon Mac, Docker Desktop. Container node (v24.22.3) differs from host node (v24.18.0).

## Command

    cd demos/v10/docker-localhost && ./run.sh 2>&1 | tee raw-output.txt

`run.sh` does 3 full runs in one invocation (RUN 1, 2, 3). Elapsed ms is measured inside `client.js` around `fetch()` only (no `docker run` startup).

## Results (all 3 runs; median for elapsedMs)

| Case | Run 1 | Run 2 | Run 3 | Outcome (identical in all 3 runs) | Median elapsedMs |
|---|---|---|---|---|---|
| [0] host client -> localhost:3111 | 39.1 | 19.9 | 20.3 | ok, "hello from my-mac" | 20.3 |
| [1] container -> localhost:3111 | 19.4 | 18.8 | 19.1 | `fetch failed` / `connect ECONNREFUSED 127.0.0.1:3111` (code ECONNREFUSED) | 19.1 |
| [2] container -> host.docker.internal:3111, host server on 0.0.0.0 | 30.5 | 25.2 | 26.1 | ok, resolved 192.168.65.254 | 26.1 |
| [3] container -> host.docker.internal:3111, host server on 127.0.0.1 | 31.7 | 36.7 | 29.6 | ok, resolved 192.168.65.254 (it WORKED) | 31.7 |
| [4a] container -> http://api:3111 (user-defined network) | 30.7 | 24.7 | 26.7 | ok, resolved 172.19.0.2 | 26.7 |
| [4b] container -> http://localhost:3111 (same network) | 17.2 | 19.2 | 16.7 | `fetch failed` / `connect ECONNREFUSED 127.0.0.1:3111` | 17.2 |

## What is true

- Hypothesis confirmed: case 1 and 4b fail with exactly `connect ECONNREFUSED 127.0.0.1:3111` in about 19 ms (median 19.1 ms), not a timeout. The host server was running and healthy at the same moment (case 0 and case 2 succeeded against it).
- Hypothesis NOT confirmed: case 3 (host server bound only to 127.0.0.1) did NOT fail on Docker Desktop for Mac. `host.docker.internal` reached it in all 3 runs. Do not claim "bind to 0.0.0.0 is required" from this test; on this setup it was not.
- Container-to-container by name (`http://api:3111`) worked; the server answered with its container id as hostname.

## Raw output lines (verbatim, from raw-output.txt)

```
versions: host node v24.18.0; container v24.22.3; docker 29.8.1 linux/arm64; macOS 27.2.1
=== RUN 1 ===
[0] HOST client -> http://localhost:3111 (host server bound 0.0.0.0)
{"url":"http://localhost:3111","node":"v24.18.0","resolved":["::1","127.0.0.1"],"ok":true,"body":"hello from my-mac","elapsedMs":39.1}
[1] CONTAINER -> http://localhost:3111 (host server bound 0.0.0.0)
{"url":"http://localhost:3111","node":"v24.22.3","resolved":["::1","127.0.0.1"],"ok":false,"message":"fetch failed","causeName":"Error","causeCode":"ECONNREFUSED","causeMessage":"connect ECONNREFUSED 127.0.0.1:3111","elapsedMs":19.4}
[2] CONTAINER -> http://host.docker.internal:3111 (host server bound 0.0.0.0)
{"url":"http://host.docker.internal:3111","node":"v24.22.3","resolved":["192.168.65.254"],"ok":true,"body":"hello from my-mac","elapsedMs":30.5}
[3] CONTAINER -> http://host.docker.internal:3111 (host server bound 127.0.0.1)
{"url":"http://host.docker.internal:3111","node":"v24.22.3","resolved":["192.168.65.254"],"ok":true,"body":"hello from my-mac","elapsedMs":31.7}
[4a] CONTAINER client on v10net -> http://api:3111 (server container named api)
{"url":"http://api:3111","node":"v24.22.3","resolved":["172.19.0.2"],"ok":true,"body":"hello from 60e2b0dfd204","elapsedMs":30.7}
[4b] CONTAINER client on v10net -> http://localhost:3111
{"url":"http://localhost:3111","node":"v24.22.3","resolved":["::1","127.0.0.1"],"ok":false,"message":"fetch failed","causeName":"Error","causeCode":"ECONNREFUSED","causeMessage":"connect ECONNREFUSED 127.0.0.1:3111","elapsedMs":17.2}
=== RUN 2 ===
[0] HOST client -> http://localhost:3111 (host server bound 0.0.0.0)
{"url":"http://localhost:3111","node":"v24.18.0","resolved":["::1","127.0.0.1"],"ok":true,"body":"hello from my-mac","elapsedMs":19.9}
[1] CONTAINER -> http://localhost:3111 (host server bound 0.0.0.0)
{"url":"http://localhost:3111","node":"v24.22.3","resolved":["::1","127.0.0.1"],"ok":false,"message":"fetch failed","causeName":"Error","causeCode":"ECONNREFUSED","causeMessage":"connect ECONNREFUSED 127.0.0.1:3111","elapsedMs":18.8}
[2] CONTAINER -> http://host.docker.internal:3111 (host server bound 0.0.0.0)
{"url":"http://host.docker.internal:3111","node":"v24.22.3","resolved":["192.168.65.254"],"ok":true,"body":"hello from my-mac","elapsedMs":25.2}
[3] CONTAINER -> http://host.docker.internal:3111 (host server bound 127.0.0.1)
{"url":"http://host.docker.internal:3111","node":"v24.22.3","resolved":["192.168.65.254"],"ok":true,"body":"hello from my-mac","elapsedMs":36.7}
[4a] CONTAINER client on v10net -> http://api:3111 (server container named api)
{"url":"http://api:3111","node":"v24.22.3","resolved":["172.19.0.2"],"ok":true,"body":"hello from e134c0934d9d","elapsedMs":24.7}
[4b] CONTAINER client on v10net -> http://localhost:3111
{"url":"http://localhost:3111","node":"v24.22.3","resolved":["::1","127.0.0.1"],"ok":false,"message":"fetch failed","causeName":"Error","causeCode":"ECONNREFUSED","causeMessage":"connect ECONNREFUSED 127.0.0.1:3111","elapsedMs":19.2}
=== RUN 3 ===
[0] HOST client -> http://localhost:3111 (host server bound 0.0.0.0)
{"url":"http://localhost:3111","node":"v24.18.0","resolved":["::1","127.0.0.1"],"ok":true,"body":"hello from my-mac","elapsedMs":20.3}
[1] CONTAINER -> http://localhost:3111 (host server bound 0.0.0.0)
{"url":"http://localhost:3111","node":"v24.22.3","resolved":["::1","127.0.0.1"],"ok":false,"message":"fetch failed","causeName":"Error","causeCode":"ECONNREFUSED","causeMessage":"connect ECONNREFUSED 127.0.0.1:3111","elapsedMs":19.1}
[2] CONTAINER -> http://host.docker.internal:3111 (host server bound 0.0.0.0)
{"url":"http://host.docker.internal:3111","node":"v24.22.3","resolved":["192.168.65.254"],"ok":true,"body":"hello from my-mac","elapsedMs":26.1}
[3] CONTAINER -> http://host.docker.internal:3111 (host server bound 127.0.0.1)
{"url":"http://host.docker.internal:3111","node":"v24.22.3","resolved":["192.168.65.254"],"ok":true,"body":"hello from my-mac","elapsedMs":29.6}
[4a] CONTAINER client on v10net -> http://api:3111 (server container named api)
{"url":"http://api:3111","node":"v24.22.3","resolved":["172.19.0.2"],"ok":true,"body":"hello from 61bdf7c81ee6","elapsedMs":26.7}
[4b] CONTAINER client on v10net -> http://localhost:3111
{"url":"http://localhost:3111","node":"v24.22.3","resolved":["::1","127.0.0.1"],"ok":false,"message":"fetch failed","causeName":"Error","causeCode":"ECONNREFUSED","causeMessage":"connect ECONNREFUSED 127.0.0.1:3111","elapsedMs":16.7}
```

## Not tested / limits

- Case 3 result is specific to Docker Desktop for Mac. I did not investigate the mechanism (not measured). NOT tested on a Linux Docker Engine host, where a 127.0.0.1-only server is expected (untested here) to behave differently. Do not state the Linux behavior as measured.
- Linux hosts: `host.docker.internal` is not defined by default; `--add-host=host.docker.internal:host-gateway` is the commonly documented workaround. NOT tested (no Linux host here).
- `--network host`, Docker Compose, Windows/WSL2 Docker Desktop: not tested.
- Resolved IPs (192.168.65.254, 172.19.0.2) and the `my-mac` hostname are specific to this machine.
- The container's lookup of `localhost` listed `::1` first and then `127.0.0.1`, but the error shown names only `127.0.0.1:3111`; I did not investigate IPv6 further.
- elapsedMs excludes container startup; only 3 runs, one sample per case per run, small-sample numbers on a single laptop.
- Containers/network started (`api`, `v10net`) were removed by `run.sh` on exit; verified none left, nothing listening on 3111.
