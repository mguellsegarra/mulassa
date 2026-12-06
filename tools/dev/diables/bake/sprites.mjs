// Runs the sprite bake (tools/dev/diables-sprites.html, served by the dev server) in a headless, sandboxed Chrome and
// writes diable.png, diable_mask.png and diable.json into <out dir>.
// Usage: node sprites.mjs <page url> <out dir> <playwright dir>
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { withSandboxedBrowser } from '/Users/marc/.agents/skills/chrome/scripts/sandboxed-browser.mjs';

const [url, out, pw] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
await withSandboxedBrowser({ playwrightFrom: pw, minimumChromeVersion: '158.0.8127.0' }, async browser => {
  const page = await (await browser.newContext({ viewport: { width: 800, height: 600 } })).newPage();
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.result, null, { timeout: 180000 });
  const r = await page.evaluate(() => window.result);
  const png = (d) => Buffer.from(d.split(',')[1], 'base64');
  writeFileSync(join(out, 'diable.png'), png(r.atlas));
  writeFileSync(join(out, 'diable_mask.png'), png(r.mask));
  writeFileSync(join(out, 'diable.json'), JSON.stringify(r.json, null, 1));
  console.log(r.json.frames, 'frames of', r.json.cell.join('x'), 'px,', Object.keys(r.json.anims).join(' '));
});
