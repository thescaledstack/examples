# EMFILE: too many open files (works locally, breaks in production)

Shows the exact Node error, how it depends on the fd limit (macOS host vs `node:24-slim` with `--ulimit nofile`), and two fixes: raise the limit, or cap concurrency in the code.

Run (needs node + docker with the local `node:24-slim` image; nothing is installed or pulled):

    cd demos/v12/emfile && ./run.sh

Files: `open-until-emfile.js` (open /dev/null until it throws), `process-files.js` (10,000 files, `unbounded` vs `bounded` cap 100), `run.sh`, `raw-output.txt`, `BENCHMARK.md`.
