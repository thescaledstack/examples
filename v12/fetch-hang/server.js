// "Other service stalls": /silent = accept request, never answer. /stall = send headers + 1 chunk, never end.
const http = require('node:http');
const srv = http.createServer((req, res) => {
  const t0 = Date.now();
  console.log(`server: ${req.url} request received`);
  res.on('close', () => console.log(`server: ${req.url} connection closed after ${Date.now() - t0}ms`));
  if (req.url === '/stall') { res.writeHead(200, { 'content-type': 'text/plain' }); res.write('first chunk\n'); }
  // /silent: do nothing, never respond
});
srv.listen(0, '127.0.0.1', () => console.log(`server: listening ${srv.address().port}`));
