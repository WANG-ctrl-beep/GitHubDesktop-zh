const fs = require('fs');
const L = fs.readFileSync('audit-renderer2.txt', 'utf8').split('\n');
const i = L.findIndex(l => l.includes('remaining English'));
const items = [];
for (const l of L.slice(i + 1)) {
  const m = /^\[([^\]]+)\] (".*")$/.exec(l);
  if (!m) continue;
  try { items.push([m[1], JSON.parse(m[2])]); } catch { }
}
const short = items.filter(([, v]) => v.length <= 170);
console.log('total', items.length, 'short(<=170)', short.length, 'long', items.length - short.length);
for (const [c, v] of short) console.log('[' + c + '] ' + v.replace(/\n/g, '\\n').slice(0, 165));
