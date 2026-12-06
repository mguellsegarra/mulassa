// node tools/bake.mjs <devServerUrl> <playwrightModuleDir>
// Bakes the atlases headless and writes ../sprites/diable_<view>.png and ../sprites/diable.json.
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
const [url, pw] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(join(pw, 'index.mjs')).href);
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'sprites'); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ headless: true, chromiumSandbox: true });
const page = await b.newPage();
page.on('pageerror', e => console.log('pageerror', e.message)); page.on('console', m => m.type() === 'error' && console.log(m.text()));
await page.goto(url + '/tools/dev/diable-sprites/bake.html');
await page.waitForFunction(() => document.title === 'baked', null, { timeout: 60000 });
const r = await page.evaluate(() => window.BAKED);
for (const [v, d] of Object.entries(r.atlases)) writeFileSync(join(out, `diable_${v}.png`), Buffer.from(d.split(',')[1], 'base64'));
writeFileSync(join(out, 'diable.json'), JSON.stringify(r.json));
console.log('baked', r.json.frames, 'frames per view, cell', r.json.cell, 'cols', r.json.cols, 'rows', r.json.rows);
await b.close();
