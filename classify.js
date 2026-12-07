// Split remaining UI-position English into: translate / skip.
const fs = require('fs');
const lines = fs.readFileSync('audit-renderer.txt', 'utf8').split('\n');
const start = lines.findIndex(l => l.includes('remaining English'));
const items = [];
for (const l of lines.slice(start + 1)) {
  const m = /^\[([^\]]+)\] (".*")$/.exec(l);
  if (!m) continue;
  let v;
  try { v = JSON.parse(m[2]); } catch { continue; }
  items.push({ ctx: m[1], v });
}

const SKIP = [
  /^This turn (MUST|is)/,
  /^Provide the complete plan in this turn/,
  /^Group cohesive changes/,
  /^Reasons selected units/,
  /^generate-commit-message-override/,
  /^Select the changes you want to commit and Copilot will split/,
  /Copilot request handler returned/,
  /^First argument to /,
  /^Cannot make set from type/,
  /^May not write null values/,
  /^stream\./,
  /string refs are not supported/,
  /inAnyRange|ReactCSS|invariant/i,
  /^(THE SERVICE|YOU EXPRESSLY|GOVERNING LAW|No Waiver|Entire Agreement|Third-Party Packages|Unless otherwise agreed|If you configure the Software|The names GitHub|The license grant included|The Software may collect|To the extent the terms of the licenses|The open source license for the Software|The Software may include an auto-update|These GitHub Open Source Applications Terms|No Modifications)/,
  /^\s*$/,
];
const isEula = (s) => s.length > 700;

const ui = [], skip = [];
for (const it of items) {
  const hit = SKIP.some(r => r.test(it.v)) || isEula(it.v);
  (hit ? skip : ui).push(it);
}

fs.writeFileSync('ui-todo.txt', ui.map(i => `[${i.ctx}] ${JSON.stringify(i.v)}`).join('\n'), 'utf8');
console.log('total', items.length, 'translate', ui.length, 'skip', skip.length);
console.log('\n--- first 25 to translate ---');
for (const i of ui.slice(0, 25)) console.log(`[${i.ctx}] ${JSON.stringify(i.v)}`);
