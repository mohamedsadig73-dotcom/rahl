import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

/** Output folder as resolved by Vite (respects --outDir). */
let outDir = 'dist';
let stage = 'production';

/** Fails the build if the Quran text, font or search index differ from tools/fingerprints.json. */
const quranIntegrity = (): Plugin => ({
  name: 'rahl-quran-integrity',
  apply: 'build',
  configResolved(c) { outDir = c.build.outDir; },
  buildStart() { execFileSync('node', ['tools/verify-quran.mjs', 'public'], { stdio: 'inherit' }); },
  closeBundle() { execFileSync('node', ['tools/verify-quran.mjs', outDir], { stdio: 'inherit' }); },
});

/** Writes dist/sw.js from public/sw.js: a content-derived VERSION and the exact precache list of the build. */
const serviceWorker = (): Plugin => ({
  name: 'rahl-service-worker',
  apply: 'build',
  configResolved(c) { outDir = c.build.outDir; stage = c.env.VITE_STAGE === 'staging' ? 'staging' : 'production'; },
  closeBundle() {
    const dist = outDir;
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
    const files = walk(dist).map((p) => relative(dist, p).split('\\').join('/'));
    const core = ['./', ...files.filter((f) => !f.startsWith('t/') && f !== 'sw.js' && f !== '.nojekyll' && !/\.map$/.test(f))].sort();
    const hash = createHash('sha256');
    for (const f of core.slice(1)) hash.update(f).update(readFileSync(join(dist, f)));
    const version = `${process.env.npm_package_version ?? '0'}-${hash.digest('hex').slice(0, 10)}`;
    const tpl = readFileSync('public/sw.js', 'utf8');
    if (!tpl.includes('__VERSION__') || !tpl.includes('__CORE__') || !tpl.includes('__NAMES__')) throw new Error('public/sw.js template markers missing');
    const names = stage === 'staging' ? ['rahlstg-shell-', 'rahlstg-data-v1', 'rahlstg-audio-v1'] : ['rahl-shell-', 'rahl-data-v1', 'rahl-audio-v1'];
    const out = tpl.replace("'__VERSION__'", JSON.stringify(version)).replace("['__CORE__']", JSON.stringify(core)).replace("['__NAMES__']", JSON.stringify(names));
    if (/__(VERSION|CORE|NAMES)__/.test(out)) throw new Error('sw.js: unfilled template marker');
    writeFileSync(join(dist, 'sw.js'), out);
    if (stage === 'staging') { // distinct installed app on the home screen
      const m = JSON.parse(readFileSync(join(dist, 'manifest.json'), 'utf8'));
      Object.assign(m, { id: './?app=rahl-staging', name: 'رَحْل — نسخة تجريبية', short_name: 'رَحْل تجريبي', theme_color: '#7A4B00', background_color: '#7A4B00' });
      writeFileSync(join(dist, 'manifest.json'), JSON.stringify(m));
    }
    console.log(`service worker ${version} [${stage}]: ${core.length} precached files`);
  },
});

const commit = (() => { try { return execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim(); } catch { return 'unknown'; } })();

export default defineConfig({
  define: { __APP_BUILD__: JSON.stringify({ version: process.env.npm_package_version ?? '1.1.0', commit, time: new Date().toISOString() }) },
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0, sourcemap: false, target: 'es2020' },
  plugins: [quranIntegrity(), serviceWorker()],
  test: { include: ['src/**/*.test.ts', 'supabase/functions/**/*.test.ts'], environment: 'node' },
});
