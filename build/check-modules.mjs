// Checks the source modules (node build/check-modules.mjs). Run it before every commit, with the rules check.
//  1. Every file in cards/, engine/, narrate/, ai/, web/ and editor/ is in build/order.json (the playtest) or
//     build/order-editor.json (the Card Editor), and parses as an ES module.
//  2. A file imports every name it uses from another file, and each name it imports is exported there.
//     No file assigns to a name it imports (a module can't; the joined page could, so it is caught here).
//  3. Imports point down: web and editor → ai, narrate → engine → cards. Outside cards/, card names come through cards/index.js,
//     which loads the card sets in their fixed order.
//  4. In cards/ and engine/ there are no import loops, and order.json lists each file after the files it imports,
//     so the joined page runs them in the same order as the modules would. (ai/ and web/ files may import each
//     other both ways: they only call each other once everything has loaded.)
//  5. The engine side (cards/, engine/, narrate/, ai/) touches no page, timer or storage, and cards/ and engine/ never call
//     Math.random: the game is deterministic from its seed.
//  6. No two files joined into the same page declare the same top-level name (the joined page shares one scope).
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from './vendor/acorn.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = { 'build/order.json': null, 'build/order-editor.json': null };
for (const p in PAGES) PAGES[p] = JSON.parse(readFileSync(join(root, p), 'utf8'));
const files = [...new Set(Object.values(PAGES).flat())];
const problems = [];
const bad = (f, msg) => problems.push(`${f}: ${msg}`);

const LAYER = { cards: 0, engine: 1, narrate: 2, ai: 2, web: 3, editor: 3 };
const layer = f => LAYER[f.split('/')[0]];
const JS_GLOBALS = new Set(['Array', 'Boolean', 'Date', 'Error', 'Infinity', 'JSON', 'Map', 'Math', 'NaN', 'Number', 'Object', 'Promise',
  'RegExp', 'Set', 'String', 'Symbol', 'WeakMap', 'WeakSet', 'console', 'isFinite', 'isNaN', 'parseFloat', 'parseInt', 'undefined', 'globalThis', 'encodeURIComponent', 'decodeURIComponent']);
const PAGE_GLOBALS = new Set(['window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'location', 'setTimeout', 'clearTimeout',
  'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'matchMedia', 'performance',
  'HTMLDetailsElement', 'HTMLElement', 'NodeFilter', 'MouseEvent', 'KeyboardEvent', 'Event', 'CustomEvent', 'fetch', 'Image', 'Audio',
  'speechSynthesis', 'SpeechSynthesisUtterance', 'AbortController', 'URL', 'Blob', 'FileReader', 'alert', 'confirm', 'prompt']);

// 1. the files
const onDisk = [];
for (const d of Object.keys(LAYER)) for (const n of readdirSync(join(root, d))) if (n.endsWith('.js')) onDisk.push(`${d}/${n}`);
for (const f of onDisk) if (!files.includes(f)) bad(f, 'not in build/order.json or build/order-editor.json');
const mods = {};
for (const f of files) {
  try { mods[f] = { ast: parse(readFileSync(join(root, f), 'utf8'), { ecmaVersion: 'latest', sourceType: 'module' }) }; }
  catch (e) { bad(f, 'does not parse as a module: ' + e.message); }
}
const resolve = (from, spec) => normalize(join(dirname(from), spec)).replace(/\\/g, '/');

