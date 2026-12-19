// Open /dev/null with fs.openSync, never close, until it throws.
const fs = require('fs');
const fds = [];
let first = -1, err;
try {
  for (;;) { const fd = fs.openSync('/dev/null', 'r'); if (first < 0) first = fd; fds.push(fd); }
} catch (e) { err = e; }
const n = fds.length;
for (const fd of fds) fs.closeSync(fd);
console.log(`first_fd=${first} opened=${n} code=${err.code} message=${err.message}`);
