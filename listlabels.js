const fs = require('fs');
const s = fs.readFileSync(process.argv[2], 'utf8');
const set = new Set();
for (const m of s.matchAll(/label:"([^"]+)"/g)) {
  const t = m[1];
  if (/[A-Za-z]{2}/.test(t) && !/[\u4e00-\u9fa5]/.test(t)) set.add(t);
}
console.log([...set].join('\n'));
