// Built chunks and assets use opaque hash filenames so content blockers cannot match source module names
// (e.g. install-app-*.js, install-*.js, sentry-load-*.js). Entry points stay index-[hash].js for the boot watchdogs.
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import config from '../../vite.config.js';

const out = config.build?.rollupOptions?.output;
assert.ok(out && !Array.isArray(out), 'vite.config.js defines build.rollupOptions.output');
assert.equal(out.chunkFileNames, 'assets/c-[hash].js', 'chunks use opaque hash filenames');
assert.equal(out.assetFileNames, 'assets/a-[hash][extname]', 'assets use opaque hash filenames');
assert.equal(out.entryFileNames, undefined, 'entries keep index-[hash].js for the boot watchdogs');

const assetsDir = new URL('../../dist/assets/', import.meta.url);
if (existsSync(assetsDir)) {
  const allowed = /^(?:index|c|a|card-jpeg-worker)-[A-Za-z0-9_-]+\.[a-z0-9]+$/i;
  for (const name of readdirSync(assetsDir)) {
    assert.match(name, allowed, `built asset filename must stay opaque: ${name}`);
  }
}
console.log('chunk-names: opaque build output ok');
