// Split ui-todo.txt into chunks, and keep an index for assembling later.
const fs = require('fs');
const lines = fs.readFileSync('ui-todo.txt', 'utf8').split('\n').filter(Boolean);
const items = [];
for (const l of lines) {
  const m = /^\[([^\]]+)\] (".*")$/.exec(l);
  if (!m) continue;
  items.push({ ctx: m[1], v: JSON.parse(m[2]) });
}
const CHUNK = Number(process.argv[2] || 85);
const idx = [];
const total = Math.ceil(items.length / CHUNK);
for (let c = 0; c < total; c++) {
  const part = items.slice(c * CHUNK, (c + 1) * CHUNK);
  const out = part.map((it, j) => {
    const n = c * CHUNK + j + 1;
    idx.push({ n, v: it.v });
    return `#${n}|${it.ctx}|${it.v.replace(/\r?\n/g, '\\n')}`;
  });
  fs.writeFileSync(`blk${c + 1}.txt`, out.join('\n'), 'utf8');
}
fs.writeFileSync('index.json', JSON.stringify(idx), 'utf8');
console.log('items', items.length, 'chunks', total, 'chars', items.reduce((a, b) => a + b.v.length, 0));
