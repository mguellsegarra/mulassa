// Bundle budget: the main JS chunk (three.js and the game) stays near its current gzip size. Builds into a temp dir
// (a few seconds); raise MAIN_GZIP_MAX only for a deliberate addition and record it in docs/agents/graphics.md.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'vite';

const MAIN_GZIP_MAX = 533_000; // Bou activated: measured 517,141 bytes (gzip -9) plus ~3%
const out = mkdtempSync(join(tmpdir(), 'mulassa-bundle-'));
try {
  await build({ root: fileURLToPath(new URL('../..', import.meta.url)), logLevel: 'silent', build: { outDir: out, emptyOutDir: true } });
  const icon = readFileSync(new URL('../../packages/plassa/src/music-icon.html', import.meta.url), 'utf8').trim();
  assert.match(icon, /^<svg\b/);
  for (const page of ['pop/index.html', 'memory/index.html', 'lane/index.html']) {
    const html = readFileSync(join(out, page), 'utf8');
    assert(!html.includes('<!-- music-icon -->'), `${page}: unresolved music icon`);
    const buttons = [...html.matchAll(/<button\b[^>]*\bdata-t-aria="music"[^>]*>([\s\S]*?)<\/button>/g)];
    assert(buttons.length, `${page}: missing music button`);
    for (const [, body] of buttons) assert.equal(body.trim(), icon, `${page}: missing shared music SVG`);
  }
  assert(!readFileSync(join(out, 'alchemy/index.html'), 'utf8').includes('<!-- mulassa-sheets'), 'alchemy: mulassa.cat\'s sheets put in');
  const tapHtml = readFileSync(join(out, 'tap/index.html'), 'utf8');
  const tapFontFaces = [...tapHtml.matchAll(/@font-face\s*\{[^}]*url\(['"]?(\/fonts\/[^'")]+)['"]?\)/g)].map(m => m[1]);
  assert(tapFontFaces.length > 0, 'tap/index.html: expected inline @font-face font URLs');
  for (const url of tapFontFaces) {
    assert.match(url, /^\/fonts\/[A-Za-z0-9._/-]+\.woff2\?v=[0-9a-f]{8}$/, `tap/index.html: unversioned @font-face URL ${url}`);
  }
  const unversionedFontRe = /\/fonts\/[A-Za-z0-9._/-]+\.woff2(?!\?v=[0-9a-f]{8}\b)/;
  for (const page of ['index.html', 'tap/index.html', 'pop/index.html', 'lane/index.html', 'memory/index.html', 'alchemy/index.html']) {
    const html = readFileSync(join(out, page), 'utf8');
    assert(!unversionedFontRe.test(html), `${page}: unversioned /fonts/ URL`);
  }
  const assets = join(out, 'assets');
  for (const file of readdirSync(assets).filter(f => f.endsWith('.css'))) {
    const css = readFileSync(join(assets, file), 'utf8');
    assert(!unversionedFontRe.test(css), `assets/${file}: unversioned /fonts/ URL`);
  }
  const sizes = readdirSync(assets).filter(f => f.endsWith('.js')).map(f => [f, gzipSync(readFileSync(join(assets, f)), { level: 9 }).length]).sort((a, b) => b[1] - a[1]);
  const [name, size] = sizes[0];
  console.log(`bundle: main chunk ${name} ${size} bytes gzip (budget ${MAIN_GZIP_MAX})`);
  assert(size <= MAIN_GZIP_MAX, `main chunk ${size} bytes gzip exceeds ${MAIN_GZIP_MAX}`);
} finally { rmSync(out, { recursive: true, force: true }); }
