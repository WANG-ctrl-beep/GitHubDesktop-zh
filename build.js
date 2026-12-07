// Build a dict JSON from a translation file (#n|译文) + index.json
const fs = require('fs');
const [, , trFile, outFile] = process.argv;
const idx = JSON.parse(fs.readFileSync('index.json', 'utf8'));
const byN = new Map(idx.map(o => [o.n, o.v]));
const dict = {};
let ok = 0, bad = 0;
for (const line of fs.readFileSync(trFile, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  const i = line.indexOf('|');
  if (i < 0 || !line.startsWith('#')) { bad++; continue; }
  const n = Number(line.slice(1, i));
  let t = line.slice(i + 1);
  const src = byN.get(n);
  if (src === undefined) { console.log('no index for', n); bad++; continue; }
  t = t.replace(/\\n/g, '\n');
  if (t === src) { bad++; continue; }
  dict[src] = t;
  ok++;
}
fs.writeFileSync(outFile, JSON.stringify(dict, null, 2), 'utf8');
console.log(`${outFile}: entries=${ok} skipped=${bad}`);
