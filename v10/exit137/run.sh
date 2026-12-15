#!/bin/bash
# usage: ./run.sh   (needs docker, image node:24-slim, no network)
cd "$(dirname "$0")"
IMG=node:24-slim
dr(){ docker run --rm -v "$PWD:/app:ro" -w /app "$@"; }
echo "### docker $(docker --version) | image $IMG"
echo "### (1) limits"
for M in 256m 1g none; do
  echo "--- memory=$M"
  if [ $M = none ]; then dr $IMG node limits.js; else dr --memory=$M --memory-swap=$M $IMG node limits.js; fi
done
# bounded detached run: --name, wait max 60s, inspect, rm -f
bounded(){ # name, extra docker args..., then node args
  N=$1; shift
  docker rm -f $N >/dev/null 2>&1
  docker run -d --name $N -v "$PWD:/app:ro" -w /app "$@" >/dev/null
  timeout 60 docker wait $N >/dev/null || { echo "TIMEOUT 60s, killing"; docker kill $N >/dev/null; }
  L=$(docker logs $N 2>&1)
  echo "last stdout: $(echo "$L" | grep -E '^(offheap|heapUsed)' | tail -1)"
  echo "$L" | grep -E 'FATAL|Reached|Mark-Compact|Scavenge' | tail -3 | cut -c1-200
  echo "inspect: OOMKilled=$(docker inspect -f '{{.State.OOMKilled}}' $N) ExitCode=$(docker inspect -f '{{.State.ExitCode}}' $N)"
  docker rm -f $N >/dev/null
}
echo "### (2) off-heap Buffer, memory=256m"
bounded v10-off --memory=256m --memory-swap=256m $IMG node offheap.js
echo "### (3) JS heap, memory=256m"
TAILN=12 bounded v10-heap --memory=256m --memory-swap=256m $IMG node heap.js
echo "### (4a) fix on heap: --max-old-space-size=150, memory=256m"
TAILN=12 bounded v10-heapfix --memory=256m --memory-swap=256m $IMG node --max-old-space-size=150 heap.js
echo "### (4b) fix on off-heap: --max-old-space-size=150 (does it matter?)"
bounded v10-offfix --memory=256m --memory-swap=256m $IMG node --max-old-space-size=150 offheap.js
