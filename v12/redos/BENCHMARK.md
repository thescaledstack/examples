# BENCHMARK: ReDoS, `/^([a-zA-Z0-9]+)*@example\.com$/`

Versions: Node v24.18.0 (host, Apple Silicon macOS). Docker not used (not needed). Single-thread V8 Irregexp, default flags.
Limits: macOS laptop, not a Linux server; timings vary with load. Other V8/Node versions and other engines (PCRE, Python re, RE2) are untested.

## Commands
```
cd demos/v12/redos
timeout 60 node bench.js   > runs/bench-N.txt    # N = 1,2,3 (3 separate runs, ~33 s each)
timeout 30 node health.js  > runs/health-N.txt   # N = 1,2,3 (starts server.js, kills it at the end)
```
Each regex match in bench.js runs in its own child process, killed with SIGKILL at 20000 ms.
Input is `"a" x n + "!"` (never matches). Time = `performance.now()` around `regex.test()` only.

## Medians of 3 runs (ms)
| n | vulnerable | safe `/^[a-zA-Z0-9]+@example\.com$/` |
|---|---|---|
| 20 | 0.056 | 0.018 |
| 26 | 2.090 | 0.021 |
| 30 | 33.706 | 0.023 |
| 34 | 542.429 | not measured |
| 36 | 2134.720 | not measured |
| 38 | 8865.272 | not measured |
| 40 | KILLED at 20000 ms (all 3 runs) | not measured |
| 100000 | not run (would not finish) | 0.135 (0.135 / 0.134 / 0.152) |

Growth: each +2 characters is about x4 (ratio_vs_prev 3.26 to 4.44 for n>=26 in the raw output), so each +1 character about doubles the time.

## Server, `/health` latency while one `/check` (n=36) is running (median of 3)
| case | /health ms |
|---|---|
| idle server | 3.905 |
| vulnerable regex in flight | 2292.118 |
| fix (a) safe regex | 0.945 |
| fix (b) length limit 20 + vulnerable regex | 0.966 |

## Fix (b) caveat, measured
A limit of 254 (max email length) rejects `n=100000` in 0.001 to 0.002 ms, but an input of length 35 passes the check and still costs 527.929 / 555.604 / 686.881 ms (n=34, 3 runs). The vulnerable pattern is only safe behind a limit this small if the limit is about 20 to 30 characters; otherwise fix the pattern (a).

## Raw output

### bench-1.txt
```
node v24.18.0
vuln pattern: /^([a-zA-Z0-9]+)*@example\.com$/
safe pattern: /^[a-zA-Z0-9]+@example\.com$/
input: "a" x n + "!"   (non-matching)

== A. vulnerable pattern ==
n=20 vuln: 0.063 ms match=false
n=22 vuln: 0.440 ms match=false ratio_vs_prev=6.98
n=24 vuln: 0.745 ms match=false ratio_vs_prev=1.69
n=26 vuln: 2.427 ms match=false ratio_vs_prev=3.26
n=28 vuln: 8.769 ms match=false ratio_vs_prev=3.61
n=30 vuln: 35.010 ms match=false ratio_vs_prev=3.99
n=32 vuln: 155.075 ms match=false ratio_vs_prev=4.43
n=34 vuln: 624.795 ms match=false ratio_vs_prev=4.03
n=36 vuln: 2122.293 ms match=false ratio_vs_prev=3.40
n=38 vuln: 8668.487 ms match=false ratio_vs_prev=4.08
n=40 vuln: KILLED after 20000 ms (exceeded 20 s), stopping

== B. fix (a): safe pattern, same inputs + longer ==
n=20 safe: 0.018 ms match=false
n=22 safe: 0.024 ms match=false
n=24 safe: 0.017 ms match=false
n=26 safe: 0.021 ms match=false
n=28 safe: 0.018 ms match=false
n=30 safe: 0.016 ms match=false
n=100000 safe: 0.135 ms match=false

== C. fix (b): length check before the vulnerable regex ==
n=30 limit=20: rejected in 0.009 ms
n=100000 limit=20: rejected in 0.000 ms
n=100000 limit=254: rejected in 0.001 ms
n=34 limit=254 (length 35 passes check): 527.929 ms
```

