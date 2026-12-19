// Runs everything, prints raw output. Node built-ins only. Usage: node run.js [runs=3]
const { spawnSync } = require('child_process');
const T = 'v12-case:test';
const sh = (label, cmd, args) => {
  console.log(`\n$ ${label}`);
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 60000 });
  process.stdout.write((r.stdout || '') + (r.stderr || ''));
  console.log(`[exit ${r.status ?? r.signal}]`);
};
const runs = +process.argv[2] || 3;
console.log('node ' + process.version);
sh('docker version --format "client {{.Client.Version}} server {{.Server.Version}} {{.Server.Os}}/{{.Server.Arch}}"', 'docker', ['version', '--format', 'client {{.Client.Version}} server {{.Server.Version}} {{.Server.Os}}/{{.Server.Arch}}']);
sh('docker run --rm node:24-slim node -v', 'docker', ['run', '--rm', '--pull=never', 'node:24-slim', 'node', '-v']);
sh('ls', 'ls', []);
for (let i = 1; i <= runs; i++) {
  console.log(`\n===== RUN ${i} =====`);
  sh('node probe.js   (host)', 'node', ['probe.js']);
  sh('node index.js   (host)', 'node', ['index.js']);
  sh('node --check index.js   (host)', 'node', ['--check', 'index.js']);
  sh('node check.js index.js   (host)', 'node', ['check.js', 'index.js']);
  sh('docker build --pull=false -q -t ' + T + ' .', 'docker', ['build', '--pull=false', '-q', '-t', T, '.']);
  sh(`docker run --rm ${T} node index.js   (COPY . .)`, 'docker', ['run', '--rm', '--pull=never', T, 'node', 'index.js']);
  sh('docker run --rm -v "$PWD":/app -w /app node:24-slim node index.js   (bind mount)', 'docker', ['run', '--rm', '--pull=never', '-v', process.cwd() + ':/app', '-w', '/app', 'node:24-slim', 'node', 'index.js']);
  sh('docker run --rm -v "$PWD":/app -w /app node:24-slim ls   (bind mount)', 'docker', ['run', '--rm', '--pull=never', '-v', process.cwd() + ':/app', '-w', '/app', 'node:24-slim', 'ls']);
  sh('docker run --rm -v "$PWD":/app -w /app node:24-slim node probe.js   (bind mount)', 'docker', ['run', '--rm', '--pull=never', '-v', process.cwd() + ':/app', '-w', '/app', 'node:24-slim', 'node', 'probe.js']);
  sh(`docker run --rm ${T} node probe.js   (COPY . .)`, 'docker', ['run', '--rm', '--pull=never', T, 'node', 'probe.js']);
  sh('FIX: node index.fixed.js   (host)', 'node', ['index.fixed.js']);
  sh('node check.js index.fixed.js   (host)', 'node', ['check.js', 'index.fixed.js']);
  sh(`FIX: docker run --rm ${T} node index.fixed.js`, 'docker', ['run', '--rm', '--pull=never', T, 'node', 'index.fixed.js']);
}
sh('docker rmi ' + T, 'docker', ['rmi', T]);
sh('docker ps -a --filter ancestor=' + T + ' -q', 'docker', ['ps', '-a', '--filter', 'ancestor=' + T, '-q']);
