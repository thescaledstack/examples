# BENCHMARK: docker stop on a Node PID 1

## Environment
- Docker Desktop on macOS (Apple Silicon), NOT a Linux server. Client 29.8.1, server 29.8.1, linux/arm64, kernel 7.0.14-linuxkit.
- Host node v24.18.0 (only used as the timer wrapper); container node v24.22.3 (image node:24-slim).
- Docker Desktop was not running when I started; I launched it (`open -a Docker`) and quit it afterwards.

## Command
    ./run.sh      # run 3 times, separately. Each round: docker run -d, wait for "listening", docker stop, docker inspect
Elapsed = performance.now() (monotonic) around `docker stop <name>` in a node wrapper. No `-t` except variant 4.
Exit code = `docker inspect -f '{{.State.ExitCode}}'`.
Servers: `http.createServer(...).listen(3000)` mounted read-only at /app/server.js, run as `node /app/server.js`.

## Variants
1. plain, no handler (`server.js`), default stop
2. SIGTERM handler: server.close() then process.exit(0) (`server-sigterm.js`), default stop
3. `docker run --init` + plain server, default stop
4. (extra) plain server, `docker stop -t 10`

## Raw output (3 runs, full text in raw-output.txt)
Lines are `name | docker stop printed: ... | elapsed_s | ExitCode`.

Run 1
    v1-plain | docker stop printed: v1-plain | elapsed_s=3.095 | ExitCode=137 | exited oom=false
    v2-sigterm | docker stop printed: v2-sigterm | elapsed_s=0.075 | ExitCode=0 | exited oom=false
    v3-init-plain | docker stop printed: v3-init-plain | elapsed_s=0.082 | ExitCode=143 | exited oom=false
    v4-plain-t10 | docker stop printed: v4-plain-t10 | elapsed_s=10.094 | ExitCode=137 | exited oom=false
Run 2
    v1-plain | docker stop printed: v1-plain | elapsed_s=3.106 | ExitCode=137 | exited oom=false
    v2-sigterm | docker stop printed: v2-sigterm | elapsed_s=0.099 | ExitCode=0 | exited oom=false
    v3-init-plain | docker stop printed: v3-init-plain | elapsed_s=0.085 | ExitCode=143 | exited oom=false
    v4-plain-t10 | docker stop printed: v4-plain-t10 | elapsed_s=10.172 | ExitCode=137 | exited oom=false
Run 3
    v1-plain | docker stop printed: v1-plain | elapsed_s=3.111 | ExitCode=137 | exited oom=false
    v2-sigterm | docker stop printed: v2-sigterm | elapsed_s=0.096 | ExitCode=0 | exited oom=false
    v3-init-plain | docker stop printed: v3-init-plain | elapsed_s=0.104 | ExitCode=143 | exited oom=false
    v4-plain-t10 | docker stop printed: v4-plain-t10 | elapsed_s=10.124 | ExitCode=137 | exited oom=false

Container logs: v1, v3, v4 print only `listening`; v2 prints `listening` then `got SIGTERM`.

## Results (median of 3)
| variant | elapsed_s median | ExitCode |
|---|---|---|
| 1 plain, default stop | 3.106 | 137 |
| 2 SIGTERM handler | 0.096 | 0 |
| 3 --init, no handler | 0.085 | 143 |
| 4 plain, -t 10 | 10.124 | 137 |

## What is true (and what is not)
- FALSE here: "default docker stop takes 10 seconds". Default took ~3.1 s on this Docker Desktop 29.8.1. `docker stop --help` states no default. Cause of the 3 s default not investigated further; `~/.docker/daemon.json` has no timeout setting. Do not claim 10 s for the default without testing your own engine. The 10 s only appears with `-t 10` (10.094-10.172 s).
- Event timestamps from a separate probe (`docker events --format '{{.Time}}.{{.TimeNano}} {{.Action}} {{.Actor.Attributes.signal}}'`, one run, default stop; `time docker stop probe` printed `3.090 total`). Raw lines:

      1797688039.1797688039167628881 kill 15
      1797688042.1797688042172944216 kill 9
      1797688042.1797688042222068424 stop <no value>
      1797688042.1797688042224180341 die <no value>

  So SIGTERM (15), then SIGKILL (9) about 3 s later, then die; State.ExitCode=137.
- 137 = 128 + 9 (SIGKILL), consistent with the `kill 9` event. No `got SIGTERM` log line in the plain variants, so the Node process never ran a SIGTERM handler. Why (Linux gives PID 1 no default signal action) is general knowledge, not separately tested here.
- `--init` (tini) does fix the wait: stop returned in ~0.09 s. But exit code is 143 (128 + 15, killed by SIGTERM), not 0 and not 137. Probable reason (not separately inspected): tini forwards SIGTERM, node is no longer PID 1 so the default action kills it. Only the handler variant gives 0.
- SIGTERM handler: server.close() then exit(0) -> ~0.1 s, ExitCode 0.

## Limits
- Docker Desktop on macOS (LinuxKit VM), not a Linux server or Kubernetes. Orchestrator stop behaviour (k8s terminationGracePeriodSeconds default 30 s, compose stop_grace_period) NOT tested.
- Server had no open client connections; server.close() with keep-alive connections not tested.
- Only node:24-slim tested; the tini bundled in this Docker was not version-checked.
- The observed facts are the table, the logs and the event timestamps; explanations of why are labelled as such.
