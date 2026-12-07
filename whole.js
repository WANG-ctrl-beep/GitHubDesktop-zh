// Keep only whole phrases: no leading/trailing space padding, i.e. strings that
// render as their own sentence rather than being glued between two others.
const fs = require('fs');
const lines = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n');
const keep = [];
for (const l of lines) {
  const parts = l.split('\t');
  if (parts.length < 3) continue;
  let t;
  try { t = JSON.parse(parts.slice(2).join('\t')); } catch { continue; }
  if (typeof t !== 'string') continue;
  if (t !== t.trim()) continue;              // padded fragment -> skip
  if (t.length < 12) continue;
  keep.push(`${JSON.stringify(t)}`);
}
fs.writeFileSync(process.argv[3], keep.join('\n') + '\n', 'utf8');
console.log('whole phrases:', keep.length);
console.log(keep.join('\n'));
