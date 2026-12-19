# fetch() hangs when the other service stalls

Local server accepts the request and never answers (`/silent`), or sends headers + one chunk and never ends (`/stall`).
Node's global `fetch` without a timeout vs `AbortSignal.timeout(2000)`.

Run (about 50 s, Node built-ins only, server and clients are separate processes, all killed at the end):

    cd demos/v12/fetch-hang && node run.js

Files: `server.js`, `client.js`, `run.js`, `raw-run1..3.txt` (raw output), `BENCHMARK.md` (results).
