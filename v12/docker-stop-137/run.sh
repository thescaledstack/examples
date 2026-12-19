#!/bin/bash
# usage: ./run.sh   -> 1 round of 4 variants (call it 3 times), prints elapsed seconds + exit code of `docker stop`
cd "$(dirname "$0")"
IMG=node:24-slim
trial() { # name script extra-run-flags
  local n=$1 f=$2 x=$3 sa=$4   # sa = extra args for docker stop (empty = default timeout)
  docker rm -f "$n" >/dev/null 2>&1
  timeout 60 docker run -d --name "$n" $x -v "$PWD/$f:/app/server.js:ro" "$IMG" node /app/server.js >/dev/null
  for i in $(seq 1 50); do docker logs "$n" 2>&1 | grep -q listening && break; sleep 0.1; done
  # one node process: monotonic timer (performance.now) around `docker stop` (default grace, about 3 s on this machine)
  local res; res=$(node -e 'const t=performance.now();const r=require("child_process").spawnSync("docker",["stop",...process.argv.slice(1,-1),process.argv.at(-1)],{encoding:"utf8",timeout:60000});console.log(((performance.now()-t)/1000).toFixed(3)+" "+(r.stdout+r.stderr).trim())' -- $sa "$n")
  local el=${res%% *} out=${res#* }
  local ec; ec=$(docker inspect -f '{{.State.ExitCode}}' "$n")
  local st; st=$(docker inspect -f '{{.State.Status}} oom={{.State.OOMKilled}}' "$n")
  printf '%s | docker stop printed: %s | elapsed_s=%s | ExitCode=%s | %s\n' "$n" "$out" \
    "$el" "$ec" "$st"
  echo "  container logs:"; docker logs "$n" 2>&1 | sed 's/^/    /'
  docker rm -f "$n" >/dev/null
}
trial v1-plain      server.js         ""
trial v2-sigterm    server-sigterm.js ""
trial v3-init-plain server.js         "--init"
trial v4-plain-t10   server.js         "" "-t 10"   # explicit 10 s grace, for comparison
