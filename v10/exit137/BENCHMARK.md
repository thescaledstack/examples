# BENCHMARK

Command (3 times): `./run.sh > runN.txt 2>&1`
Env: Docker version 29.8.1 (Docker Desktop, macOS, Apple Silicon arm64, VM kernel 7.0.14-linuxkit, cgroup v2, VM RAM 8319504384 bytes), image node:24-slim, Node v24.22.3.
Containers use `--memory=X --memory-swap=X` (no swap). Off-heap/heap runs: `--memory=256m`.

## Summary (3 runs)
| test | run1 | run2 | run3 | median |
|---|---|---|---|---|
| (2) off-heap: last printed MB / OOMKilled / ExitCode | 240 / true / 137 | 240 / true / 137 | 240 / true / 137 | 240 / true / 137 |
| (3) JS heap: last heapUsed MB / OOMKilled / ExitCode | 235 / true / 137 | 223 / true / 137 | 229 / true / 137 | 229 / true / 137 |
| (4a) heap + `--max-old-space-size=150`: last heapUsed MB / OOMKilled / ExitCode | 149 / false / 133 | 146 / false / 133 | 147 / false / 133 | 147 / false / 133 |
| (4b) off-heap + `--max-old-space-size=150` | 240 / true / 137 | 240 / true / 137 | 240 / true / 137 | unchanged |

Limits (test 1) were identical in all 3 runs (see raw output).

## Raw output run 1
```
### docker Docker version 29.8.1, build 4a63305 | image node:24-slim
### (1) limits
--- memory=256m
node v24.22.3
heap_size_limit 271581184 = 259.0 MB
os.totalmem 8319504384 = 7934.1 MB
constrainedMemory 268435456 = 256.0 MB
--- memory=1g
node v24.22.3
heap_size_limit 587202560 = 560.0 MB
os.totalmem 8319504384 = 7934.1 MB
constrainedMemory 1073741824 = 1024.0 MB
--- memory=none
node v24.22.3
heap_size_limit 2348810240 = 2240.0 MB
os.totalmem 8319504384 = 7934.1 MB
constrainedMemory 18446744073709552000 = 17592186044416.0 MB
### (2) off-heap Buffer, memory=256m
last stdout: offheap MB 240
inspect: OOMKilled=true ExitCode=137
### (3) JS heap, memory=256m
last stdout: heapUsed MB 235
inspect: OOMKilled=true ExitCode=137
### (4a) fix on heap: --max-old-space-size=150, memory=256m
last stdout: heapUsed MB 149
[1:0xffff9c210000]      483 ms: Mark-Compact (reduce) 148.9 (151.3) -> 148.0 (150.6) MB, pooled: 0 MB, 49.60 / 0.00 ms  (+ 0.0 ms in 9 steps since start of marking, biggest step 0.0 ms, walltime since
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
inspect: OOMKilled=false ExitCode=133
### (4b) fix on off-heap: --max-old-space-size=150 (does it matter?)
last stdout: offheap MB 240
inspect: OOMKilled=true ExitCode=137
```

## Raw output run 2
```
### docker Docker version 29.8.1, build 4a63305 | image node:24-slim
### (1) limits
--- memory=256m
node v24.22.3
heap_size_limit 271581184 = 259.0 MB
os.totalmem 8319504384 = 7934.1 MB
constrainedMemory 268435456 = 256.0 MB
--- memory=1g
node v24.22.3
heap_size_limit 587202560 = 560.0 MB
os.totalmem 8319504384 = 7934.1 MB
constrainedMemory 1073741824 = 1024.0 MB
--- memory=none
node v24.22.3
heap_size_limit 2348810240 = 2240.0 MB
os.totalmem 8319504384 = 7934.1 MB
constrainedMemory 18446744073709552000 = 17592186044416.0 MB
### (2) off-heap Buffer, memory=256m
last stdout: offheap MB 240
inspect: OOMKilled=true ExitCode=137
### (3) JS heap, memory=256m
last stdout: heapUsed MB 223
inspect: OOMKilled=true ExitCode=137
### (4a) fix on heap: --max-old-space-size=150, memory=256m
last stdout: heapUsed MB 146
[1:0xffff88c30000]      355 ms: Scavenge (interleaved) 146.7 (149.2) -> 146.5 (149.7) MB, pooled: 0 MB, 0.97 / 0.00 ms  (average mu = 0.177, current mu = 0.130) allocation failure; 
[1:0xffff88c30000]      408 ms: Mark-Compact (reduce) 147.8 (150.4) -> 147.3 (150.2) MB, pooled: 0 MB, 47.34 / 0.00 ms  (+ 0.2 ms in 9 steps since start of marking, biggest step 0.2 ms, walltime since
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
inspect: OOMKilled=false ExitCode=133
### (4b) fix on off-heap: --max-old-space-size=150 (does it matter?)
last stdout: offheap MB 240
inspect: OOMKilled=true ExitCode=137
```

