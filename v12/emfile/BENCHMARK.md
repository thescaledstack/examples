# BENCHMARK: EMFILE

Command (3 runs are inside one invocation, each run executes every case; the raw output below came from `./run.sh > raw-output.txt` in that folder):

    cd demos/v12/emfile && ./run.sh

Versions: host Node v24.18.0, macOS 27.3 (Apple Silicon), kern.maxfilesperproc=61440, Docker server 29.8.1 linux/arm64, image node:24-slim with Node v24.22.3 (host and container Node versions differ).
Limits: Docker Desktop on macOS (Linux VM), not a Linux server. Each case bounded by `timeout 60`.

## Results (3 runs, all identical unless noted)

| Case | limit (soft/hard) | fds opened before EMFILE | first fd number returned |
|---|---|---|---|
| host as-is | 1048576 / unlimited | 61429 | 11 |
| host soft=256, hard unlimited | 256 / unlimited | 61429 | 11 |
| host soft=hard=256 | 256 / 256 | 245 | 11 |
| host soft=hard=4096 | 4096 / 4096 | 4085 | 11 |
| docker nofile=256:256 | 256 / 256 | 239 | 17 |
| docker nofile=1024:1024 | 1024 / 1024 | 1007 | 17 |
| docker nofile=65536:65536 | 65536 / 65536 | 65519 | 17 |

Difference to the limit, from the numbers: opened + first_fd = limit in every row where the limit is the ceiling (245+11=256, 4085+11=4096, 239+17=256, 1007+17=1024, 65519+17=65536). The first fd returned is the number of fds already open at start (stdio plus runtime-internal fds), so 11 on the host and 17 in this container. Host rows with a 256 soft limit and unlimited hard limit reach 61429, which is 61440 (kern.maxfilesperproc) minus 11: Node raised its own soft limit to the hard limit at startup, so `ulimit -n 256` alone did not reproduce the error on this host.

Error text (every row): `EMFILE: too many open files, open '/dev/null'` (code `EMFILE`).

## Code-side case: open+read+close 10,000 files, nofile=256

| Case | result | max open at once (run1/run2/run3, median) |
|---|---|---|
| docker 256, `Promise.all` over all 10,000 (unbounded) | FAIL EMFILE, done=0 | 235 / 237 / 236, median 236 |
| host soft=hard=256, unbounded | FAIL EMFILE, done=0 | 241 / 241 / 241, median 241 |
| docker 256, concurrency cap 100 | OK done=10000 | 100 / 100 / 100 |
| host soft=hard=256, cap 100 | OK done=10000 | 100 / 100 / 100 |
| docker 65536, unbounded (fix 1 on the broken code) | OK done=10000 | 10000 |
| host soft=hard=65536, unbounded (fix 1 on the broken code) | OK done=10000 | 10000 |

Why the unbounded version fails: all 10,000 `open` calls are queued before any `close`, so fds pile up until the limit.

## Not tested
Linux server host, systemd `LimitNOFILE`, Docker Compose `ulimits`, sockets, other Node versions, Windows. Only the local `node:24-slim` image was used.

## Raw output (full file, all 3 runs, host path replaced by `<demo-dir>`)

