# BENCHMARK: case-sensitive require in Docker

Command (one): `./run.sh`  (= `cd "$(dirname "$0")" && node run.js 3`; each command has a 60 s timeout)

Environment: Docker Desktop on macOS (Apple Silicon, linux/arm64), default case-insensitive APFS.
Host Node v24.18.0. Container Node v24.22.3 (`node:24-slim`, local image, no pull). Docker client/server 29.8.1.
Image built with `docker build --pull=false -q -t v12-case:test .` (Dockerfile: `FROM node:24-slim`, `WORKDIR /app`, `COPY . .`), removed at the end.

## Results (3 runs, identical every time, no numeric timings, so no median needed)

| Step | Run 1 | Run 2 | Run 3 |
|---|---|---|---|
| Host volume case-insensitive (probe.js) | true | true | true |
| Host `node index.js` | `utils loaded` | `utils loaded` | `utils loaded` |
| Image (COPY . .) `node index.js` | MODULE_NOT_FOUND, exit 1 | MODULE_NOT_FOUND, exit 1 | MODULE_NOT_FOUND, exit 1 |
| Bind mount `-v "$PWD":/app` `node index.js` | `utils loaded` | `utils loaded` | `utils loaded` |
| Image probe (caseprobe.tmp found?) | false | false | false |
| Bind mount probe (caseprobe.tmp found?) | true | true | true |
| `node --check index.js` | exit 0 (does NOT catch) | exit 0 | exit 0 |
| `node check.js index.js` | exit 1 (catches) | exit 1 | exit 1 |
| Fix `index.fixed.js` host / image | `utils loaded` both | same | same |
| `node check.js index.fixed.js` | `check ok` | `check ok` | `check ok` |

## What is true (and a hypothesis that was false)

- FALSE hypothesis: "a bind mount on Docker Desktop shows the same failure as the image". It did not. With `-v "$PWD":/app` the file sharing layer kept the host's case-insensitive lookup, so `require('./Utils')` worked inside the Linux container (3/3).
- TRUE: the failure appears when files are COPY'd into the image (container filesystem is case-sensitive), 3/3.
- Limits: Docker Desktop on macOS, not a Linux server. A bind mount on a real Linux host (case-sensitive ext4/xfs) was NOT tested; it is expected to fail like the image but that is untested. Only `require()` of `.js` files was tested (no ESM `import`, no `.json`, no directories). `check.js` only handles relative `require('...')` string literals.
- Host Node (v24.18.0) and container Node (v24.22.3) differ in patch version; the error text is from the container Node.

## Raw output (all 3 runs, unedited)

