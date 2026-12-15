# Node in a memory-limited container: exit 137

Shows (Docker Desktop, node:24-slim): what Node sees under `--memory`, how off-heap and JS-heap allocation die at 256m, and one tested fix (`--max-old-space-size=150`).

Run: `./run.sh`  (needs Docker + local `node:24-slim`; no network; each container waits max 60 s; containers are removed with `docker rm -f`)

Files: `limits.js` (prints heap limit / totalmem / constrainedMemory), `offheap.js` (16 MB Buffers, filled, kept), `heap.js` (arrays of objects, kept), `run.sh`, `run1-3.txt` (raw output), `BENCHMARK.md`.
