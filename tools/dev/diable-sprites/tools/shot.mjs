// node tools/shot.mjs <pwModule> <url> <out.png> [w] [h]  headless screenshot of a rig page (waits for title "ready" if the page sets it)
import { pathToFileURL } from 'node:url'; import { join } from 'node:path';
const [pw, url, out, w = 1400, h = 900, wait = 600] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(join(pw, 'index.mjs')).href);
const b = await chromium.launch({ headless: true, chromiumSandbox: true }); const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('pageerror', e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text()));
await p.goto(url); await p.waitForTimeout(+wait);
await p.screenshot({ path: out, fullPage: true }); await b.close();
