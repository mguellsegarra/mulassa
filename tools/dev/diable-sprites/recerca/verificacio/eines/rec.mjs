// node rec.mjs <outdir> <anim> <size> <seconds> [playwright dir] [server]  deterministic 60 fps capture of the viewer:
// rAF and performance.now are driven by hand; one png per card (c0 front, c1 q34, c2 side, c3 back) per frame
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [out, anim, size, secs, pw, server = 'http://192.168.1.232:5233'] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const { chromium } = await import(pw ? pathToFileURL(join(pw, 'index.mjs')).href : 'playwright');
const b = await chromium.launch({ headless: true, chromiumSandbox: true });
const p = await b.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: size === '240' ? 1 : 2 });
p.on('pageerror', e => console.log('pageerror', e.message));
await p.addInitScript(() => {
  let now = 0, cbs = [];
  performance.now = () => now;
  window.requestAnimationFrame = (cb) => { cbs.push(cb); return cbs.length; };
  window.__step = (ms) => { now += ms; const c = cbs; cbs = []; for (const f of c) f(now); };
});
await p.goto(`${server}/tools/dev/diable-sprites/?anim=${anim}&size=${size}`);
await p.waitForFunction(() => window.viewer, null, { polling: 100 });
await p.addStyleTag({ content: '.sheet,.controls,header{display:none!important} main{max-width:none}' });
await p.evaluate(() => { window.__step(16); const v = window.viewer; v.pos = 0; v.acc = 0; });
const n = Math.round(+secs * 60), el = await p.$('#cards');
for (let i = 0; i < n; i++) {
  await p.evaluate((ms) => window.__step(ms), 1000 / 60);
  const urls = await p.evaluate(() => [...document.querySelectorAll("#cards canvas")].map(c => c.toDataURL()));
  urls.forEach((u, j) => writeFileSync(`${out}/c${j}_${String(i).padStart(4, "0")}.png`, Buffer.from(u.split(",")[1], "base64")));
}
await b.close();
