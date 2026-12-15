// Tiny HTTP server. HOST/PORT from env. Replies with its hostname.
const http = require('http'), os = require('os');
const host = process.env.HOST || '0.0.0.0', port = +(process.env.PORT || 3111);
http.createServer((q, r) => r.end('hello from ' + os.hostname() + '\n'))
  .listen(port, host, () => console.log(`listening ${host}:${port}`));