### bench-2.txt
```
node v24.18.0
vuln pattern: /^([a-zA-Z0-9]+)*@example\.com$/
safe pattern: /^[a-zA-Z0-9]+@example\.com$/
input: "a" x n + "!"   (non-matching)

== A. vulnerable pattern ==
n=20 vuln: 0.055 ms match=false
n=22 vuln: 0.153 ms match=false ratio_vs_prev=2.78
n=24 vuln: 0.551 ms match=false ratio_vs_prev=3.60
n=26 vuln: 2.090 ms match=false ratio_vs_prev=3.79
n=28 vuln: 8.553 ms match=false ratio_vs_prev=4.09
n=30 vuln: 33.706 ms match=false ratio_vs_prev=3.94
n=32 vuln: 135.952 ms match=false ratio_vs_prev=4.03
n=34 vuln: 542.429 ms match=false ratio_vs_prev=3.99
n=36 vuln: 2203.861 ms match=false ratio_vs_prev=4.06
n=38 vuln: 8865.272 ms match=false ratio_vs_prev=4.02
n=40 vuln: KILLED after 20000 ms (exceeded 20 s), stopping

== B. fix (a): safe pattern, same inputs + longer ==
n=20 safe: 0.017 ms match=false
n=22 safe: 0.017 ms match=false
n=24 safe: 0.016 ms match=false
n=26 safe: 0.017 ms match=false
n=28 safe: 0.017 ms match=false
n=30 safe: 0.017 ms match=false
n=100000 safe: 0.134 ms match=false

== C. fix (b): length check before the vulnerable regex ==
n=30 limit=20: rejected in 0.011 ms
n=100000 limit=20: rejected in 0.001 ms
n=100000 limit=254: rejected in 0.001 ms
n=34 limit=254 (length 35 passes check): 555.604 ms
```

### bench-3.txt
```
node v24.18.0
vuln pattern: /^([a-zA-Z0-9]+)*@example\.com$/
safe pattern: /^[a-zA-Z0-9]+@example\.com$/
input: "a" x n + "!"   (non-matching)

== A. vulnerable pattern ==
n=20 vuln: 0.056 ms match=false
n=22 vuln: 0.145 ms match=false ratio_vs_prev=2.58
n=24 vuln: 0.544 ms match=false ratio_vs_prev=3.74
n=26 vuln: 2.077 ms match=false ratio_vs_prev=3.82
n=28 vuln: 8.203 ms match=false ratio_vs_prev=3.95
n=30 vuln: 33.664 ms match=false ratio_vs_prev=4.10
n=32 vuln: 132.658 ms match=false ratio_vs_prev=3.94
n=34 vuln: 529.300 ms match=false ratio_vs_prev=3.99
n=36 vuln: 2134.720 ms match=false ratio_vs_prev=4.03
n=38 vuln: 9468.259 ms match=false ratio_vs_prev=4.44
n=40 vuln: KILLED after 20000 ms (exceeded 20 s), stopping

== B. fix (a): safe pattern, same inputs + longer ==
n=20 safe: 0.038 ms match=false
n=22 safe: 0.024 ms match=false
n=24 safe: 0.024 ms match=false
n=26 safe: 0.022 ms match=false
n=28 safe: 0.024 ms match=false
n=30 safe: 0.023 ms match=false
n=100000 safe: 0.152 ms match=false

== C. fix (b): length check before the vulnerable regex ==
n=30 limit=20: rejected in 0.018 ms
n=100000 limit=20: rejected in 0.043 ms
n=100000 limit=254: rejected in 0.002 ms
n=34 limit=254 (length 35 passes check): 686.881 ms
```

### health-1.txt
```
node v24.18.0 input = "a" x 36 + "!"
idle /health: 3.521 ms
mode=vuln: /health took 2292.118 ms while /check was in flight (/check total 2592.441 ms)
mode=safe: /health took 1.037 ms while /check was in flight (/check total 0.719 ms)
mode=limit: /health took 1.029 ms while /check was in flight (/check total 0.705 ms)
```

### health-2.txt
```
node v24.18.0 input = "a" x 36 + "!"
idle /health: 4.678 ms
mode=vuln: /health took 2080.598 ms while /check was in flight (/check total 2382.209 ms)
mode=safe: /health took 0.631 ms while /check was in flight (/check total 1.192 ms)
mode=limit: /health took 0.681 ms while /check was in flight (/check total 0.340 ms)
```

### health-3.txt
```
node v24.18.0 input = "a" x 36 + "!"
idle /health: 3.905 ms
mode=vuln: /health took 2645.588 ms while /check was in flight (/check total 2945.311 ms)
mode=safe: /health took 0.945 ms while /check was in flight (/check total 1.911 ms)
mode=limit: /health took 0.966 ms while /check was in flight (/check total 0.691 ms)
```
