# Works on my Mac, `Cannot find module './Utils'` in Docker

`index.js` does `require('./Utils')` but the file is `utils.js`. macOS (APFS default) is case-insensitive, so it runs. The image's Linux filesystem is case-sensitive, so it throws `MODULE_NOT_FOUND`.

Run it (needs Docker + local `node:24-slim`, Node built-ins only):

    ./run.sh

Fix: `require('./utils')` (see `index.fixed.js`). Catch it before deploy on a Mac: `node check.js index.js` (exit 1 + message). `node --check` does not catch it.

Results and raw output: `BENCHMARK.md`. Note: a bind mount on Docker Desktop did NOT fail.
