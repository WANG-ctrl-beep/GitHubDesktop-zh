const fs = require('fs');
let main = JSON.parse(fs.readFileSync('dict.json', 'utf8').replace(/^\uFEFF/, ''));
let added = 0;
for (const f of process.argv.slice(2)) {
  const txt = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '');
  const obj = JSON.parse(txt);
  for (const [k, v] of Object.entries(obj)) {
    if (main[k] !== v) added++;
    main[k] = v;
  }
}
fs.writeFileSync('dict.json', JSON.stringify(main, null, 1), 'utf8');
console.log('total keys', Object.keys(main).length, 'updated', added);
