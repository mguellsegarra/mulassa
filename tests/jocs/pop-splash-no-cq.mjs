// Pop's splash on a browser without container query units (iOS 15, iPhone 7): the hero canvas's cq sizes were dropped,
// it took its drawing buffer as its size (~1012 px on a 375 px screen) and pushed «Toca per jugar» out of view. Its
// decorative layers must not take the button's tap either (iPhone 8). Chromium has cq units, so the iOS 15 pass rewrites
// every stylesheet the way that Safari parses it: a cq length is an unknown unit (the declaration is dropped, and
// `@supports not (width: 1cqw)` matches), `container-type` an unknown property and `@container` an unknown at-rule.
// The plain pass keeps the cq layout, so the fallback must not touch modern browsers. Needs Playwright (PLAYWRIGHT_DIR,
// default in tools/qa/capture-lib.mjs) and Chrome: skipped otherwise. SwiftShader, no GPU lock: it measures layout, not frames.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createServer } from 'vite';
import { PW_DIR } from '../../tools/qa/capture-lib.mjs';

const entry = join(PW_DIR, 'node_modules/playwright/index.mjs');
if (!existsSync(entry)) { console.log(`pop splash no-cq: skipped (no Playwright at ${PW_DIR})`); process.exit(0); }
const { chromium } = await import(pathToFileURL(entry).href);

const withoutCq = css => css
  .replace(/(\d)(?:cqw|cqh|cqi|cqb|cqmin|cqmax)\b/g, '$1no-cq')
  .replace(/\bcontainer-type\s*:/g, 'x-container-type:')
  .replace(/@container\b/g, '@x-container');

const server = await createServer({ root: fileURLToPath(new URL('../..', import.meta.url)), logLevel: 'silent', server: { port: 0, strictPort: false, hmr: false } });
await server.listen();
const base = `http://localhost:${server.config.server.port}/`;
let browser;
try { browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); }
catch (err) { await server.close(); console.log(`pop splash no-cq: skipped (no Chrome: ${String(err.message).split('\n')[0]})`); process.exit(0); }
try {
  const cases = [[375, 667], [320, 568]].flatMap(([width, height]) => [false, true].map(ios15 => [width, height, ios15]));
  const settleFrames = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  const lines = await Promise.all(cases.map(async ([width, height, ios15]) => {
    const label = `${width}×${height} ${ios15 ? 'without' : 'with'} cq units`;
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    try {
      // SwiftShader reads as a software GPU, which draws at 1x and hides the growth: report the iPhone's GPU name instead
      // (render-quality.js then picks the phone's 1.5x, and the buffer outgrows its box on every fit)
      await page.addInitScript(() => {
        const get = WebGL2RenderingContext.prototype.getParameter;
        WebGL2RenderingContext.prototype.getParameter = function (p) { return p === this.RENDERER || p === 0x9246 ? 'Apple GPU' : get.call(this, p); };
      });
      if (ios15) await page.route(/\.css(\?.*)?$/, async route => {
        const res = await route.fetch();
        route.fulfill({ response: res, body: withoutCq(await res.text()) });
      });
      await page.goto(`${base}pop/?mute&mock&lang=ca`);
      await page.locator('#boot').waitFor({ state: 'hidden', timeout: 60000 });
      assert.equal(await page.evaluate(() => CSS.supports('width', '1cqw') && !!getComputedStyle(document.querySelector('.c-art')).containerType.match(/size/)), !ios15, `${label}: the page sees the units it should`);
      // the growth showed on the next resize: hero.js reads the canvas's box each frame and sizes its buffer to it
      await page.setViewportSize({ width, height: height - 7 });
      await settleFrames(page);
      await page.setViewportSize({ width, height });
      await settleFrames(page);
      const m = await page.evaluate(() => {
        const box = el => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: r.width, h: r.height }; };
        const canvas = document.getElementById('menu-hero'), btn = document.getElementById('tap-start'), b = box(btn);
        const hit = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
        return { canvas: box(canvas), btn: b, hit: hit && (btn.contains(hit) ? 'tap-start' : hit.id || hit.className || hit.tagName), position: getComputedStyle(canvas).position, vw: innerWidth, vh: innerHeight };
      });
      const { canvas, btn } = m, inView = r => r.left >= 0 && r.top >= 0 && r.right <= m.vw + .5 && r.bottom <= m.vh + .5;
      // the home grows it by --k (1.35, transparent edges), centred: up to that, never the buffer's width
      assert.ok(canvas.w > 50 && canvas.w <= m.vw * 1.35 + 1 && Math.abs((canvas.left + canvas.right) / 2 - m.vw / 2) < 2, `${label}: the hero canvas fits the screen (${JSON.stringify(canvas)})`);
      assert.ok(btn.w > 0 && inView(btn), `${label}: «Toca per jugar» is fully visible (${JSON.stringify(btn)})`);
      assert.equal(m.hit, 'tap-start', `${label}: the button takes the tap at its centre`);
      // the fallback is only for browsers without cq: modern ones keep the cq-sized canvas in the flow
      assert.equal(m.position, ios15 ? 'absolute' : 'relative', `${label}: canvas position`);
      return `ok ${label}: canvas ${Math.round(canvas.w)}×${Math.round(canvas.h)}, button ${Math.round(btn.top)}-${Math.round(btn.bottom)} of ${m.vh}`;
    } finally {
      await page.close();
    }
  }));
  for (const line of lines) console.log(line);
} finally {
  await browser.close();
  await server.close();
}
