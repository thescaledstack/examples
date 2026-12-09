# v06: password hashing, event loop blocking, JWT vs session lookup, refresh rotation

Measured demos for The Scaled Stack week 6 (L6 + S16 to S18). Results and caveats: [BENCHMARK.md](BENCHMARK.md).

```bash
npm install
npm run up           # Redis 8 in Docker (only bench:jwt needs it)
npm run bench:hash   # S16: bcrypt cost 8 to 14, time per hash
npm run bench:block  # S17: logins vs a /ping while 16 logins run (bcrypt native, bcryptjs, sync, scrypt)
npm run bench:jwt    # S18: JWT verify vs Redis session lookup
npm test             # refresh-token rotation + reuse detection
npm run down
```
Needs Node 22+ and Docker (Redis only). Ports: 56380 (Redis), 3060 (bench server). Numbers depend on your machine: compare ratios.
