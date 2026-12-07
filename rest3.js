const fs = require('fs');
const L = fs.readFileSync('audit.txt', 'utf8').split('\n');
const i = L.findIndex(l => l.includes('remaining English'));
const items = [];
for (const l of L.slice(i + 1)) {
  const m = /^\[([^\]]+)\] (".*")$/.exec(l);
  if (!m) continue;
  try { items.push([m[1], JSON.parse(m[2])]); } catch { }
}
const pick = items.filter(([c]) => c === 'jsx-child' || c === 'return' || c.startsWith('prop:'));
console.log('total', items.length, 'picked', pick.length);
for (const [c, v] of pick) console.log('###[' + c + '] ' + v.replace(/\n/g, '\\n'));
