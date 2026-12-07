// node tools/bake.mjs <devServerUrl> <playwrightModuleDir> [a]   (a: «A Cap gros», baked into ../sprites-a)
// Bakes the atlases headless and writes ../sprites/diable_<view>.webp (lossless PNG from the page, cwebp q 90) and
// ../sprites/diable.json, for the viewer. «A Cap gros» is the game's diable, which animates the rig live: its run also
// packs the rig's parts into public/jocs/pixel-fire/sprites/ (parts.webp, parts_m.webp, parts.json; src/pack.js).
import { writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
const [url, pw, pj = ''] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(join(pw, 'index.mjs')).href);
const out = join(dirname(fileURLToPath(import.meta.url)), '..', pj ? `sprites-${pj}` : 'sprites'); mkdirSync(out, { recursive: true });
const game = pj === 'a' && join(out, '../../../../public/jocs/pixel-fire/sprites');
const webp = (...args) => execFileSync(process.env.CWEBP || 'cwebp', ['-quiet', ...args]);
const b = await chromium.launch({ headless: true, chromiumSandbox: true, executablePath: process.env.CHROME, channel: process.env.CHROME ? undefined : 'chrome' });
const page = await b.newPage();
page.on('pageerror', e => console.log('pageerror', e.message)); page.on('console', m => m.type() === 'error' && console.log(m.text()));
await page.goto(url + '/tools/dev/diable-sprites/bake.html' + (pj ? '?pj=' + pj : ''));
await page.waitForFunction(() => document.title === 'baked', null, { timeout: 240000 });
const r = await page.evaluate(() => window.BAKED);
for (const [v, d] of Object.entries(r.atlases)) {
  const png = join(out, `diable_${v}.png`);
  writeFileSync(png, Buffer.from(d.split(',')[1], 'base64'));
  const q = ['-q', '90', '-alpha_q', '100', '-m', '6'];
  webp(...q, png, '-o', join(out, `diable_${v}.webp`));
  rmSync(png);
}
for (const [v, d] of Object.entries(r.masks)) {
  const png = join(out, `diable_${v}_m.png`);
  writeFileSync(png, Buffer.from(d.split(',')[1], 'base64'));
  webp('-lossless', '-z', '9', png, '-o', join(out, `diable_${v}_m.webp`));
  rmSync(png);
}
for (const f of ['diable.png', 'diable_mask.png']) if (existsSync(join(out, f))) rmSync(join(out, f));   // the old single-atlas format
writeFileSync(join(out, 'diable.json'), JSON.stringify(r.json));
if (game) {
  mkdirSync(game, { recursive: true });
  for (const [name, d] of [['parts', r.parts.colour], ['parts_m', r.parts.mask]]) {
    const png = join(out, `${name}.png`);
    writeFileSync(png, Buffer.from(d.split(',')[1], 'base64'));
    webp('-lossless', '-z', '9', png, '-o', join(game, `${name}.webp`));
    rmSync(png);
  }
  writeFileSync(join(game, 'parts.json'), JSON.stringify(r.parts.json));
}
console.log('baked', r.json.frames, 'frames per view, cell', JSON.stringify(r.json.atlas));
await b.close();
