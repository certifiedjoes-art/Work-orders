// Extracts one App screen block from src/19-app.js into its own component
// file using Babel's parser + scope analysis (exact and reliable).
//
// Usage: node codemod-screen.cjs <screenKey> [--dry]
const fs = require('fs');
const path = require('path');
const babelParser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const REPO = '/home/sam/Documents/Forgejo/Work-orders';
const SRC = path.join(REPO, 'src');
const APP = path.join(SRC, '19-app.js');
const BUILD = path.join(REPO, 'build.js');

const screenKey = process.argv[2] || 'machines';
const DRY = process.argv.includes('--dry');
const HOOK_NAMES = new Set(['useState', 'useEffect', 'useRef', 'useMemo', 'useCallback', 'useLayoutEffect', 'useContext', 'useImperativeHandle']);
const sCandidateFileGuard = '19s-' + screenKey.replace(/[^\w-]+/g, '-') + '.js';
const camelize = (s) => s
  .split(/[^A-Za-z0-9]+/)
  .filter(Boolean)
  .map((x) => x[0].toUpperCase() + x.slice(1))
  .join('');

const appTextOrig = fs.readFileSync(APP, 'utf8');
let ast, appFn;
try {
  ast = babelParser.parse(appTextOrig, { sourceType: 'script', plugins: ['jsx'], errorRecovery: false });
} catch (e) {
  console.error('PARSE FAILED:', e.message);
  process.exit(1);
}

// locate App function declaration
traverse(ast, {
  FunctionDeclaration(p) {
    if (p.node.id && p.node.id.name === 'App') { appFn = p; p.stop(); }
  },
});
if (!appFn) { console.error('App not found'); process.exit(1); }

const appScope = appFn.scope;

// find the screen block: an IfStatement whose test references `screen` equality with screenKey
let target = null;
appFn.get('body.body').forEach((stmtPath) => {
  if (target || !stmtPath.isIfStatement()) return;
  const test = stmtPath.node.test;
  const matches = (n) => {
    if (!n) return false;
    if (n.type === 'BinaryExpression' && n.operator === '===') return matches(n.left) || matches(n.right);
    if (n.type === 'StringLiteral') return matchesKey(n.value);
    if (n.type === 'MemberExpression') {
      // screen === 'x' — the member side must be the `screen` binding in App scope
      if (n.property && n.property.name === screenKey) {
        const b = stmtPath.scope.getBinding(n.object.name || '');
        return !!b && b.scope === appScope;
      }
      return false;
    }
    if (n.type === 'LogicalExpression') return matches(n.left) || matches(n.right);
    return false;
  };
  const matchesKey = (v) => v === screenKey;
  if (matches(test)) target = stmtPath;
});

if (!target) { console.error('screen block not found for: ' + screenKey); process.exit(1); }

const ifNode = target.node;
const cons = target.get('consequent');
if (!cons.isBlockStatement()) { console.error('consequent not a block'); process.exit(1); }

// ---- ctx names: identifiers inside the consequent resolved to App scope ----
const ctxSet = new Set();
const ctxOrder = [];
let hookAtBlockTop = null;
const blockScope = cons.get('scope');
cons.traverse({
  Identifier(p) {
    if (p.isReferenced()) {
      const b = p.scope.getBinding(p.node.name);
      if (b && b.scope === appScope) {
        if (!ctxSet.has(p.node.name)) { ctxSet.add(p.node.name); ctxOrder.push(p.node.name); }
      }
    }
  },
  CallExpression(p) {
    const callee = p.node.callee;
    if (callee.type === 'Identifier' && HOOK_NAMES.has(callee.name)) {
      // is this hook call inside a nested function (own hook scope) or at the block's own level?
      let inNested = false;
      let cur = p.parentPath;
      while (cur) {
        if (cur === cons) break;
        if (cur.isFunction()) { inNested = true; break; }
        cur = cur.parentPath;
      }
      if (!inNested) hookAtBlockTop = callee.name;
    }
  },
});

if (hookAtBlockTop) {
  console.error('BLOCK HAS TOP-LEVEL HOOK (' + hookAtBlockTop + ') — would change hook order; aborting. Move it into App first.');
  process.exit(2);
}

const condSrc = appTextOrig.slice(ifNode.test.start, ifNode.test.end);
console.log('screen', screenKey, '→ condition: if (' + condSrc + ')');
console.log('ctx names (' + ctxOrder.length + '):', ctxOrder.join(', '));

if (DRY) {
  // print block size
  const src = appTextOrig.slice(ifNode.start, ifNode.end);
  console.log('block lines:', src.split('\n').length);
  process.exit(0);
}

// component name — must not collide with any existing global in other files
const moduleGlobalsNow = (function () {
  const g = new Set();
  for (const f of fs.readdirSync(SRC).sort()) {
    if (f === sCandidateFileGuard) continue;
    if (!f.endsWith('.js')) continue;
    const text = fs.readFileSync(path.join(SRC, f), 'utf8');
    for (const mm of text.matchAll(/\b(?:function|class)\s+([A-Za-z_$][\w$]*)/g)) g.add(mm[1]);
    for (const mm of text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g)) g.add(mm[1]);
  }
  return g;
})();
let screenName = camelize(screenKey) + 'Screen';
while (moduleGlobalsNow.has(screenName)) { screenName = camelize(screenKey) + 'AppScreen'; console.log('  name collision — using ' + screenName); }

// body source: keep inner statements verbatim
const consStart = cons.node.body[0] ? cons.node.body[0].start : ifNode.end;
const consEnd = cons.node.body.length ? cons.node.body[cons.node.body.length - 1].end : consStart;
const bodySrc = appTextOrig.slice(consStart, consEnd);
if (bodySrc.length < 60 || /return <\w+ ctx=\{\{/i.test(bodySrc.split('\n')[0])) {
  console.error('block is already an extraction stub — nothing to do (skipping)'); process.exit(3);
}

// indent: body statements were written at 4 spaces inside App — same inside the component
const fileSrc = [
  '// Extracted from App — renders the ' + screenKey + ' screen.',
  '// App still owns every piece of state; values arrive through the ctx prop.',
  'function ' + screenName + '({ ctx }) {',
  '  const { ' + ctxOrder.join(', ') + ' } = ctx;',
  bodySrc,
  '}',
  '',
].join('\n');
const sFile = '19s-' + screenKey.replace(/[^\w-]+/g, '-') + '.js';
fs.writeFileSync(path.join(SRC, sFile), fileSrc);

// replace the whole if-statement in 19-app.js
// determine indent of the if line
const lineStart = appTextOrig.lastIndexOf('\n', ifNode.start) + 1;
const indent = appTextOrig.slice(lineStart, Math.min(ifNode.start, lineStart + 8)).match(/^\s*/)[0];
const replacement = indent + 'if (' + condSrc + ') {\n'
  + indent + '  return <' + screenName + ' ctx={{ ' + ctxOrder.join(', ') + ' }} />;\n'
  + indent + '}';
const newApp = appTextOrig.slice(0, ifNode.start) + replacement + appTextOrig.slice(ifNode.end);
fs.writeFileSync(APP, newApp);

// register in build.js after '19-app.js'
let buildText = fs.readFileSync(BUILD, 'utf8');
if (!buildText.includes(sFile)) {
  buildText = buildText.replace("  '19-app.js',", "  '19-app.js',\n  '" + sFile + "',");
  fs.writeFileSync(BUILD, buildText);
}
console.log('wrote ' + sFile + ' (' + (bodySrc.split('\n').length) + ' body lines, ' + ctxOrder.length + ' ctx names)');