// what each file exports and imports
for (const [f, m] of Object.entries(mods)) {
  m.exports = new Set(); m.starFrom = []; m.imports = new Map(); m.deps = [];
  for (const n of m.ast.body) {
    if (n.type === 'ImportDeclaration') {
      const g = resolve(f, n.source.value); m.deps.push(g);
      for (const s of n.specifiers) m.imports.set(s.local.name, { from: g, name: s.imported ? s.imported.name : 'default' });
    } else if (n.type === 'ExportNamedDeclaration') {
      if (n.source) { m.deps.push(resolve(f, n.source.value)); for (const s of n.specifiers) m.exports.add(s.exported.name); }
      else if (n.declaration) { const d = n.declaration; if (d.type === 'VariableDeclaration') d.declarations.forEach(x => names(x.id).forEach(k => m.exports.add(k))); else m.exports.add(d.id.name); }
      else for (const s of n.specifiers) m.exports.add(s.exported.name);
    } else if (n.type === 'ExportAllDeclaration') { const g = resolve(f, n.source.value); m.deps.push(g); m.starFrom.push(g); }
  }
}
function names(p, out = []) {
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => names(q.type === 'RestElement' ? q.argument : q.value, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach(e => names(e, out));
  else if (p.type === 'RestElement') names(p.argument, out);
  else if (p.type === 'AssignmentPattern') names(p.left, out);
  return out;
}
const exportsOf = (f, seen = new Set()) => {
  const m = mods[f]; if (!m || seen.has(f)) return new Set(); seen.add(f);
  const all = new Set(m.exports); for (const g of m.starFrom) for (const k of exportsOf(g, seen)) all.add(k); return all;
};

// 2. names used and not imported; imports that don't exist; assignments to imports
function freeNames(ast) {
  const used = new Map(), assigned = new Set();
  const declare = (stmts, set) => {
    for (const s of stmts) {
      const d = s.type === 'ExportNamedDeclaration' && s.declaration ? s.declaration : s;
      if (d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') set.add(d.id.name);
      else if (d.type === 'VariableDeclaration') d.declarations.forEach(x => names(x.id, []).forEach(k => set.add(k)));
      else if (d.type === 'ImportDeclaration') d.specifiers.forEach(sp => set.add(sp.local.name));
    }
  };
  const isRef = (node, parent) => {
    if (!parent) return true;
    if (parent.type === 'MemberExpression' && parent.property === node && !parent.computed) return false;
    if ((parent.type === 'Property' || parent.type === 'MethodDefinition' || parent.type === 'PropertyDefinition') && parent.key === node && !parent.computed) return parent.type === 'Property' && parent.shorthand;
    if (['LabeledStatement', 'BreakStatement', 'ContinueStatement', 'ImportSpecifier', 'ImportDefaultSpecifier', 'ImportNamespaceSpecifier', 'ExportSpecifier'].includes(parent.type)) return false;
    return true;
  };
  const varsIn = (node, set) => {   // `var` anywhere in a function body belongs to the function
    const walk = n => { if (!n || typeof n.type !== 'string') return; if (n !== node && /Function/.test(n.type)) return;
      if (n.type === 'VariableDeclaration' && n.kind === 'var') n.declarations.forEach(x => names(x.id, []).forEach(k => set.add(k)));
      for (const k in n) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v); } };
    walk(node);
  };
  function visit(node, parent, env) {
    if (!node || typeof node.type !== 'string') return;
    let e = env;
    const open = () => { e = { vars: new Set(), up: e }; };
    if (node.type === 'Program' || node.type === 'BlockStatement' || node.type === 'StaticBlock') { open(); declare(node.body, e.vars); }
    if (node.type === 'SwitchStatement') { open(); declare(node.cases.flatMap(c => c.consequent), e.vars); }
    if (/Function/.test(node.type)) { open(); node.params.forEach(p => names(p, []).forEach(k => e.vars.add(k))); if (node.id && node.type !== 'FunctionDeclaration') e.vars.add(node.id.name); if (node.body.type === 'BlockStatement') varsIn(node.body, e.vars); }
    if (/^For/.test(node.type)) { open(); const init = node.init || node.left; if (init && init.type === 'VariableDeclaration') init.declarations.forEach(x => names(x.id, []).forEach(k => e.vars.add(k))); }
    if (node.type === 'CatchClause') { open(); names(node.param, []).forEach(k => e.vars.add(k)); }
    if (node.type === 'ClassExpression' && node.id) { open(); e.vars.add(node.id.name); }
    if (node.type === 'Identifier') {
      if (!isRef(node, parent)) return;
      let s = e; while (s && !s.vars.has(node.name)) s = s.up;
      if (s && s.up) return;   // bound inside the file, below the top level
      if (s && !s.up) { if ((parent.type === 'AssignmentExpression' && parent.left === node) || parent.type === 'UpdateExpression') assigned.add(node.name); return; }
      used.set(node.name, node.start); return;
    }
    for (const k of Object.keys(node)) {
      if (k === 'type' || k === 'start' || k === 'end') continue;
      if ((node.type === 'FunctionDeclaration' || node.type === 'ClassDeclaration') && k === 'id') continue;
      const v = node[k];
      if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && visit(c, node, e));
      else if (v && typeof v.type === 'string') visit(v, node, e);
    }
  }
  visit(ast, null, null);
  return { used, assigned };
}
for (const [f, m] of Object.entries(mods)) {
  const { used, assigned } = freeNames(m.ast);
  const engineSide = layer(f) < LAYER.web;
  for (const [n] of used) {
    if (JS_GLOBALS.has(n)) continue;
    if (PAGE_GLOBALS.has(n)) { if (engineSide) bad(f, `uses ${n}: the engine side touches no page, timer or storage`); continue; }
    bad(f, `uses ${n} but doesn't import it`);
  }
  for (const n of assigned) if (m.imports.has(n)) bad(f, `assigns to ${n}, which it imports from ${m.imports.get(n).from}`);
  for (const [local, { from, name }] of m.imports) {
    if (!mods[from]) { bad(f, `imports ${local} from ${from}, which isn't a listed source file`); continue; }
    if (!exportsOf(from).has(name)) bad(f, `imports ${name} from ${from}, which doesn't export it`);
  }
  if (/\bMath\.random\b/.test(readFileSync(join(root, f), 'utf8')) && layer(f) <= LAYER.engine) bad(f, 'calls Math.random: use the game\'s seeded rng');
}

