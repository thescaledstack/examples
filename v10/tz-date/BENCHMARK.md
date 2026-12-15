# v10 / tz-date benchmark: the same code gives a different date in IST and UTC

Commands (exact): `./bench.sh`, which runs `TZ=UTC node demo.js`, `TZ=Asia/Kolkata node demo.js`, `TZ=America/Los_Angeles node demo.js`, three times each. Script: `demo.js`. Nothing here needs Docker, and no container was started.
Versions: Node v24.18.0, Darwin arm64 (see the line under the heading below).

## Results (read from the raw output below; all 3 runs gave identical output, see checksums)
Checksums printed by `./bench.sh` for runs 1, 2, 3: `9ec649e98c4c49bd58772d652bae5ec6` x3 (md5 of the whole output of each run).

| # | what | TZ=Asia/Kolkata (IST) | TZ=UTC |
|---|---|---|---|
| 1 | `new Date(2026, 11, 15, 0, 30).toISOString().slice(0,10)` | 2026-12-14 | 2026-12-15 |
| 1 | same date `.toString()` | Tue Dec 15 2026 00:30:00 GMT+0530 (India Standard Time) | Tue Dec 15 2026 00:30:00 GMT+0000 (Coordinated Universal Time) |
| 2 | fix: `toLocaleDateString('en-CA', {timeZone:'Asia/Kolkata'})` | 2026-12-15 | 2026-12-15 |
| 3 | half-hour steps (of 48) where UTC date != IST date | 11 | 11 |
| 3 | hours (steps * 0.5) | 5.5 | 5.5 |

Same code, same local time on the wall: IST says 2026-12-14 and UTC says 2026-12-15 for `toISOString().slice(0,10)`. (Step 1 builds the instant from local fields, so it is a different instant in each TZ: that is the point of the bug.) The fix gives 2026-12-15 in both. Step 3 is 5.5 hours per IST day, as expected.

Date-only vs date-time string (step 4):
| TZ | `new Date('2026-12-15')` getDate() | its toString() | `new Date('2026-12-15T00:00:00')` getDate() | its toString() |
|---|---|---|---|---|
| America/Los_Angeles | 14 | Mon Dec 14 2026 16:00:00 GMT-0800 (Pacific Standard Time) | 15 | Tue Dec 15 2026 00:00:00 GMT-0800 (Pacific Standard Time) |
| Asia/Kolkata | 15 | Tue Dec 15 2026 05:30:00 GMT+0530 (India Standard Time) | 15 | Tue Dec 15 2026 00:00:00 GMT+0530 (India Standard Time) |
| UTC | 15 | Tue Dec 15 2026 00:00:00 GMT+0000 (Coordinated Universal Time) | 15 | Tue Dec 15 2026 00:00:00 GMT+0000 (Coordinated Universal Time) |
Date-only string is parsed as UTC midnight, the date-time string as local midnight. In Los Angeles the date-only one lands on the 14th. In IST the day number is still 15 but the time is 05:30 not 00:00, so the date-only string does NOT break `getDate()` in India (a place east of UTC); it breaks west of UTC.

Daily report key (step 5): event instant `2026-12-14T19:00:00.000Z` (= 00:30 IST on Dec 15).
| key function | TZ=Asia/Kolkata | TZ=UTC | TZ=America/Los_Angeles |
|---|---|---|---|
| local getters (`getFullYear/getMonth/getDate`) | 2026-12-15 | 2026-12-14 | 2026-12-14 |
| `startOfDay` (`setHours(0,0,0,0)`) then `toISOString().slice(0,10)` | 2026-12-14 | 2026-12-14 | 2026-12-14 |
| fix: `toLocaleDateString('en-CA', {timeZone:'Asia/Kolkata'})` | 2026-12-15 | 2026-12-15 | 2026-12-15 |

What is true (and one hypothesis that was false): the laptop-vs-server mismatch happens with the local-getters key (laptop 2026-12-15, UTC server 2026-12-14). The `startOfDay().toISOString()` key gave 2026-12-14 on all three TZs in this run, so it is consistently off by one day for an IST business day (it is wrong everywhere), and it is NOT a laptop-vs-server difference. One-line fix that worked: `d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })`, same result in all three TZs.

