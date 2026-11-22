// Node 24, no dependencies. WORKERS=1 runs a single process; WORKERS=N forks N workers sharing port 3000.
import cluster from 'node:cluster';
import http from 'node:http';
import { pbkdf2Sync } from 'node:crypto';

const workers = Number(process.env.WORKERS ?? 1);

if (workers > 1 && cluster.isPrimary) {
  for (let i = 0; i < workers; i++) cluster.fork();
  cluster.on('exit', (w) => { console.log(`worker ${w.process.pid} died, restarting`); cluster.fork(); });
} else {
  http
    .createServer((req, res) => {
      if (req.url === '/health') return res.end('ok');
      // CPU-bound work (~a few ms): blocks this process's event loop while it runs.
      pbkdf2Sync('password', 'salt', 20_000, 32, 'sha256');
      res.end(String(process.pid));
    })
    .listen(Number(process.env.PORT ?? 3000));
}
