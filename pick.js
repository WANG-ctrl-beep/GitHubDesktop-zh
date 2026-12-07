// Filter todo list down to plausible untranslated English UI sentences.
const fs = require('fs');
const lines = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n');
const out = [];
for (const l of lines) {
  const parts = l.split('\t');
  if (parts.length < 3) continue;
  let t;
  try { t = JSON.parse(parts.slice(2).join('\t')); } catch { continue; }
  if (typeof t !== 'string') continue;
  if (!/[A-Za-z]{3}/.test(t)) continue;
  if (/[\u4e00-\u9fa5]/.test(t)) continue;
  if (t.length < 14) continue;
  if (!/\s/.test(t)) continue;
  if (/[{}<>]|=>|\.js\b|https?:|^~(?!\/)/.test(t)) continue;
  out.push(`${parts[0]}\t${parts[1]}\t${JSON.stringify(t)}`);
}
fs.writeFileSync(process.argv[3], out.join('\n') + '\n', 'utf8');
console.log('candidate sentences:', out.length);