## Limits
- Only one fixed set of instants (Dec 2026, no daylight saving in India or UTC; Los Angeles is on standard time in December). DST edge cases were not measured.
- Results depend on Node's built-in ICU timezone data (Node v24.18.0); other runtimes (browsers, older Node) were not tested.
- `TZ=` was set per process on macOS. A Linux server or container with `TZ` unset (UTC by default) was not run here; UTC was simulated with `TZ=UTC`.
- Step 3 scans 48 half-hour steps from IST midnight 2026-12-15 (`Date.UTC(2026, 11, 14, 18, 30)`) and counts steps, then multiplies by 0.5: 11 steps = 5.5 h.

## Raw output (exact, from this script)

node v24.18.0, Darwin arm64, 2026-12-15T12:56Z

### Run 1
```
$ TZ=UTC node demo.js
[TZ=UTC] 1 toISOString().slice(0,10) = 2026-12-15
[TZ=UTC] 1 toString() = Tue Dec 15 2026 00:30:00 GMT+0000 (Coordinated Universal Time)
[TZ=UTC] 2 toLocaleDateString(en-CA, Asia/Kolkata) = 2026-12-15
[TZ=UTC] 3 steps where UTC date != IST date (of 48) = 11
[TZ=UTC] 3 hours = steps * 0.5 = 5.5
[TZ=UTC] 4 date-only getDate() = 15
[TZ=UTC] 4 date-only toString() = Tue Dec 15 2026 00:00:00 GMT+0000 (Coordinated Universal Time)
[TZ=UTC] 4 date-time getDate() = 15
[TZ=UTC] 4 date-time toString() = Tue Dec 15 2026 00:00:00 GMT+0000 (Coordinated Universal Time)
[TZ=UTC] 5 instant = 2026-12-14T19:00:00.000Z
[TZ=UTC] 5 key local getters (laptop style) = 2026-12-14
[TZ=UTC] 5 key startOfDay().toISOString().slice(0,10) = 2026-12-14
[TZ=UTC] 5 key fix: en-CA + timeZone Asia/Kolkata = 2026-12-15
$ TZ=Asia/Kolkata node demo.js
[TZ=Asia/Kolkata] 1 toISOString().slice(0,10) = 2026-12-14
[TZ=Asia/Kolkata] 1 toString() = Tue Dec 15 2026 00:30:00 GMT+0530 (India Standard Time)
[TZ=Asia/Kolkata] 2 toLocaleDateString(en-CA, Asia/Kolkata) = 2026-12-15
[TZ=Asia/Kolkata] 3 steps where UTC date != IST date (of 48) = 11
[TZ=Asia/Kolkata] 3 hours = steps * 0.5 = 5.5
[TZ=Asia/Kolkata] 4 date-only getDate() = 15
[TZ=Asia/Kolkata] 4 date-only toString() = Tue Dec 15 2026 05:30:00 GMT+0530 (India Standard Time)
[TZ=Asia/Kolkata] 4 date-time getDate() = 15
[TZ=Asia/Kolkata] 4 date-time toString() = Tue Dec 15 2026 00:00:00 GMT+0530 (India Standard Time)
[TZ=Asia/Kolkata] 5 instant = 2026-12-14T19:00:00.000Z
[TZ=Asia/Kolkata] 5 key local getters (laptop style) = 2026-12-15
[TZ=Asia/Kolkata] 5 key startOfDay().toISOString().slice(0,10) = 2026-12-14
[TZ=Asia/Kolkata] 5 key fix: en-CA + timeZone Asia/Kolkata = 2026-12-15
$ TZ=America/Los_Angeles node demo.js
[TZ=America/Los_Angeles] 1 toISOString().slice(0,10) = 2026-12-15
[TZ=America/Los_Angeles] 1 toString() = Tue Dec 15 2026 00:30:00 GMT-0800 (Pacific Standard Time)
[TZ=America/Los_Angeles] 2 toLocaleDateString(en-CA, Asia/Kolkata) = 2026-12-15
[TZ=America/Los_Angeles] 3 steps where UTC date != IST date (of 48) = 11
[TZ=America/Los_Angeles] 3 hours = steps * 0.5 = 5.5
[TZ=America/Los_Angeles] 4 date-only getDate() = 14
[TZ=America/Los_Angeles] 4 date-only toString() = Mon Dec 14 2026 16:00:00 GMT-0800 (Pacific Standard Time)
[TZ=America/Los_Angeles] 4 date-time getDate() = 15
[TZ=America/Los_Angeles] 4 date-time toString() = Tue Dec 15 2026 00:00:00 GMT-0800 (Pacific Standard Time)
[TZ=America/Los_Angeles] 5 instant = 2026-12-14T19:00:00.000Z
[TZ=America/Los_Angeles] 5 key local getters (laptop style) = 2026-12-14
[TZ=America/Los_Angeles] 5 key startOfDay().toISOString().slice(0,10) = 2026-12-14
[TZ=America/Los_Angeles] 5 key fix: en-CA + timeZone Asia/Kolkata = 2026-12-15
```

