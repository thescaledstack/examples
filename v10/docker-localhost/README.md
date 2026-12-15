# Works on my machine, ECONNREFUSED in Docker

Inside a container, `localhost` is the container itself, not your computer.

Shows 6 cases (host client, container -> localhost, container -> host.docker.internal with the host server on 0.0.0.0 and on 127.0.0.1, container -> container by name, container -> container by localhost).

Files: `server.js` (tiny HTTP server, port 3111), `client.js` (fetch, prints one JSON line), `run.sh` (runs everything 3 times, cleans up), `raw-output.txt` (output of the run in BENCHMARK.md).

Needs: Node, Docker Desktop, image `node:24-slim` already pulled. No installs.

Run (one command):

    ./run.sh | tee raw-output.txt

Scope: tested only on Docker Desktop for Mac (Apple Silicon). See BENCHMARK.md "Not tested".
