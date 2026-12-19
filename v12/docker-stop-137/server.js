// plain server: no SIGTERM handler
require('http').createServer((q, r) => r.end('ok')).listen(3000, () => console.log('listening'));
