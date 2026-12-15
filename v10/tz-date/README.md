# v10 / tz-date: works on my laptop in India, wrong date on the UTC server

Runs one Node script (`demo.js`) under TZ=UTC, TZ=Asia/Kolkata and TZ=America/Los_Angeles and prints the date each one sees. No Docker, no dependencies.

Run (3 runs, writes `raw.md`, prints one checksum per run; equal checksums = identical output):
```bash
./bench.sh
```
Single timezone: `TZ=Asia/Kolkata node demo.js`. Results and limits: [BENCHMARK.md](BENCHMARK.md).