```
node_host=v24.18.0 image=node:24-slim docker_server=29.8.1 linux/arm64 macos=27.3 kern.maxfilesperproc=61440
docker_node=v24.22.3
=== RUN 1 ===
host as-is | ulimit_soft=1048576 ulimit_hard=unlimited first_fd=11 opened=61429 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
host soft=256 hard=unlimited | ulimit_soft=256 ulimit_hard=unlimited first_fd=11 opened=61429 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
host soft=hard=256 | ulimit_soft=256 ulimit_hard=256 first_fd=11 opened=245 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
host soft=hard=4096 (raised) | ulimit_soft=4096 ulimit_hard=4096 first_fd=11 opened=4085 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=256:256 | ulimit_soft=256 ulimit_hard=256 first_fd=17 opened=239 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=1024:1024 | ulimit_soft=1024 ulimit_hard=1024 first_fd=17 opened=1007 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=65536:65536 (fix 1: raise limit) | ulimit_soft=65536 ulimit_hard=65536 first_fd=17 opened=65519 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=256:256 code: unbounded Promise.all, 10000 files | ulimit_soft=256 ulimit_hard=256 mode=unbounded files=10000 done=0 max_open_at_once=235 result=FAIL code=EMFILE message=EMFILE: too many open files, open 'work-CzxEt1/238.txt' 
docker nofile=256:256 code: concurrency cap 100, 10000 files (fix 2) | ulimit_soft=256 ulimit_hard=256 mode=bounded files=10000 done=10000 max_open_at_once=100 result=OK 
docker nofile=65536:65536 code: unbounded Promise.all, 10000 files (fix 1 on the broken code) | ulimit_soft=65536 ulimit_hard=65536 mode=unbounded files=10000 done=10000 max_open_at_once=10000 result=OK 
host soft=hard=65536 code: unbounded (fix 1 on the broken code) | ulimit_soft=65536 ulimit_hard=65536 mode=unbounded files=10000 done=10000 max_open_at_once=10000 result=OK 
host soft=hard=256 code: unbounded | mode=unbounded files=10000 done=0 max_open_at_once=241 result=FAIL code=EMFILE message=EMFILE: too many open files, open 'work-arpUG3/244.txt' 
host soft=hard=256 code: cap 100 | mode=bounded files=10000 done=10000 max_open_at_once=100 result=OK 
=== RUN 2 ===
host as-is | ulimit_soft=1048576 ulimit_hard=unlimited first_fd=11 opened=61429 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
host soft=256 hard=unlimited | ulimit_soft=256 ulimit_hard=unlimited first_fd=11 opened=61429 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
host soft=hard=256 | ulimit_soft=256 ulimit_hard=256 first_fd=11 opened=245 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
host soft=hard=4096 (raised) | ulimit_soft=4096 ulimit_hard=4096 first_fd=11 opened=4085 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=256:256 | ulimit_soft=256 ulimit_hard=256 first_fd=17 opened=239 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=1024:1024 | ulimit_soft=1024 ulimit_hard=1024 first_fd=17 opened=1007 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=65536:65536 (fix 1: raise limit) | ulimit_soft=65536 ulimit_hard=65536 first_fd=17 opened=65519 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=256:256 code: unbounded Promise.all, 10000 files | ulimit_soft=256 ulimit_hard=256 mode=unbounded files=10000 done=0 max_open_at_once=237 result=FAIL code=EMFILE message=EMFILE: too many open files, open 'work-t7EZjq/239.txt' 
docker nofile=256:256 code: concurrency cap 100, 10000 files (fix 2) | ulimit_soft=256 ulimit_hard=256 mode=bounded files=10000 done=10000 max_open_at_once=100 result=OK 
docker nofile=65536:65536 code: unbounded Promise.all, 10000 files (fix 1 on the broken code) | ulimit_soft=65536 ulimit_hard=65536 mode=unbounded files=10000 done=10000 max_open_at_once=10000 result=OK 
host soft=hard=65536 code: unbounded (fix 1 on the broken code) | ulimit_soft=65536 ulimit_hard=65536 mode=unbounded files=10000 done=10000 max_open_at_once=10000 result=OK 
host soft=hard=256 code: unbounded | mode=unbounded files=10000 done=0 max_open_at_once=241 result=FAIL code=EMFILE message=EMFILE: too many open files, open 'work-d5B7gu/244.txt' 
host soft=hard=256 code: cap 100 | mode=bounded files=10000 done=10000 max_open_at_once=100 result=OK 
=== RUN 3 ===
host as-is | ulimit_soft=1048576 ulimit_hard=unlimited first_fd=11 opened=61429 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
host soft=256 hard=unlimited | ulimit_soft=256 ulimit_hard=unlimited first_fd=11 opened=61429 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
host soft=hard=256 | ulimit_soft=256 ulimit_hard=256 first_fd=11 opened=245 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
host soft=hard=4096 (raised) | ulimit_soft=4096 ulimit_hard=4096 first_fd=11 opened=4085 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=256:256 | ulimit_soft=256 ulimit_hard=256 first_fd=17 opened=239 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=1024:1024 | ulimit_soft=1024 ulimit_hard=1024 first_fd=17 opened=1007 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=65536:65536 (fix 1: raise limit) | ulimit_soft=65536 ulimit_hard=65536 first_fd=17 opened=65519 code=EMFILE message=EMFILE: too many open files, open '/dev/null' 
docker nofile=256:256 code: unbounded Promise.all, 10000 files | ulimit_soft=256 ulimit_hard=256 mode=unbounded files=10000 done=0 max_open_at_once=236 result=FAIL code=EMFILE message=EMFILE: too many open files, open 'work-YPuFUb/237.txt' 
docker nofile=256:256 code: concurrency cap 100, 10000 files (fix 2) | ulimit_soft=256 ulimit_hard=256 mode=bounded files=10000 done=10000 max_open_at_once=100 result=OK 
docker nofile=65536:65536 code: unbounded Promise.all, 10000 files (fix 1 on the broken code) | ulimit_soft=65536 ulimit_hard=65536 mode=unbounded files=10000 done=10000 max_open_at_once=10000 result=OK 
host soft=hard=65536 code: unbounded (fix 1 on the broken code) | ulimit_soft=65536 ulimit_hard=65536 mode=unbounded files=10000 done=10000 max_open_at_once=10000 result=OK 
host soft=hard=256 code: unbounded | mode=unbounded files=10000 done=0 max_open_at_once=241 result=FAIL code=EMFILE message=EMFILE: too many open files, open 'work-y9kosx/244.txt' 
host soft=hard=256 code: cap 100 | mode=bounded files=10000 done=10000 max_open_at_once=100 result=OK 
```
