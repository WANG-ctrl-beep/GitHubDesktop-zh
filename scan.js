// Scan a webpack/react bundle for UI-text candidate string literals.
const fs = require('fs');
const acorn = require('acorn');
const walk = require('acorn-walk');

const file = process.argv[2];
const out = process.argv[3] || 'candidates.json';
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
  'aria-description', 'description', 'header', 'subheader', 'text', 'message',
  'caption', 'buttonText', 'buttonLabel', 'okButtonLabel', 'cancelButtonLabel',
  'tooltip', 'alt', 'summary', 'hint', 'note', 'body', 'content', 'emptyMessage',
  'noResultsMessage', 'submitButtonText', 'submitButton', 'dialogTitle',
  'headerTitle', 'buttonAriaLabel', 'tooltipString', 'errorMessage',
  'warningMessage', 'titleText', 'linkText', 'actionName', 'displayName',
]);

const SKIP_KEYS = new Set([
  'className', 'id', 'key', 'name', 'type', 'href', 'src', 'path', 'url', 'to',
  'event', 'kind', 'role', 'target', 'value', 'code', 'tag', 'variant', 'size',
  'color', 'icon', 'symbol', 'style', 'method', 'branch', 'sha', 'email',
  'login', 'endpoint', 'token', 'hash', 'file', 'mode', 'status', 'state',
]);

// Strings that look like code/CSS/paths/data, not prose.
function looksUI(s) {
  if (!s || s.length < 2 || s.length > 400) return false;
  if (!/[A-Za-z]/.test(s)) return false;
  if (/^[\w$./\\:-]+$/.test(s) && !/\s/.test(s) && !/^[A-Z][a-z]+[A-Z]/.test(s)) {
    // single token without spaces: allow only if it is a plausible UI word
    if (!/^[A-Z]/.test(s)) return false;
    if (/[./\\_@{}<>]/.test(s)) return false;
  }
  if (/^\s|\s$/.test(s)) return false;              // padded -> not UI
  if (/[{}<>`]/.test(s)) return false;              // code fragments
  if (/(px|em|rem|rgba?|0x[0-9a-f]+|^\d|\.(js|ts|tsx|css|png|svg|json)$)/i.test(s)) return false;
  if (/\bclassName\b|=>|function\(|var |const |return /.test(s)) return false;
  if (/^(https?:|\/\/|www\.|mailto:|#)/i.test(s)) return false;
  if (/^[A-Z0-9_]{4,}$/.test(s)) return false;      // CONSTANTS
  if (!/[a-zA-Z]{2}/.test(s)) return false;
  return true;
}

const cands = new Map(); // text -> {count, contexts:Set}
function add(node, ctx) {
  if (!looksUI(node.value)) return;
  const e = cands.get(node.value) || { count: 0, ctx: new Set() };
  e.count++; e.ctx.add(ctx);
  cands.set(node.value, e);
}

function isJsxLike(callee) {
  if (!callee) return false;
  if (callee.type === 'Identifier') return /^(createElement|jsx|jsxs|_jsx|_jsxs|h)$/.test(callee.name);
  if (callee.type === 'MemberExpression' && !callee.computed && callee.property.type === 'Identifier') {
    return /^(createElement|jsx|jsxs|h)$/.test(callee.property.name);
  }
  return false;
}

// Manual traversal so we always know the parent chain.
(function walkNode(node, parent, key) {
  if (!node || typeof node.type !== 'string') return;

  if (node.type === 'Literal' && typeof node.value === 'string') {
    let ctx = null;
    if (parent) {
      if (parent.type === 'CallExpression' && isJsxLike(parent.callee)) {
        const idx = parent.arguments.indexOf(node);
        if (idx >= 2) ctx = 'jsx-child';
        else if (idx === 1) ctx = null; // props object position, handled below
        else ctx = 'call-arg0';
      } else if (parent.type === 'Property' && parent.value === node) {
        const k = parent.key.type === 'Identifier' ? parent.key.name
          : parent.key.type === 'Literal' ? String(parent.key.value) : null;
        if (k && SKIP_KEYS.has(k)) ctx = null;
        else if (k && UI_KEYS.has(k)) ctx = 'prop:' + k;
        else if (k && /^[a-z][A-Za-z]*$/.test(k) && /[A-Z]/.test(k.slice(1))) ctx = 'prop-camel:' + k;
      } else if (parent.type === 'JSXAttribute' && parent.value === node) {
        ctx = 'jsx-attr:' + (parent.name && parent.name.name);
      } else if (parent.type === 'BinaryExpression' || parent.type === 'ConditionalExpression') {
        ctx = 'expr-frag';
      } else if (parent.type === 'VariableDeclarator') {
        ctx = 'var-init';
      } else if (parent.type === 'ReturnStatement') {
        ctx = 'return';
      } else if (parent.type === 'ArrayExpression') {
        ctx = 'array-item';
      } else if (parent.type === 'AssignmentExpression') {
        ctx = 'assign';
      }
    }
    if (ctx) add(node, ctx);
    return;
  }

  if (node.type === 'JSXText') {
    const t = node.value.replace(/\s+/g, ' ').trim();
    if (t && /[A-Za-z]{2}/.test(t)) {
      const e = cands.get(t) || { count: 0, ctx: new Set() };
      e.count++; e.ctx.add('jsxtext'); cands.set(t, e);
    }
    return;
  }

  for (const k of Object.keys(node)) {
    if (k === 'type' || k === 'start' || k === 'end' || k === 'loc' || k === 'range') continue;
    const v = node[k];
    if (Array.isArray(v)) { for (const c of v) walkNode(c, node, k); }
    else if (v && typeof v.type === 'string') walkNode(v, node, k);
  }
})(ast, null, null);

const rows = [...cands.entries()].map(([text, e]) => ({
  text, count: e.count, ctx: [...e.ctx].sort(),
})).sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));

fs.writeFileSync(out, JSON.stringify(rows, null, 1));
console.log('candidates:', rows.length);
console.log('top 60:');
for (const r of rows.slice(0, 60)) console.log(String(r.count).padStart(4), JSON.stringify(r.text), r.ctx.join(','));
