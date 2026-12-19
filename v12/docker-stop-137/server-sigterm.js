// same server + SIGTERM handler: close() then exit 0
const s = require('http').createServer((q, r) => r.end('ok')).listen(3000, () => console.log('listening'));
process.on('SIGTERM', () => { console.log('got SIGTERM'); s.close(() => process.exit(0)); });
