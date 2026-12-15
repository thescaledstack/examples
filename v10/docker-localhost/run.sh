#!/bin/bash
# One command: ./run.sh   (3 full runs; needs Docker Desktop + node:24-slim already local)
cd "$(dirname "$0")"; D="$PWD"; IMG=node:24-slim; NET=v10net
dc() { docker run --rm -v "$D":/app:ro -w /app "$@"; }
cleanup() { [ -n "$HPID" ] && kill "$HPID" 2>/dev/null; docker rm -f api >/dev/null 2>&1; docker network rm $NET >/dev/null 2>&1; }
trap cleanup EXIT
host_server() { HOST=$1 node server.js >/tmp/v10-host.log 2>&1 & HPID=$!; until grep -q listening /tmp/v10-host.log; do sleep 0.1; done; }
stop_host() { kill $HPID; wait $HPID 2>/dev/null; HPID=; }
echo "versions: host node $(node -v); container $(dc $IMG node -v); docker $(docker version --format '{{.Server.Version}} {{.Server.Os}}/{{.Server.Arch}}'); macOS $(sw_vers -productVersion)"
for run in 1 2 3; do
  echo "=== RUN $run ==="
  host_server 0.0.0.0
  echo "[0] HOST client -> http://localhost:3111 (host server bound 0.0.0.0)";            node client.js http://localhost:3111
  echo "[1] CONTAINER -> http://localhost:3111 (host server bound 0.0.0.0)";               dc $IMG node client.js http://localhost:3111
  echo "[2] CONTAINER -> http://host.docker.internal:3111 (host server bound 0.0.0.0)";    dc $IMG node client.js http://host.docker.internal:3111
  stop_host; host_server 127.0.0.1
  echo "[3] CONTAINER -> http://host.docker.internal:3111 (host server bound 127.0.0.1)";  dc $IMG node client.js http://host.docker.internal:3111
  stop_host
  docker network create $NET >/dev/null
  docker run -d --name api --network $NET -e HOST=0.0.0.0 -v "$D":/app:ro -w /app $IMG node server.js >/dev/null
  until docker logs api 2>&1 | grep -q listening; do sleep 0.1; done
  echo "[4a] CONTAINER client on $NET -> http://api:3111 (server container named api)";  dc --network $NET $IMG node client.js http://api:3111
  echo "[4b] CONTAINER client on $NET -> http://localhost:3111";                          dc --network $NET $IMG node client.js http://localhost:3111
  docker rm -f api >/dev/null; docker network rm $NET >/dev/null
done
