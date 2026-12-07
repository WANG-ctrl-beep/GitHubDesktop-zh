const fs = require('fs');
const path = process.argv[2];
let src = fs.readFileSync(path, 'utf8');

// 长串优先，避免子串被提前替换
const reps = [
  // ---- 相对时间（GitHub Desktop 自带 i18n 占位符模板，非 date-fns）----
  ['less than {{count}} seconds', '不到 {{count}} 秒'],
  ['less than {{count}} minutes', '不到 {{count}} 分钟'],
  ['almost {{count}} years', '将近 {{count}} 年'],
  ['about {{count}} months', '约 {{count}} 个月'],
  ['about {{count}} weeks', '约 {{count}} 周'],
  ['about {{count}} hours', '约 {{count}} 小时'],
  ['over {{count}} years', '超过 {{count}} 年'],
  ['about {{count}} years', '约 {{count}} 年'],
  ['{{count}} seconds', '{{count}} 秒'],
  ['{{count}} minutes', '{{count}} 分钟'],
  ['{{count}} hours', '{{count}} 小时'],
  ['{{count}} days', '{{count}} 天'],
  ['{{count}} weeks', '{{count}} 周'],
  ['{{count}} months', '{{count}} 个月'],
  ['{{count}} years', '{{count}} 年'],
  ['less than a second', '不到 1 秒'],
  ['less than a minute', '不到 1 分钟'],
  ['almost 1 year', '将近 1 年'],
  ['about 1 month', '约 1 个月'],
  ['about 1 week', '约 1 周'],
  ['about 1 hour', '约 1 小时'],
  ['over 1 year', '超过 1 年'],
  ['about 1 year', '约 1 年'],
  ['half a minute', '半分钟'],
  ['1 second', '1 秒'],
  ['1 minute', '1 分钟'],
  ['1 hour', '1 小时'],
  ['1 day', '1 天'],
  ['1 week', '1 周'],
  ['1 month', '1 个月'],
  ['1 year', '1 年'],

  // ---- 模板字符串（工具栏按钮 / 复选框文案）----
  ['`Fetch the latest changes from ${t}`', '`从 ${t} 获取最新更改`'],
  ['`Fetch ${t}`', '`获取 ${t}`'],
  ['`Pull ${e} with rebase`', '`变基拉取 ${e}`'],
  ['`Push ${e}`', '`推送 ${e}`'],
  ['`Pull ${e}`', '`拉取 ${e}`'],
  ['${(0,Nc.Z)(n.length)} changed file${vm(n.length)}', '${(0,Nc.Z)(n.length)} 个文件已更改'],
  ['${(0,Nc.Z)(s)} of ', '其中 '],
  ['m="Current branch"', 'm="当前分支"'],
];

let applied = 0, skipped = [];
for (const [oldS, newS] of reps) {
  const count = src.split(oldS).length - 1;
  if (count === 1) { src = src.replace(oldS, newS); applied++; }
  else skipped.push(count + ' x ' + JSON.stringify(oldS).slice(0, 70));
}
fs.writeFileSync(path, src, 'utf8');
console.log('applied', applied, 'of', reps.length);
if (skipped.length) { console.log('SKIPPED:'); for (const s of skipped) console.log('  ' + s); }
