const fs = require('fs');
const path = process.argv[2];
let src = fs.readFileSync(path, 'utf8');

const reps = [
  ['`Fetching ${t.name}`', '`正在获取 ${t.name}`'],
  ['`Fetch ${e}`', '`获取 ${e}`'],
  ['`Push ${a.join(" and ")}`', '`推送 ${a.join(" 和 ")}`'],
  ['`Push ${t.name}`', '`推送 ${t.name}`'],
  ['`Pull ${(0,Nc.Z)(n.behind)}`', '`拉取 ${(0,Nc.Z)(n.behind)}`'],
  ['`Pull ${t.name}`', '`拉取 ${t.name}`'],
  ['"Fetch"', '"获取"'],
  ['"Force push"', '"强制推送"'],
];

let applied = 0; const skipped = [];
for (const [o, n] of reps) {
  const c = src.split(o).length - 1;
  if (c === 1) { src = src.replace(o, n); applied++; }
  else skipped.push(c + ' x ' + JSON.stringify(o).slice(0, 70));
}
fs.writeFileSync(path, src, 'utf8');
console.log('applied', applied, 'of', reps.length);
if (skipped.length) { console.log('SKIPPED:'); for (const s of skipped) console.log('  ' + s); }