// 3. direction
for (const [f, m] of Object.entries(mods)) for (const g of m.deps) {
  if (layer(g) > layer(f)) bad(f, `imports from ${g}: imports point down (web → ai, narrate → engine → cards)`);
  if (layer(f) > LAYER.cards && layer(g) === LAYER.cards && g !== 'cards/index.js') bad(f, `imports from ${g}: outside cards/, import card names from cards/index.js`);
}

// 4. no loops in cards/ and engine/, and each page's order list follows the imports there and holds every file imported
for (const [p, list] of Object.entries(PAGES)) for (const f of list) for (const g of (mods[f] || { deps: [] }).deps) {
  if (!list.includes(g)) { bad(f, `imports ${g}, which ${p} leaves out`); continue; }
  if (layer(f) <= LAYER.engine || layer(g) < layer(f)) if (list.indexOf(g) > list.indexOf(f)) bad(f, `imports ${g}, which ${p} lists after it`);
}

// 6. a joined page puts every file's top-level names in one scope: no two files of one page may declare the same name
for (const [p, list] of Object.entries(PAGES)) {
  const declaredBy = {};
  for (const f of list) for (let n of (mods[f] ? mods[f].ast.body : [])) {
    if (n.type === 'ExportNamedDeclaration' || n.type === 'ExportDefaultDeclaration') n = n.declaration; if (!n) continue;
    const ns = n.type === 'VariableDeclaration' ? n.declarations.flatMap(d => names(d.id)) : (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') && n.id ? [n.id.name] : [];
    for (const k of ns) { if (declaredBy[k] && declaredBy[k] !== f) bad(f, `declares ${k}, which ${declaredBy[k]} declares too: the page joined from ${p} would refuse to load`); else declaredBy[k] = f; }
  }
}

if (problems.length) { console.error(problems.join('\n')); console.error(`\n${problems.length} problem(s) in the source modules`); process.exit(1); }
console.log(`Modules check passed: ${files.length} files (${Object.keys(PAGES).length} pages); imports complete and pointing down; the engine side touches no page`);
