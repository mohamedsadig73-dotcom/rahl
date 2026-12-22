// Fails a STAGING build that carries any trace of production: the production Supabase project, the production
// storage key or caches, or the production address. Run after `vite build --mode staging`.
// Usage: node tools/check-isolation.mjs [dist-staging]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const dir = process.argv[2] ?? 'dist-staging';
const FORBIDDEN = [
  ['production Supabase project', /frwkdyqjkjorvytszmjf/],
  ['production storage key', /["'`]rahl\.v1["'`.]/],
  ['production caches', /["'`]rahl-(data-v1|audio-v1)|NAMES=\[[^\]]*rahl-shell-/],
  ['production address', /mohamedsadig73-dotcom\.github\.io\/rahl\//],
];
const TEXT = /\.(js|mjs|css|html|json|webmanifest|txt)$/;
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const skip = (rel) => rel.startsWith('t/') || rel === 'quran.json' || rel === 'imla.json'; // Quran and tafsir data: verified by fingerprint, no config
const hits = [];
for (const p of walk(dir)) {
  const rel = relative(dir, p).split('\\').join('/');
  if (!TEXT.test(rel) || skip(rel)) continue;
  const txt = readFileSync(p, 'utf8');
  for (const [what, re] of FORBIDDEN) if (re.test(txt)) hits.push(`${rel}: ${what} (${txt.match(re)[0]})`);
}
const env = readFileSync('.env.staging', 'utf8');
if (/frwkdyqjkjorvytszmjf/.test(env)) hits.push('.env.staging: production Supabase project');
if (!/^VITE_STAGE=staging$/m.test(env)) hits.push('.env.staging: VITE_STAGE=staging missing');
if (hits.length) { console.error('STAGING ISOLATION FAILED — production traces in the staging build:\n  ' + hits.join('\n  ')); process.exit(1); }
console.log(`staging isolation verified in ${dir}: no production project, key, caches or address`);
