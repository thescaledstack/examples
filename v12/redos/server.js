// GET /health            -> "ok"
// GET /check?mode=vuln|safe|limit&email=...
const http = require('node:http');
const VULN = /^([a-zA-Z0-9]+)*@example\.com$/;
const SAFE = /^[a-zA-Z0-9]+@example\.com$/;
const MAX = 20; // tiny on purpose: the vulnerable regex is only safe for very short input
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/health') return res.end('ok');
  const mode = u.searchParams.get('mode'), email = u.searchParams.get('email') || '';
  let out;
  if (mode === 'safe') out = SAFE.test(email);
  else if (mode === 'limit') out = email.length > MAX ? 'too long' : VULN.test(email);
  else out = VULN.test(email);
  res.end(String(out));
}).listen(0, '127.0.0.1', function () { console.log('PORT ' + this.address().port); });