```
node v24.18.0

$ docker version --format "client {{.Client.Version}} server {{.Server.Version}} {{.Server.Os}}/{{.Server.Arch}}"
client 29.8.1 server 29.8.1 linux/arm64
[exit 0]

$ docker run --rm node:24-slim node -v
v24.22.3
[exit 0]

$ ls
Dockerfile
check.js
index.fixed.js
index.js
probe.js
run.js
run.sh
utils.js
[exit 0]

===== RUN 1 =====

$ node probe.js   (host)
existsSync("caseprobe.tmp") after writing "CaseProbe.tmp": true
readdirSync has "caseprobe.tmp": false
[exit 0]

$ node index.js   (host)
utils loaded
[exit 0]

$ node --check index.js   (host)
[exit 0]

$ node check.js index.js   (host)
CASE MISMATCH in index.js: require('./Utils') but file is utils.js
[exit 1]

$ docker build --pull=false -q -t v12-case:test .
sha256:a89241bc03076fe05d703a687e353a690dab4a5c52df9f8baa009f47dc65caa7
[exit 0]

$ docker run --rm v12-case:test node index.js   (COPY . .)
node:internal/modules/cjs/loader:1568
  throw err;
  ^

Error: Cannot find module './Utils'
Require stack:
- /app/index.js
    at Module._resolveFilename (node:internal/modules/cjs/loader:1564:15)
    at wrapResolveFilename (node:internal/modules/cjs/loader:1118:27)
    at defaultResolveImplForCJSLoading (node:internal/modules/cjs/loader:1142:10)
    at resolveForCJSWithHooks (node:internal/modules/cjs/loader:1169:12)
    at Module._load (node:internal/modules/cjs/loader:1341:5)
    at wrapModuleLoad (node:internal/modules/cjs/loader:261:19)
    at Module.require (node:internal/modules/cjs/loader:1674:12)
    at require (node:internal/modules/helpers:157:16)
    at Object.<anonymous> (/app/index.js:1:15)
    at Module._compile (node:internal/modules/cjs/loader:1929:14) {
  code: 'MODULE_NOT_FOUND',
  requireStack: [ '/app/index.js' ]
}

Node.js v24.22.3
[exit 1]

$ docker run --rm -v "$PWD":/app -w /app node:24-slim node index.js   (bind mount)
utils loaded
[exit 0]

$ docker run --rm -v "$PWD":/app -w /app node:24-slim ls   (bind mount)
Dockerfile
check.js
index.fixed.js
index.js
probe.js
run.js
run.sh
utils.js
[exit 0]

$ docker run --rm -v "$PWD":/app -w /app node:24-slim node probe.js   (bind mount)
existsSync("caseprobe.tmp") after writing "CaseProbe.tmp": true
readdirSync has "caseprobe.tmp": false
[exit 0]

$ docker run --rm v12-case:test node probe.js   (COPY . .)
existsSync("caseprobe.tmp") after writing "CaseProbe.tmp": false
readdirSync has "caseprobe.tmp": false
[exit 0]

$ FIX: node index.fixed.js   (host)
utils loaded
[exit 0]

$ node check.js index.fixed.js   (host)
check ok
[exit 0]

$ FIX: docker run --rm v12-case:test node index.fixed.js
utils loaded
[exit 0]

===== RUN 2 =====

$ node probe.js   (host)
existsSync("caseprobe.tmp") after writing "CaseProbe.tmp": true
readdirSync has "caseprobe.tmp": false
[exit 0]

$ node index.js   (host)
utils loaded
[exit 0]

$ node --check index.js   (host)
[exit 0]

$ node check.js index.js   (host)
CASE MISMATCH in index.js: require('./Utils') but file is utils.js
[exit 1]

$ docker build --pull=false -q -t v12-case:test .
sha256:8f89752c49ed678efcdb34cacf2ea41f6b7395f2c91e261c688d424255dcf45a
[exit 0]

$ docker run --rm v12-case:test node index.js   (COPY . .)
node:internal/modules/cjs/loader:1568
  throw err;
  ^

Error: Cannot find module './Utils'
Require stack:
- /app/index.js
    at Module._resolveFilename (node:internal/modules/cjs/loader:1564:15)
    at wrapResolveFilename (node:internal/modules/cjs/loader:1118:27)
    at defaultResolveImplForCJSLoading (node:internal/modules/cjs/loader:1142:10)
    at resolveForCJSWithHooks (node:internal/modules/cjs/loader:1169:12)
    at Module._load (node:internal/modules/cjs/loader:1341:5)
    at wrapModuleLoad (node:internal/modules/cjs/loader:261:19)
    at Module.require (node:internal/modules/cjs/loader:1674:12)
    at require (node:internal/modules/helpers:157:16)
    at Object.<anonymous> (/app/index.js:1:15)
    at Module._compile (node:internal/modules/cjs/loader:1929:14) {
  code: 'MODULE_NOT_FOUND',
  requireStack: [ '/app/index.js' ]
}

Node.js v24.22.3
[exit 1]

$ docker run --rm -v "$PWD":/app -w /app node:24-slim node index.js   (bind mount)
utils loaded
[exit 0]

$ docker run --rm -v "$PWD":/app -w /app node:24-slim ls   (bind mount)
Dockerfile
check.js
index.fixed.js
index.js
probe.js
run.js
run.sh
utils.js
[exit 0]

$ docker run --rm -v "$PWD":/app -w /app node:24-slim node probe.js   (bind mount)
existsSync("caseprobe.tmp") after writing "CaseProbe.tmp": true
readdirSync has "caseprobe.tmp": false
[exit 0]

$ docker run --rm v12-case:test node probe.js   (COPY . .)
existsSync("caseprobe.tmp") after writing "CaseProbe.tmp": false
readdirSync has "caseprobe.tmp": false
[exit 0]

$ FIX: node index.fixed.js   (host)
utils loaded
[exit 0]

$ node check.js index.fixed.js   (host)
check ok
[exit 0]

$ FIX: docker run --rm v12-case:test node index.fixed.js
utils loaded
[exit 0]

===== RUN 3 =====

$ node probe.js   (host)
existsSync("caseprobe.tmp") after writing "CaseProbe.tmp": true
readdirSync has "caseprobe.tmp": false
[exit 0]

$ node index.js   (host)
utils loaded
[exit 0]

$ node --check index.js   (host)
[exit 0]

$ node check.js index.js   (host)
CASE MISMATCH in index.js: require('./Utils') but file is utils.js
[exit 1]

$ docker build --pull=false -q -t v12-case:test .
sha256:5424702ce38ba8ed1c0279bd8e86928ed40e4db6c6e6f2d4eea6f01af3af10b1
[exit 0]

$ docker run --rm v12-case:test node index.js   (COPY . .)
node:internal/modules/cjs/loader:1568
  throw err;
  ^

Error: Cannot find module './Utils'
Require stack:
- /app/index.js
    at Module._resolveFilename (node:internal/modules/cjs/loader:1564:15)
    at wrapResolveFilename (node:internal/modules/cjs/loader:1118:27)
    at defaultResolveImplForCJSLoading (node:internal/modules/cjs/loader:1142:10)
    at resolveForCJSWithHooks (node:internal/modules/cjs/loader:1169:12)
    at Module._load (node:internal/modules/cjs/loader:1341:5)
    at wrapModuleLoad (node:internal/modules/cjs/loader:261:19)
    at Module.require (node:internal/modules/cjs/loader:1674:12)
    at require (node:internal/modules/helpers:157:16)
    at Object.<anonymous> (/app/index.js:1:15)
    at Module._compile (node:internal/modules/cjs/loader:1929:14) {
  code: 'MODULE_NOT_FOUND',
  requireStack: [ '/app/index.js' ]
}

Node.js v24.22.3
[exit 1]

$ docker run --rm -v "$PWD":/app -w /app node:24-slim node index.js   (bind mount)
utils loaded
[exit 0]

$ docker run --rm -v "$PWD":/app -w /app node:24-slim ls   (bind mount)
Dockerfile
check.js
index.fixed.js
index.js
probe.js
run.js
run.sh
utils.js
[exit 0]

$ docker run --rm -v "$PWD":/app -w /app node:24-slim node probe.js   (bind mount)
existsSync("caseprobe.tmp") after writing "CaseProbe.tmp": true
readdirSync has "caseprobe.tmp": false
[exit 0]

$ docker run --rm v12-case:test node probe.js   (COPY . .)
existsSync("caseprobe.tmp") after writing "CaseProbe.tmp": false
readdirSync has "caseprobe.tmp": false
[exit 0]

$ FIX: node index.fixed.js   (host)
utils loaded
[exit 0]

$ node check.js index.fixed.js   (host)
check ok
[exit 0]

$ FIX: docker run --rm v12-case:test node index.fixed.js
utils loaded
[exit 0]

$ docker rmi v12-case:test
Untagged: v12-case:test
Deleted: sha256:5424702ce38ba8ed1c0279bd8e86928ed40e4db6c6e6f2d4eea6f01af3af10b1
[exit 0]

$ docker ps -a --filter ancestor=v12-case:test -q
[exit 0]
```