## Raw output run 3
```
### docker Docker version 29.8.1, build 4a63305 | image node:24-slim
### (1) limits
--- memory=256m
node v24.22.3
heap_size_limit 271581184 = 259.0 MB
os.totalmem 8319504384 = 7934.1 MB
constrainedMemory 268435456 = 256.0 MB
--- memory=1g
node v24.22.3
heap_size_limit 587202560 = 560.0 MB
os.totalmem 8319504384 = 7934.1 MB
constrainedMemory 1073741824 = 1024.0 MB
--- memory=none
node v24.22.3
heap_size_limit 2348810240 = 2240.0 MB
os.totalmem 8319504384 = 7934.1 MB
constrainedMemory 18446744073709552000 = 17592186044416.0 MB
### (2) off-heap Buffer, memory=256m
last stdout: offheap MB 240
inspect: OOMKilled=true ExitCode=137
### (3) JS heap, memory=256m
last stdout: heapUsed MB 229
inspect: OOMKilled=true ExitCode=137
### (4a) fix on heap: --max-old-space-size=150, memory=256m
last stdout: heapUsed MB 147
[1:0xffff90610000]      350 ms: Scavenge (interleaved) 146.8 (149.2) -> 146.7 (149.9) MB, pooled: 0 MB, 1.01 / 0.00 ms  (average mu = 0.180, current mu = 0.131) allocation failure; 
[1:0xffff90610000]      402 ms: Mark-Compact (reduce) 147.8 (150.4) -> 147.2 (149.9) MB, pooled: 0 MB, 47.61 / 0.00 ms  (+ 0.0 ms in 6 steps since start of marking, biggest step 0.0 ms, walltime since
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
inspect: OOMKilled=false ExitCode=133
### (4b) fix on off-heap: --max-old-space-size=150 (does it matter?)
last stdout: offheap MB 240
inspect: OOMKilled=true ExitCode=137
```

## Notes / limits
- Hypothesis "Node's default heap limit follows the container limit": TRUE here, roughly (heap_size_limit 271581184 B at 256m, 587202560 B at 1g, 2348810240 B with no limit). But os.totalmem() ignores the limit (8319504384 B in all three); process.constrainedMemory() reports it.
- Hypothesis "JS heap exhaustion gives 'Reached heap limit', exit 134": FALSE here. At 256m the default heap limit (271581184 B) is above the container limit (268435456 B), so the kernel OOM-killer won first: OOMKilled=true, ExitCode=137, no Node error message in the logs.
- Fix: with `--max-old-space-size=150` Node died first with `FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory`, OOMKilled=false, ExitCode=133 (not 134 as commonly cited; not investigated why). Still a crash, but with a readable error. It does NOT help off-heap Buffer growth (still 137).
- Not tested: Linux server / x64 (exit code for V8 fatal may differ), Kubernetes, swap enabled, a fix that limits Buffer use. Docker Desktop runs containers in a Linux VM; cgroup behavior should match Linux but numbers are not guaranteed identical.
- Last printed MB is the last line that reached the log; the process may have died mid-allocation after it.
