// Is the volume holding this folder case-insensitive? Create CaseProbe.tmp, look it up as caseprobe.tmp.
const fs = require('fs');
fs.writeFileSync('CaseProbe.tmp', 'x');
console.log('existsSync("caseprobe.tmp") after writing "CaseProbe.tmp":', fs.existsSync('caseprobe.tmp'));
console.log('readdirSync has "caseprobe.tmp":', fs.readdirSync('.').includes('caseprobe.tmp'));
fs.unlinkSync('CaseProbe.tmp');
