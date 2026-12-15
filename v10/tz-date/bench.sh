#!/bin/sh
# Writes BENCHMARK.md raw sections: 3 runs x 3 timezones, exact output.
cd "$(dirname "$0")"
{
echo "## Raw output (exact, from this script)"
echo; echo "node $(node -v), $(uname -sm), $(date -u +%Y-%m-%dT%H:%MZ)"
for r in 1 2 3; do
  echo; echo "### Run $r"; echo '```'
  for z in UTC Asia/Kolkata America/Los_Angeles; do echo "\$ TZ=$z node demo.js"; TZ=$z node demo.js; done
  echo '```'
done
} > raw.md
for r in 1 2 3; do for z in UTC Asia/Kolkata America/Los_Angeles; do TZ=$z node demo.js; done | md5; done
