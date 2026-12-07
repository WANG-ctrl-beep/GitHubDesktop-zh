// Apply a translation dictionary to a React/JSX bundle, replacing only
// string literals that sit in UI-text positions.
const fs = require('fs');
const path = require('path');
const acorn = require('acorn');

const [, , file, dictPath, mode] = process.argv;
const apply = mode === '--apply';
const src = fs.readFileSync(file, 'utf8');
const dict = JSON.parse(fs.readFileSync(dictPath, 'utf8'));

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

// Only multi-word, sentence-like strings are safe to swap when they sit in
// expression positions (return / ternary / logical): single tokens there are
// usually status codes or channel names, not UI text.
function isLabelish(s) {
  return typeof s === 'string' && s.length >= 8 && /\s/.test(s) && /^[A-Za-z&]/.test(s);
}

function isJsxLike(callee) {
  if (!callee) return false;
  if (callee.type === 'Identifier') return /^(createElement|jsx|jsxs|_jsx|_jsxs|h)$/.test(callee.name);
  if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
    return /^(createElement|jsx|jsxs|h)$/.test(callee.property.name);
  }
  return false;
}

const edits = [];        // {start,end,text,key}
const unsafeHits = [];   // dict key present but in unsafe ctx
const stats = { scanned: 0 };

(function walk(node, parent) {
  if (!node || typeof node.type !== 'string') return;

  if (node.type === 'Literal' && typeof node.value === 'string') {
    stats.scanned++;
    const v = node.value;
    if (dict[v] !== undefined) {
      let safe = false;
      if (parent) {
        if (parent.type === 'CallExpression' && isJsxLike(parent.callee)) {
          const idx = parent.arguments.indexOf(node);
          // index 0 is the element/component type; 1 may be props or a fragment child array.
          safe = idx >= 1 && !(idx === 0);
        } else if (parent.type === 'Property' && parent.value === node) {
          const k = parent.key.type === 'Identifier' ? parent.key.name
            : parent.key.type === 'Literal' ? String(parent.key.value) : null;
          safe = !!k && (UI_KEYS.has(k) || UI_CAMEL.has(k));
        } else if (parent.type === 'JSXAttribute' && parent.value === node) {
          safe = !!parent.name && JSX_ATTRS.has(parent.name.name);
        } else if (parent.type === 'CallExpression') {
          // helper calls like renderButtonGroupButton(icon, "Create a …")
          const idx = parent.arguments.indexOf(node);
          safe = idx >= 1 && isLabelish(v);
        } else if (parent.type === 'ReturnStatement' && parent.argument === node) {
          safe = isLabelish(v);
        } else if (parent.type === 'ConditionalExpression' && (parent.consequent === node || parent.alternate === node)) {
          safe = isLabelish(v);
        } else if (parent.type === 'LogicalExpression' && (parent.left === node || parent.right === node)) {
          safe = isLabelish(v);
        }
      }
      if (safe) edits.push({ start: node.start, end: node.end, text: JSON.stringify(dict[v]), key: v });
      else unsafeHits.push(v);
    }
    return;
  }

  if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
    const raw = node.quasis[0].value.cooked;
    if (dict[raw] !== undefined) {
      if (parent && parent.type === 'CallExpression' && isJsxLike(parent.callee)
          && parent.arguments.indexOf(node) >= 2) {
        edits.push({ start: node.start, end: node.end, text: '`' + dict[raw].replace(/[`\\$]/g, '\\$&') + '`', key: raw });
      }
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

const uniq = (a) => [...new Set(a)];
const missing = Object.keys(dict).filter(k => !edits.some(e => e.key === k));

console.log(`file=${path.basename(file)} literals=${stats.scanned} edits=${edits.length}`);
console.log(`applied-keys=${uniq(edits.map(e => e.key)).length}/${Object.keys(dict).length}`);
console.log(`\n== dict keys never matched (spelling mismatch) ==`);
for (const k of missing) console.log('  ' + JSON.stringify(k));
if (unsafeHits.length) {
  console.log(`\n== dict keys also present in NON-UI position (left untouched) ==`);
  console.log('  ' + uniq(unsafeHits).slice(0, 60).join(' | '));
}

if (apply) {
  edits.sort((a, b) => b.start - a.start);
  let out = src;
  for (const e of edits) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  fs.writeFileSync(file, out, 'utf8');
  console.log(`\nWROTE ${file} (${src.length} -> ${out.length} bytes)`);
}
