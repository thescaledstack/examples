# BENCHMARK: fetch() with a stalled server

## Environment
- Node v24.18.0, bundled undici 7.28.0 (printed by client.js), macOS on Apple Silicon, loopback 127.0.0.1.
- Run directly on the host (Docker not used). Not a Linux server, not tested over a real network.
- Command (3 separate runs, each capped by `timeout 60`, output saved verbatim):
  `cd demos/v12/fetch-hang && for i in 1 2 3; do timeout 60 node run.js > raw-run$i.txt 2>&1; echo "exit=$?" >> raw-run$i.txt; done`
- Single run: `cd demos/v12/fetch-hang && node run.js`. Raw output of all 3 runs: `raw-run1.txt`, `raw-run2.txt`, `raw-run3.txt`.

## Undici default headersTimeout (verified offline from Node's own runtime)
Read from the source Node ships internally: `process.binding('natives')['internal/deps/undici/undici']`, lines:

    9340: this[kBodyTimeout] = bodyTimeout != null ? bodyTimeout : 3e5;
    9341: this[kHeadersTimeout] = headersTimeout != null ? headersTimeout : 3e5;

So defaults are 3e5 = 300000 ms (5 min) for both headersTimeout and bodyTimeout. Only read from source; the 300 s expiry itself was NOT observed (watchdog is 45 s).

## Case 1: server accepts, never answers (`/silent`), no timeout, 45 s watchdog
| run | still pending at 30 s | still pending at 45 s | server saw close |
|---|---|---|---|
| 1 | `t=30s still pending=true (elapsed 30004ms)` | `t=45s still pending=true (elapsed 45003ms)` | `connection closed after 44991ms` (watchdog exit) |
| 2 | `t=30s still pending=true (elapsed 30003ms)` | `t=45s still pending=true (elapsed 45002ms)` | `connection closed after 44988ms` |
| 3 | `t=30s still pending=true (elapsed 30002ms)` | `t=45s still pending=true (elapsed 45002ms)` | `connection closed after 44997ms` |

fetch never settled: no response, no error, until my own watchdog killed the client.

## Case 1 fix: `fetch(url, { signal: AbortSignal.timeout(2000) })`
Raw line, identical in all 3 runs except elapsed:

    client[silent,fix]: ERROR name=TimeoutError message=The operation was aborted due to timeout code=23 ctor=DOMException elapsed=2004ms

| run | elapsed | server-side `connection closed after` |
|---|---|---|
| 1 | 2004 ms | 1988 ms |
| 2 | 2005 ms | 1989 ms |
| 3 | 2007 ms | 1988 ms |
| median | 2005 ms | 1988 ms |

Error: name `TimeoutError`, message `The operation was aborted due to timeout`, code `23`, constructor `DOMException`. The socket is closed on the server side too. I used a single signal; `AbortSignal.any` was not needed or used.

## Case 2: headers + one chunk, then stall (`/stall`), `await res.text()`
No timeout, 45 s watchdog (headers arrive fast; the body read hangs):

| run | headers received | body read at 30 s | at 45 s |
|---|---|---|---|
| 1 | `after 20ms status=200` | `still pending=true (elapsed 30003ms)` | `still pending=true (elapsed 45003ms)` |
| 2 | `after 21ms status=200` | `still pending=true (elapsed 30003ms)` | `still pending=true (elapsed 45002ms)` |
| 3 | `after 21ms status=200` | `still pending=true (elapsed 30003ms)` | `still pending=true (elapsed 45003ms)` |

With `AbortSignal.timeout(2000)` passed to `fetch` (same signal covers the later `res.text()`):

    client[stall,fix]: headers received after 18ms status=200
    client[stall,fix]: ERROR name=TimeoutError message=The operation was aborted due to timeout code=23 ctor=DOMException elapsed=2006ms

| run | headers | error elapsed | server-side close |
|---|---|---|---|
| 1 | 18 ms | 2006 ms | 1990 ms |
| 2 | 29 ms | 2005 ms | 1981 ms |
| 3 | 19 ms | 2008 ms | 1990 ms |
| median | 19 ms | 2006 ms | 1990 ms |

Yes: the same `AbortSignal.timeout` stops the body read too; `res.text()` rejects with the same TimeoutError at about 2 s after the fetch started (the timer starts at signal creation, not at headers).

## Cleanup
Server and clients are child processes of run.js, killed with SIGKILL at the end (and on the 60 s cap). After the runs, `pgrep -fl "node (server|client).js"` found none of mine. All 3 runs ended `exit=0`, the 60 s cap was never hit.

## Limits
- Loopback only; real networks (proxies, load balancers with their own idle timeouts) untested.
- The 300 s default timeout firing was not observed, only its value in source.
- Other runtimes (Bun, Deno, node-fetch, axios) and other Node versions untested.
- Docker not used; Docker Desktop on macOS behavior untested.
