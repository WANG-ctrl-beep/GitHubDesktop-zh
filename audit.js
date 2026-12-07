// Audit: how much UI-visible English is left in a bundle.
// Classifies every string literal that sits in a UI-text position.
const fs = require('fs');
const acorn = require('acorn');

const [, , file] = process.argv;
const src = fs.readFileSync(file, 'utf8');

let ast;
for (const opts of [
  { ecmaVersion: 'latest', sourceType: 'script' },
  { ecmaVersion: 'latest', sourceType: 'module' },
]) {
  try { ast = acorn.parse(src, opts); break; } catch (e) { /* next */ }
}
if (!ast) { console.error('parse failed'); process.exit(1); }

const UI_KEYS = new Set([
  'children', 'title', 'label', 'placeholder', 'aria-label', 'ariaLabel',
  'description', 'header', 'subheader', 'text', 'message', 'caption',
  'buttonText', 'buttonLabel', 'alt', 'summary', 'hint', 'note', 'body',
  'content', 'emptyMessage', 'noResultsMessage', 'dialogTitle', 'headerTitle',
  'tooltip', 'buttonAriaLabel', 'tooltipString', 'errorMessage', 'warningMessage',
  'titleText', 'linkText', 'actionName',
]);
const UI_CAMEL = new Set([
  'okButtonText', 'cancelButtonText', 'buttonText', 'summaryText', 'placeholderText',
  'pathPlaceholder', 'namePlaceholder', 'dropdownAriaLabel', 'ariaLiveMessage',
  'actionTitle', 'contentTitle', 'okButtonTitle', 'screenReaderMessage',
  'branchPlaceholder', 'contentHeaderAccessory', 'firstActionValue',
]);
const JSX_ATTRS = new Set(['title', 'aria-label', 'placeholder', 'alt']);

const isLabelish = (s) => typeof s === 'string' && s.length >= 8 && /\s/.test(s) && /^[A-Za-z&]/.test(s);
const isJsxLike = (c) => {
  if (!c) return false;
  if (c.type === 'Identifier') return /^(createElement|jsx|jsxs|_jsx|_jsxs|h)$/.test(c.name);
  if (c.type === 'MemberExpression' && !c.computed && c.property.type === 'Identifier')
    return /^(createElement|jsx|jsxs|h)$/.test(c.property.name);
  return false;
};

const HAN = /[\u4e00-\u9fa5]/;
const buckets = {};   // ctx -> {done:Set, todo:Set}
function rec(ctx, v, done) {
  (buckets[ctx] ||= { done: new Set(), todo: new Set() });
  buckets[ctx][done ? 'done' : 'todo'].add(v);
}

(function walk(node, parent) {
  if (!node || typeof node.type !== 'string') return;

  if (node.type === 'Literal' && typeof node.value === 'string') {
    const v = node.value;
    let ctx = null, eligible = false;
    if (parent) {
      if (parent.type === 'CallExpression' && isJsxLike(parent.callee) && parent.arguments.indexOf(node) >= 1) {
        ctx = 'jsx-child'; eligible = true;
      } else if (parent.type === 'Property' && parent.value === node) {
        const k = parent.key.type === 'Identifier' ? parent.key.name
          : parent.key.type === 'Literal' ? String(parent.key.value) : null;
        if (k && (UI_KEYS.has(k) || UI_CAMEL.has(k))) { ctx = 'prop:' + k; eligible = true; }
      } else if (parent.type === 'JSXAttribute' && parent.value === node) {
        if (parent.name && JSX_ATTRS.has(parent.name.name)) { ctx = 'jsx-attr'; eligible = true; }
      } else if (parent.type === 'CallExpression' && parent.arguments.indexOf(node) >= 1 && isLabelish(v)) {
        ctx = 'call-arg'; eligible = true;
      } else if (parent.type === 'ReturnStatement' && parent.argument === node && isLabelish(v)) {
        ctx = 'return'; eligible = true;
      } else if (parent.type === 'ConditionalExpression' && (parent.consequent === node || parent.alternate === node) && isLabelish(v)) {
        ctx = 'ternary'; eligible = true;
      } else if (parent.type === 'LogicalExpression' && isLabelish(v)) {
        ctx = 'logical'; eligible = true;
      }
    }
    if (eligible) {
      // is it user-facing English?  letters + spaces, not an identifier/URL/path
      const looksEnglish = /[A-Za-z]{2}/.test(v) && !/^[\w./\\-]+$/.test(v)
        && !/^(https?:|\/|[A-Z]:\\)/.test(v) && !/^[@.#]/.test(v);
      if (HAN.test(v)) rec(ctx, v, true);
      else if (looksEnglish) rec(ctx, v, false);
    }
    return;
  }

  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    const raw = node.quasis[0].value.cooked;
    if (parent && parent.type === 'CallExpression' && !isJsxLike(parent.callee)
        && parent.arguments.indexOf(node) >= 1 && isLabelish(raw)) {
      if (HAN.test(raw)) rec('call-arg-tpl', raw, true);
      else rec('call-arg-tpl', raw, false);
    }
    return;
  }

  for (const k of Object.keys(node)) {
    if (k === 'type' || k === 'start' || k === 'end' || k === 'loc' || k === 'range') continue;
    const v = node[k];
    if (Array.isArray(v)) { for (const c of v) walk(c, node); }
    else if (v && typeof v.type === 'string') walk(v, node);
  }
})(ast, null);

const lines = [];
let td = 0, tt = 0;
lines.push('ctx                     done  todo');
for (const [ctx, b] of Object.entries(buckets).sort()) {
  td += b.done.size; tt += b.todo.size;
  lines.push(ctx.padEnd(24) + String(b.done.size).padStart(4) + String(b.todo.size).padStart(6));
}
lines.push(''.padEnd(24, '-'));
lines.push('TOTAL'.padEnd(24) + String(td).padStart(4) + String(tt).padStart(6));

const todoAll = [];
for (const [ctx, b] of Object.entries(buckets)) for (const v of b.todo) todoAll.push([ctx, v]);
todoAll.sort((a, b) => b[1].length - a[1].length);
lines.push('');
lines.push('== remaining English in UI positions (' + todoAll.length + ') ==');
for (const [ctx, v] of todoAll) lines.push(`[${ctx}] ${JSON.stringify(v)}`);

fs.writeFileSync('audit.txt', lines.join('\n'), 'utf8');
console.log(lines.slice(0, 14).join('\n'));
console.log('\nfull report -> audit.txt');
