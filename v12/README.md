# v12: five more "works on my machine, breaks in production" cases, measured

Each folder is a tiny demo with its own `README.md` (one command to run) and `BENCHMARK.md` (commands, raw output, three runs). Node built-ins only. Measured on an Apple Silicon Mac with Node 24 and Docker Desktop (Docker 29.8.1, `node:24-slim`); a real Linux server was not tested.

| Folder | Problem | What it shows |
|---|---|---|
| [`case-sensitivity`](case-sensitivity) | `Cannot find module './Utils'` only in the Docker image | The default Mac disk ignores case, the image does not; a bind mount hides the bug; a small check script catches it |
| [`docker-stop-137`](docker-stop-137) | `docker stop` ends in exit code 137 | No SIGTERM handler: killed after the grace period (about 3 s here); handler: exit 0 in about 0.1 s; `--init`: fast, but exit 143 |
| [`emfile`](emfile) | `EMFILE: too many open files` | Unbounded `Promise.all` on 10,000 files fails at a limit of 256; 100 at a time completes all of them |
| [`redos`](redos) | A 37-character input freezes the server for about 2 s | Nested quantifier, blocked event loop; removing it fixes it; a 254-character limit does not |
| [`fetch-hang`](fetch-hang) | `fetch()` still pending after 45 s | `AbortSignal.timeout()` rejects with `TimeoutError`, also when the body stalls after a 200 |