### Run 2
```
$ TZ=UTC node demo.js
[TZ=UTC] 1 toISOString().slice(0,10) = 2026-12-15
[TZ=UTC] 1 toString() = Tue Dec 15 2026 00:30:00 GMT+0000 (Coordinated Universal Time)
[TZ=UTC] 2 toLocaleDateString(en-CA, Asia/Kolkata) = 2026-12-15
[TZ=UTC] 3 steps where UTC date != IST date (of 48) = 11
[TZ=UTC] 3 hours = steps * 0.5 = 5.5
[TZ=UTC] 4 date-only getDate() = 15
[TZ=UTC] 4 date-only toString() = Tue Dec 15 2026 00:00:00 GMT+0000 (Coordinated Universal Time)
[TZ=UTC] 4 date-time getDate() = 15
[TZ=UTC] 4 date-time toString() = Tue Dec 15 2026 00:00:00 GMT+0000 (Coordinated Universal Time)
[TZ=UTC] 5 instant = 2026-12-14T19:00:00.000Z
[TZ=UTC] 5 key local getters (laptop style) = 2026-12-14
[TZ=UTC] 5 key startOfDay().toISOString().slice(0,10) = 2026-12-14
[TZ=UTC] 5 key fix: en-CA + timeZone Asia/Kolkata = 2026-12-15
$ TZ=Asia/Kolkata node demo.js
[TZ=Asia/Kolkata] 1 toISOString().slice(0,10) = 2026-12-14
[TZ=Asia/Kolkata] 1 toString() = Tue Dec 15 2026 00:30:00 GMT+0530 (India Standard Time)
[TZ=Asia/Kolkata] 2 toLocaleDateString(en-CA, Asia/Kolkata) = 2026-12-15
[TZ=Asia/Kolkata] 3 steps where UTC date != IST date (of 48) = 11
[TZ=Asia/Kolkata] 3 hours = steps * 0.5 = 5.5
[TZ=Asia/Kolkata] 4 date-only getDate() = 15
[TZ=Asia/Kolkata] 4 date-only toString() = Tue Dec 15 2026 05:30:00 GMT+0530 (India Standard Time)
[TZ=Asia/Kolkata] 4 date-time getDate() = 15
[TZ=Asia/Kolkata] 4 date-time toString() = Tue Dec 15 2026 00:00:00 GMT+0530 (India Standard Time)
[TZ=Asia/Kolkata] 5 instant = 2026-12-14T19:00:00.000Z
[TZ=Asia/Kolkata] 5 key local getters (laptop style) = 2026-12-15
[TZ=Asia/Kolkata] 5 key startOfDay().toISOString().slice(0,10) = 2026-12-14
[TZ=Asia/Kolkata] 5 key fix: en-CA + timeZone Asia/Kolkata = 2026-12-15
$ TZ=America/Los_Angeles node demo.js
[TZ=America/Los_Angeles] 1 toISOString().slice(0,10) = 2026-12-15
[TZ=America/Los_Angeles] 1 toString() = Tue Dec 15 2026 00:30:00 GMT-0800 (Pacific Standard Time)
[TZ=America/Los_Angeles] 2 toLocaleDateString(en-CA, Asia/Kolkata) = 2026-12-15
[TZ=America/Los_Angeles] 3 steps where UTC date != IST date (of 48) = 11
[TZ=America/Los_Angeles] 3 hours = steps * 0.5 = 5.5
[TZ=America/Los_Angeles] 4 date-only getDate() = 14
[TZ=America/Los_Angeles] 4 date-only toString() = Mon Dec 14 2026 16:00:00 GMT-0800 (Pacific Standard Time)
[TZ=America/Los_Angeles] 4 date-time getDate() = 15
[TZ=America/Los_Angeles] 4 date-time toString() = Tue Dec 15 2026 00:00:00 GMT-0800 (Pacific Standard Time)
[TZ=America/Los_Angeles] 5 instant = 2026-12-14T19:00:00.000Z
[TZ=America/Los_Angeles] 5 key local getters (laptop style) = 2026-12-14
[TZ=America/Los_Angeles] 5 key startOfDay().toISOString().slice(0,10) = 2026-12-14
[TZ=America/Los_Angeles] 5 key fix: en-CA + timeZone Asia/Kolkata = 2026-12-15
```

