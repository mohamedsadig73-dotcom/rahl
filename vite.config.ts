import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

/** Output folder as resolved by Vite (respects --outDir). */
let outDir = 'dist';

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
  configResolved(c) { outDir = c.build.outDir; },
  closeBundle() {
    const dist = outDir;
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
    const files = walk(dist).map((p) => relative(dist, p).split('\\').join('/'));
    const core = ['./', ...files.filter((f) => !f.startsWith('t/') && f !== 'sw.js' && f !== '.nojekyll' && !/\.map$/.test(f))].sort();
    const hash = createHash('sha256');
    for (const f of core.slice(1)) hash.update(f).update(readFileSync(join(dist, f)));
    const version = `${process.env.npm_package_version ?? '0'}-${hash.digest('hex').slice(0, 10)}`;
    const tpl = readFileSync('public/sw.js', 'utf8');
    if (!tpl.includes('__VERSION__') || !tpl.includes('__CORE__')) throw new Error('public/sw.js template markers missing');
    writeFileSync(join(dist, 'sw.js'), tpl.replace("'__VERSION__'", JSON.stringify(version)).replace("['__CORE__']", JSON.stringify(core)));
    console.log(`service worker ${version}: ${core.length} precached files`);
  },
});

export default defineConfig({
  base: './',
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0, sourcemap: false, target: 'es2020' },
  plugins: [quranIntegrity(), serviceWorker()],
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
