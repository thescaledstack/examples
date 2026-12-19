// Fails if a relative require() string does not match a real file name byte for byte.
// Usage: node check.js index.js [more.js ...]   (relative './x' requires, .js only)
const fs = require('fs'), path = require('path');
let bad = 0;
for (const f of process.argv.slice(2)) {
  for (const [, req] of fs.readFileSync(f, 'utf8').matchAll(/require\(\s*['"](\.[^'"]*)['"]\s*\)/g)) {
    const full = path.resolve(path.dirname(f), req);
    const names = fs.readdirSync(path.dirname(full));
    const base = path.basename(full);
    if (![base, base + '.js', base + '.json'].some(n => names.includes(n))) {
      const hit = names.find(n => [base, base + '.js'].some(b => b.toLowerCase() === n.toLowerCase()));
      console.log(`CASE MISMATCH in ${f}: require('${req}')` + (hit ? ` but file is ${hit}` : ' not found'));
      bad++;
    }
  }
}
if (!bad) console.log('check ok');
process.exit(bad ? 1 : 0);
