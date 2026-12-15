// Verifies the shipped Quran data against the reference fingerprints. Exit code 1 on any difference.
// Usage: node tools/verify-quran.mjs [dir]   (default: public)
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'public';
const ref = JSON.parse(readFileSync(new URL('./fingerprints.json', import.meta.url), 'utf8'));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const errors = [];
const check = (name, got, want) => { if (got !== want) errors.push(`${name}: ${got} ≠ ${want}`); };

const raw = readFileSync(join(dir, 'quran.json'));
check('quran.json', sha(raw), ref['quran.json']);
check('hafs.ttf', sha(readFileSync(join(dir, 'hafs.ttf'))), ref['hafs.ttf']);
check('imla.json', sha(readFileSync(join(dir, 'imla.json'))), ref['imla.json']);
const q = JSON.parse(raw.toString('utf8'));
check('text', sha(q.w.join('\n')), ref.text);
check('embedded sha', q.sha, ref.text);
check('surahs', q.S.length, ref.counts.surahs);
check('ayahs', q.a.length, ref.counts.ayahs);
check('pages', q.p.length, ref.counts.pages);
check('words', q.w.length, ref.counts.words);

if (errors.length) { console.error('Quran data verification FAILED in ' + dir + ':\n  ' + errors.join('\n  ')); process.exit(1); }
console.log(`Quran data verified in ${dir}: text ${ref.text.slice(0, 16)}…, ${q.S.length} surahs, ${q.a.length} ayahs, ${q.p.length} pages`);
