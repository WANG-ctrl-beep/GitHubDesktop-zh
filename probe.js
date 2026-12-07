const fs = require('fs');
const s = fs.readFileSync(process.argv[2], 'utf8');
const keys = process.argv.slice(3);
for (const k of keys) {
  let i = s.indexOf(k), c = 0;
  while (i >= 0 && c < 2) {
    console.log('== ' + k + ' @' + i);
    console.log(s.slice(Math.max(0, i - 130), i + k.length + 130).replace(/\n/g, '\\n'));
    i = s.indexOf(k, i + 1); c++;
  }
  if (c === 0) console.log('== ' + k + ' : NOT FOUND');
}
