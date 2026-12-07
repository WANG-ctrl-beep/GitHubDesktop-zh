const fs = require('fs');
const acorn = require('acorn');
const walk = require('acorn-walk');
const file = process.argv[2];
const src = fs.readFileSync(file, 'utf8');
const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module' });

const isLabelish = s => typeof s === 'string' && s.length >= 8 && /\s/.test(s) && /^[A-Za-z&]/.test(s);
const BAD = /[\/\\{}<>$]|--|:\/\/|\.js\b|\.git\b|%s|%d/;

const quasi = new Map();   // text -> count
const interp = new Map();  // has interpolation
const plural = new Map();  // one/other values
const assign = new Map();

const parentOf = new Map();
walk.full(ast, n => { });
// build parent map
(function build(node, parent) {
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v)) for (const c of v) if (c && typeof c.type === 'string') { parentOf.set(c, node); build(c, node); }
    else if (v && typeof v.type === 'string') { parentOf.set(v, node); build(v, node); }
  }
})(ast, null);

walk.simple(ast, {
  TemplateLiteral(node) {
    const hasVal = node.expressions.length > 0;
    for (const q of node.quasis) {
      const t = q.value.cooked;
      if (!isLabelish(t) || BAD.test(t)) continue;
      const m = hasVal ? interp : quasi;
      m.set(t, (m.get(t) || 0) + 1);
    }
  },
  Property(node) {
    const k = node.key.type === 'Identifier' ? node.key.name : (node.key.type === 'Literal' ? String(node.key.value) : '');
    if (!['one', 'other', 'zero', 'two', 'few', 'many'].includes(k)) return;
    if (node.value.type !== 'Literal' || typeof node.value.value !== 'string') return;
    const v = node.value.value;
    plural.set(v, (plural.get(v) || 0) + 1);
  },
  AssignmentExpression(node) {
    const parent = parentOf.get(node);
    if (parent && parent.type === 'VariableDeclarator') {
      if (node.right && node.right.type === 'Literal' && typeof node.right.value === 'string') {
        const v = node.right.value;
        if (isLabelish(v) && !BAD.test(v)) assign.set(v, (assign.get(v) || 0) + 1);
      }
    }
  },
});

const dump = (name, m) => {
  console.log('## ' + name + ' unique=' + m.size + ' total=' + [...m.values()].reduce((a, b) => a + b, 0));
  for (const [k, c] of [...m.entries()].slice(0, Number(process.argv[3] || 25))) console.log('  ' + c + ' | ' + k.replace(/\n/g, '\\n').slice(0, 120));
};
dump('template-no-interp', quasi);
dump('template-with-interp', interp);
dump('plural-forms', plural);
dump('assign-literal', assign);