### Run 3
```
$ TZ=UTC node demo.js
[TZ=UTC] 1 toISOString().slice(0,10) = 2026-12-15
[TZ=UTC] 1 toString() = Tue Dec 15 2026 00:30:00 GMT+0000 (Coordinated Universal Time)
[TZ=UTC] 2 toLocaleDateString(en-CA, Asia/Kolkata) = 2026-12-15
[TZ=UTC] 3 steps where UTC date != IST date (of 48) = 11
[TZ=UTC] 3 hours = steps * 0.5 = 5.5
[TZ=UTC] 4 date-only getDate() = 15
[TZ=UTC] 4 date-only toString() = Tue Dec 15 2026 00:00:00 GMT+0000 (Coordinated Universal Time)
[TZ=UTC] 4 date-time getDate() = 15
[TZ=UTC] 4 date-time toString() = Tue Dec 15 2026 00:00:00 GMT+0000 (Coordinated Universal Time)
[TZ=UTC] 5 instant = 2026-12-14T19:00:00.000Z
[TZ=UTC] 5 key local getters (laptop style) = 2026-12-14
[TZ=UTC] 5 key startOfDay().toISOString().slice(0,10) = 2026-12-14
[TZ=UTC] 5 key fix: en-CA + timeZone Asia/Kolkata = 2026-12-15
$ TZ=Asia/Kolkata node demo.js
[TZ=Asia/Kolkata] 1 toISOString().slice(0,10) = 2026-12-14
[TZ=Asia/Kolkata] 1 toString() = Tue Dec 15 2026 00:30:00 GMT+0530 (India Standard Time)
[TZ=Asia/Kolkata] 2 toLocaleDateString(en-CA, Asia/Kolkata) = 2026-12-15
[TZ=Asia/Kolkata] 3 steps where UTC date != IST date (of 48) = 11
[TZ=Asia/Kolkata] 3 hours = steps * 0.5 = 5.5
[TZ=Asia/Kolkata] 4 date-only getDate() = 15
[TZ=Asia/Kolkata] 4 date-only toString() = Tue Dec 15 2026 05:30:00 GMT+0530 (India Standard Time)
[TZ=Asia/Kolkata] 4 date-time getDate() = 15
[TZ=Asia/Kolkata] 4 date-time toString() = Tue Dec 15 2026 00:00:00 GMT+0530 (India Standard Time)
[TZ=Asia/Kolkata] 5 instant = 2026-12-14T19:00:00.000Z
[TZ=Asia/Kolkata] 5 key local getters (laptop style) = 2026-12-15
[TZ=Asia/Kolkata] 5 key startOfDay().toISOString().slice(0,10) = 2026-12-14
[TZ=Asia/Kolkata] 5 key fix: en-CA + timeZone Asia/Kolkata = 2026-12-15
$ TZ=America/Los_Angeles node demo.js
[TZ=America/Los_Angeles] 1 toISOString().slice(0,10) = 2026-12-15
[TZ=America/Los_Angeles] 1 toString() = Tue Dec 15 2026 00:30:00 GMT-0800 (Pacific Standard Time)
[TZ=America/Los_Angeles] 2 toLocaleDateString(en-CA, Asia/Kolkata) = 2026-12-15
[TZ=America/Los_Angeles] 3 steps where UTC date != IST date (of 48) = 11
[TZ=America/Los_Angeles] 3 hours = steps * 0.5 = 5.5
[TZ=America/Los_Angeles] 4 date-only getDate() = 14
[TZ=America/Los_Angeles] 4 date-only toString() = Mon Dec 14 2026 16:00:00 GMT-0800 (Pacific Standard Time)
[TZ=America/Los_Angeles] 4 date-time getDate() = 15
[TZ=America/Los_Angeles] 4 date-time toString() = Tue Dec 15 2026 00:00:00 GMT-0800 (Pacific Standard Time)
[TZ=America/Los_Angeles] 5 instant = 2026-12-14T19:00:00.000Z
[TZ=America/Los_Angeles] 5 key local getters (laptop style) = 2026-12-14
[TZ=America/Los_Angeles] 5 key startOfDay().toISOString().slice(0,10) = 2026-12-14
[TZ=America/Los_Angeles] 5 key fix: en-CA + timeZone Asia/Kolkata = 2026-12-15
```
