// Splits src/app/legacy.js into modules by its section markers, computing imports/exports from scope analysis.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { createRequire } from 'node:module';
const req = createRequire(resolve('package.json'));
const espree = req('espree'), escope = req('eslint-scope');
const ROOT = resolve('.');
const src = readFileSync('src/app/legacy.js', 'utf8').split('\n');
const open = src.indexOf('{'), close = src.lastIndexOf('}');
const header = src.slice(0, open).filter((l) => l.startsWith('import '));
const body = src.slice(open + 1, close);
// header imports: local name -> {from (abs), name}
const ext = {};
for (const l of header) {
  const m = l.match(/^import \{(.*)\} from '(.*)';$/); const from = resolve('src/app', m[2]);
  for (const part of m[1].split(',').map((x) => x.trim()).filter(Boolean)) { const [imp, , loc] = part.split(/\s+/); ext[loc || imp] = { from, name: imp }; }
}
const MAP = [ // [marker substring, file]
  [null, 'src/app/context.js'], ['state (core/store', 'src/app/context.js'], ['data helpers', 'src/app/context.js'],
  ['routing', 'src/app/router.js'], ['sheet', 'src/ui/components/sheet.js'], ['HOME', 'src/features/home/ui.js'],
  ['MUSHAF', 'src/features/mushaf/ui.js'], ['TAFSIR', 'src/features/tafsir/ui.js'], ['AUDIO', 'src/features/audio/ui.js'],
  ['HIFZ ----', 'src/features/hifz/ui.js'], ['ACCOUNT', 'src/features/account/ui.js'], ['PRAYER', 'src/features/prayer/ui.js'],
  ['KHATMA', 'src/features/khatmah/ui.js'], ['HIFZ PLAN', 'src/features/hifz/plan-ui.js'], ['SYNC', 'src/features/account/sync-ui.js'], ['boot', 'src/app/boot.js']];
const files = new Map(); const order = [];
let cur = MAP[0][1];
for (const line of body) {
  if (line.startsWith('// ----------')) { const hit = MAP.find(([k]) => k && line.includes(k)); if (!hit) throw new Error('unmapped ' + line); cur = hit[1]; }
  if (!files.has(cur)) { files.set(cur, []); order.push(cur); }
  files.get(cur).push(line);
}
const parse = (code) => espree.parse(code, { ecmaVersion: 2022, sourceType: 'module', range: true });
const info = new Map(); const defs = {};
for (const [f, lines] of files) {
  const code = lines.join('\n'); const ast = parse(code);
  const sm = escope.analyze(ast, { ecmaVersion: 2022, sourceType: 'module' });
  const mod = sm.scopes.find((s) => s.type === 'module');
  const declared = mod.variables.map((v) => v.name);
  for (const n of declared) { if (defs[n] && defs[n] !== f) throw new Error(`${n} defined in ${defs[n]} and ${f}`); defs[n] = f; }
  const through = new Map();
  for (const r of mod.through) { const n = r.identifier.name; const e = through.get(n) || { read: false, write: false }; if (r.isWrite()) e.write = true; else e.read = true; through.set(n, e); }
  info.set(f, { code, declared, through });
}
const problems = [];
for (const [f, { code, declared, through }] of info) {
  const imports = new Map(); // from -> Set of specifiers
  const add = (from, spec) => { if (!imports.has(from)) imports.set(from, new Set()); imports.get(from).add(spec); };
  for (const [n, rw] of through) {
    if (defs[n]) { add(resolve(defs[n]), n); if (rw.write) problems.push(`${f}: assigns ${n} (defined in ${defs[n]})`); }
    else if (ext[n]) { add(ext[n].from, ext[n].name === n ? n : `${ext[n].name} as ${n}`); if (rw.write) problems.push(`${f}: assigns import ${n}`); }
  }
  const lines = ['// @ts-nocheck', `// Moved from src/app/legacy.js (stage S6). Imports and exports generated from scope analysis.`];
  for (const [from, specs] of imports) { let p = relative(dirname(resolve(f)), from).replace(/\.(ts|js)$/, ''); if (!p.startsWith('.')) p = './' + p; lines.push(`import { ${[...specs].sort().join(', ')} } from '${p}';`); }
  info.get(f).out = lines.join('\n') + '\n' + code.replace(/^\n+/, '') + '\n' + (declared.length ? `export { ${declared.join(', ')} };\n` : '');
}
console.log('modules:', order.length); console.log(problems.length ? 'CROSS-MODULE ASSIGNMENTS:\n  ' + problems.join('\n  ') : 'no cross-module assignments');
if (process.argv[2] === '--write') {
  for (const [f, i] of info) { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, i.out); }
  writeFileSync('src/app/index.js', '// App entry: modules evaluated in the original section order.\n' + order.map((f) => `import '${('./' + relative('src/app', f)).replace('./../', '../')}';`).join('\n') + '\n');
  console.log('written');
}
