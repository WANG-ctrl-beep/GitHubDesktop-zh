// Dump untranslated UI strings (broadened context rules) for dictionary expansion.
const fs = require('fs');
const acorn = require('acorn');

const [, , file, dictPath, outPath, limitArg] = process.argv;
const limit = Number(limitArg || 250);
const src = fs.readFileSync(file, 'utf8');
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

let ast;
for (const o of [{ ecmaVersion: 'latest', sourceType: 'script' }, { ecmaVersion: 'latest', sourceType: 'module' }]) {
  try { ast = acorn.parse(src, o); break; } catch (e) {}
}

const UI_KEYS = new Set(['children','title','label','placeholder','aria-label','ariaLabel','description','header','subheader','text','message','caption','buttonText','buttonLabel','alt','summary','hint','note','body','content','emptyMessage','noResultsMessage','dialogTitle','headerTitle','tooltip','buttonAriaLabel','tooltipString','errorMessage','warningMessage','titleText','linkText','actionName']);
const UI_CAMEL = new Set(['okButtonText','cancelButtonText','buttonText','summaryText','placeholderText','pathPlaceholder','namePlaceholder','dropdownAriaLabel','ariaLiveMessage','actionTitle','contentTitle','okButtonTitle','screenReaderMessage','branchPlaceholder','contentHeaderAccessory']);
const JSX_ATTRS = new Set(['title','aria-label','placeholder','alt']);

function isJsxLike(c) {
  if (!c) return false;
  if (c.type === 'Identifier') return /^(createElement|jsx|jsxs|_jsx|_jsxs|h)$/.test(c.name);
  if (c.type === 'MemberExpression' && !c.computed && c.property.type === 'Identifier') return /^(createElement|jsx|jsxs|h)$/.test(c.property.name);
  return false;
}

const hits = new Map(); // text -> {ctx:Set, n:number}
function add(text, ctx) {
  if (!text || text.length < 2) return;
  if (dict[text] !== undefined) return;
  if (!/[A-Za-z]{2}/.test(text)) return;
  if (/^[\w./-]+\.(js|css|png|svg|json|ts|tsx)$/.test(text)) return;
  if (/^(https?:)?\/\//.test(text)) return;
  // skip code-ish strings
  if (/[{};]|=>|===|function\s|window\.|document\./.test(text)) return;
  if (/^[a-z][a-zA-Z0-9]*$/.test(text) && !/^[A-Z]/.test(text) && text.length > 1) {
    // camelCase single token: keep only if it looks like a word phrase we care about (skip ids/classes)
    if (/[A-Z]/.test(text)) return;
  }
  const e = hits.get(text) || { ctx: new Set(), n: 0 };
  e.ctx.add(ctx); e.n++;
  hits.set(text, e);
}

(function walk(node, parent) {
  if (!node || typeof node.type !== 'string') return;
  if (node.type === 'Literal' && typeof node.value === 'string') {
    let ctx = null;
    if (parent) {
      if (parent.type === 'CallExpression' && isJsxLike(parent.callee)) {
        const idx = parent.arguments.indexOf(node);
        if (idx === 0) ctx = /^(div|span|p|a|li|ul|ol|h1|h2|h3|h4|label|button|input|form|img|svg|section|header|footer|main|nav|table|tr|td|th|select|option|textarea|pre|code|hr|br|strong|em|small|sub|sup|i|b|u|s)$/.test(node.value) ? null : 'jsx-child';
        else if (idx >= 1) ctx = 'jsx-child';
      } else if (parent.type === 'Property' && parent.value === node) {
        const k = parent.key.type === 'Identifier' ? parent.key.name : parent.key.type === 'Literal' ? String(parent.key.value) : null;
        if (k && (UI_KEYS.has(k) || UI_CAMEL.has(k))) ctx = 'prop:' + k;
      } else if (parent.type === 'JSXAttribute' && parent.value === node) {
        if (parent.name && JSX_ATTRS.has(parent.name.name)) ctx = 'jsx-attr';
      }
    }
    if (ctx) add(node.value, ctx);
    return;
  }
  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    const raw = node.quasis[0].value.cooked;
    if (parent && parent.type === 'CallExpression' && isJsxLike(parent.callee) && parent.arguments.indexOf(node) >= 1) add(raw, 'jsx-child');
    return;
  }
  for (const k of Object.keys(node)) {
    if (k === 'type' || k === 'start' || k === 'end' || k === 'loc' || k === 'range') continue;
    const v = node[k];
    if (Array.isArray(v)) { for (const c of v) walk(c, node); }
    else if (v && typeof v.type === 'string') walk(v, node);
  }
})(ast, null);

const rows = [...hits.entries()].sort((a, b) => b[1].n - a[1].n || a[0].length - b[0].length).slice(0, limit);
const lines = rows.map(([t, e]) => `${e.n}\t${[...e.ctx].join(',').slice(0, 40)}\t${JSON.stringify(t)}`);
fs.writeFileSync(outPath, lines.join('\n') + '\n', 'utf8');
console.log(`untranslated UI strings: total=${hits.size}, wrote ${rows.length} -> ${outPath}`);
