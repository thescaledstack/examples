// A small HTTP service that fails the way real ones do.
import http from 'node:http';

const port = Number(process.env.PORT ?? 3000);
if (process.env.DATABASE_URL === undefined) {
  throw new Error('DATABASE_URL is not set'); // crash 1: missing configuration
}
const server = http.createServer((_req, res) => res.end('ok\n'));
server.on('error', (err) => { console.error(`listen failed: ${err.code} on port ${port}`); process.exit(1); }); // crash 2: EADDRINUSE
server.listen(port, '0.0.0.0', () => console.log(`listening on ${port}`));
