const fs = require('fs');
const path = process.argv[2];
let src = fs.readFileSync(path, 'utf8');

const reps = [
  // date-fns enUS locale 的 addSuffix 后缀：把 "in X" / "X ago" 换成中文
  ['n.comparison&&n.comparison>0?"in "+i:i+" ago"', 'n.comparison&&n.comparison>0?i+"后":i+"前"'],
  // Intl.RelativeTimeFormat 硬编码 en-US → zh-CN
  ['a("en-US",{numeric:"auto"})', 'a("zh-CN",{numeric:"auto"})'],
];

let applied = 0; const skipped = [];
for (const [o, n] of reps) {
  const c = src.split(o).length - 1;
  if (c === 1) { src = src.replace(o, n); applied++; }
  else skipped.push(c + ' x ' + o.slice(0, 70));
}
fs.writeFileSync(path, src, 'utf8');
console.log('applied', applied, 'of', reps.length);
if (skipped.length) { console.log('SKIPPED:'); for (const s of skipped) console.log('  ' + s); }
