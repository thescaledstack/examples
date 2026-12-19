#!/bin/sh
# One command: ./run.sh   (3 runs of every case; needs node + docker, uses local node:24-slim only)
cd "$(dirname "$0")" || exit 1
IMG=node:24-slim
N=emfile-$$
trap 'docker rm -f "$N" >/dev/null 2>&1; rm -rf work-*' EXIT INT TERM
echo "node_host=$(node -v) image=$IMG docker_server=$(docker version --format '{{.Server.Version}} {{.Server.Os}}/{{.Server.Arch}}') macos=$(sw_vers -productVersion) kern.maxfilesperproc=$(sysctl -n kern.maxfilesperproc)"
echo "docker_node=$(docker run --rm --name "$N" $IMG node -v)"
# host: $1=label  $2=shell snippet that sets limits, then runs node
host() { printf '%s | ' "$1"; (eval "$2" 2>&1 | tr '\n' ' '); echo; }
# docker: $1=label $2=nofile value $3=node command
dock() { printf '%s | ' "$1"
  timeout 60 docker run --rm --name "$N" --ulimit nofile="$2:$2" -v "$PWD:/demo:ro" -w /tmp $IMG \
    sh -c 'echo "ulimit_soft=$(ulimit -Sn) ulimit_hard=$(ulimit -Hn)"; '"$3" 2>&1 | tr '\n' ' '; echo
  docker rm -f "$N" >/dev/null 2>&1; }
main() {
for r in 1 2 3; do
  echo "=== RUN $r ==="
  host "host as-is"                      'echo "ulimit_soft=$(ulimit -Sn) ulimit_hard=$(ulimit -Hn)"; timeout 60 node open-until-emfile.js'
  host "host soft=256 hard=unlimited"    'ulimit -Sn 256; echo "ulimit_soft=$(ulimit -Sn) ulimit_hard=$(ulimit -Hn)"; timeout 60 node open-until-emfile.js'
  host "host soft=hard=256"              'ulimit -Sn 256; ulimit -Hn 256; echo "ulimit_soft=$(ulimit -Sn) ulimit_hard=$(ulimit -Hn)"; timeout 60 node open-until-emfile.js'
  host "host soft=hard=4096 (raised)"    'ulimit -Sn 4096; ulimit -Hn 4096; echo "ulimit_soft=$(ulimit -Sn) ulimit_hard=$(ulimit -Hn)"; timeout 60 node open-until-emfile.js'
  dock "docker nofile=256:256"   256   'node /demo/open-until-emfile.js'
  dock "docker nofile=1024:1024" 1024  'node /demo/open-until-emfile.js'
  dock "docker nofile=65536:65536 (fix 1: raise limit)" 65536 'node /demo/open-until-emfile.js'
  dock "docker nofile=256:256 code: unbounded Promise.all, 10000 files" 256 'node /demo/process-files.js unbounded 10000'
  dock "docker nofile=256:256 code: concurrency cap 100, 10000 files (fix 2)" 256 'node /demo/process-files.js bounded 10000 100'
  dock "docker nofile=65536:65536 code: unbounded Promise.all, 10000 files (fix 1 on the broken code)" 65536 'node /demo/process-files.js unbounded 10000'
  host "host soft=hard=65536 code: unbounded (fix 1 on the broken code)" 'ulimit -Sn 65536; ulimit -Hn 65536; echo "ulimit_soft=$(ulimit -Sn) ulimit_hard=$(ulimit -Hn)"; timeout 60 node process-files.js unbounded 10000'
  host "host soft=hard=256 code: unbounded" 'ulimit -Sn 256; ulimit -Hn 256; timeout 60 node process-files.js unbounded 10000'
  host "host soft=hard=256 code: cap 100"   'ulimit -Sn 256; ulimit -Hn 256; timeout 60 node process-files.js bounded 10000 100'
done
}
main 2>&1 | sed "s#$PWD#<demo-dir>#g"
