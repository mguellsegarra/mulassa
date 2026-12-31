import { UNRELEASED_IDS } from '../../src/figures/index.js';
// The production build plays: built with the real vite.config.js (an unreleased figure swapped out by
// tools/deploy/unreleased-figure.mjs, which dev and every other test never run), a Mulassa run starts, the plaça moves
// and nothing throws; the pending Bou's card shows on the way. Needs Playwright (gpu-browser.mjs)
// and a Chromium: fails with the install command otherwise.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';
import { openGpuBrowser } from './gpu-browser.mjs';
import { checkLanePause } from '../jocs/lane-pause.mjs';

const { browser } = await openGpuBrowser('prod play');

const root = fileURLToPath(new URL('../..', import.meta.url)), outDir = mkdtempSync(join(tmpdir(), 'prod-play-'));
let server;
try {
  await build({ root, logLevel: 'error', build: { outDir, emptyOutDir: true, reportCompressedSize: false } });
  server = await preview({ root, logLevel: 'error', build: { outDir }, preview: { port: 0, strictPort: false } });
  const page = await browser.newPage({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 1 });
  await page.addInitScript(() => localStorage.setItem('gpu-hint', 'off')); // on software GL (no Chrome) its once-ever tip would take the taps
  const errors = []; page.on('pageerror', e => errors.length < 3 && errors.push(e.stack ?? e.message));
  await page.goto(`${server.resolvedUrls.local[0]}tap/?mute`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.getElementById('loader')?.hidden ?? true, null, { timeout: 120000 });
  await page.mouse.click(187, 400); // the splash's tap
  await page.waitForFunction(() => window.__dbg.G.state === 'select', null, { timeout: 30000 });
  // an unanswered language tip must not outlive the splash: it covers the dock's button and takes its tap
  assert(await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(!document.getElementById('lang-tip')))))), 'the language tip is gone with the splash');
  // wait for the 3-step home selector to mount on step 1 (figures before Hivern 2027, songs from 1 Jan 2027 00:00 Madrid)
  const winter = Date.now() >= Date.parse('2027-01-01T00:00:00+01:00');
  const firstStep = winter ? 'songs' : 'figures';
  const firstAttr = winter ? 'data-song-id' : 'data-fig-id';
  await page.waitForFunction(([step, attr]) => {
    const el = document.getElementById('select');
    return el?.hasAttribute('data-home-v2') && el.dataset.step === step
      && document.querySelector(`#home-select [${attr}][aria-selected="true"]`);
  }, [firstStep, firstAttr], { timeout: 30000 });
  const selectedItem = attr => page.evaluate(a => document.querySelector(`#home-select [${a}][aria-selected="true"]`)?.getAttribute(a), attr);
  const selectItem = async (attr, id) => {
    if (await selectedItem(attr) === id) return;
    await page.click(`#home-select [${attr}="${id}"]`);
    await page.waitForFunction(([a, want]) => document.querySelector(`#home-select [${a}][aria-selected="true"]`)?.getAttribute(a) === want, [attr, id], { timeout: 10000 });
  };
  const bouPending = UNRELEASED_IDS.has('bou-tradicional-valls');
  const targetId = bouPending ? 'mulassa-valls' : 'bou-tradicional-valls';
  assert.equal(await page.evaluate(() => document.getElementById('hs-sec').hidden), true, 'the back button is hidden on step 1');
  assert.equal(await page.evaluate(() => document.getElementById('hs-pri').disabled), false, 'the primary button is enabled on step 1');
  const waitPriReady = () => page.waitForFunction(() => {
    const b = document.getElementById('hs-pri'), r = b.getBoundingClientRect(), y = Math.round(r.top);
    const still = y === window.__nextY; window.__nextY = y;
    return !b.disabled && still && r.bottom <= innerHeight;
  }, null, { timeout: 10000, polling: 100 });
  if (winter) {
    assert.equal(await selectedItem('data-song-id'), 'bequetero', 'from Hivern 2027 the song list opens on El Bequetero, first in the list');
    await page.click('#hs-pri');
    await page.waitForFunction(() => document.getElementById('select')?.dataset.step === 'figures', null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => document.getElementById('hs-sec').hidden), false, 'the back button is visible on the figures step');
    assert.equal(await page.evaluate(() => Boolean(document.querySelector('#home-select [data-fig-id="bou-tradicional-valls"]'))), !bouPending, 'the production selector follows the Bou release switch');
    await page.click('#hs-sec');
    await page.waitForFunction(() => document.getElementById('select')?.dataset.step === 'songs', null, { timeout: 10000 });
    await selectItem('data-song-id', targetId);
    assert.equal(await selectedItem('data-song-id'), targetId, 'the target song is selected');
  } else {
    assert.equal(await selectedItem('data-fig-id'), 'gegant-campanar-valls', 'before Hivern 2027 the selector opens on Gegant del Campanar');
    assert.equal(await page.evaluate(() => Boolean(document.querySelector('#home-select [data-fig-id="bou-tradicional-valls"]'))), !bouPending, 'the production selector follows the Bou release switch');
    await page.click('#hs-pri');
    await page.waitForFunction(() => document.getElementById('select')?.dataset.step === 'songs', null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => document.getElementById('hs-sec').hidden), false, 'the back button is visible on the songs step');
    await page.click('#hs-sec');
    await page.waitForFunction(() => document.getElementById('select')?.dataset.step === 'figures', null, { timeout: 10000 });
    await selectItem('data-fig-id', targetId);
    assert.equal(await selectedItem('data-fig-id'), targetId, 'the target figure is selected');
    await waitPriReady();
    await page.click('#hs-pri');
    await page.waitForFunction(() => document.getElementById('select')?.dataset.step === 'songs', null, { timeout: 10000 });
  }
  await waitPriReady();
  await page.click('#hs-pri');
  await page.waitForFunction(() => document.getElementById('select')?.dataset.step === 'level', null, { timeout: 2000 })
    .catch(() => assert.fail('one tap on the primary button did not open the level step'));
  assert.equal(await page.evaluate(() => document.getElementById('hs-sec').hidden), false, 'the back button is visible on the level step');
  await page.locator('#home-select [data-level]').first().click();
  await page.click('#hs-pri');
  await page.waitForFunction(() => window.__dbg.G.state === 'play', null, { timeout: 30000 });
  await page.waitForTimeout(6000);
  const crowd = await page.evaluate(() => window.__dbg.crowd.map(p => [p.pos.x, p.pos.y]).flat());
  assert(crowd.length && crowd.every(Number.isFinite), 'every spectator stands somewhere');
  assert.deepEqual(errors, [], 'no page error in the production build');
  console.log(`prod play: the production build plays ${bouPending ? 'Mulassa' : 'Bou'} ok`);
  // Mulassa Pop's splash tap: the live figures' box shrinks to the home's, and their WebGL buffer must stay as it is
  // (hero.js fit): a new one stalled the tap 75-146 ms on the S10, as the title glided
  await page.goto(`${server.resolvedUrls.local[0]}pop/?mute`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#tap-start', { timeout: 120000 });
  await page.waitForTimeout(500);
  const hero = () => page.evaluate(() => { const c = document.getElementById('menu-hero'); return { css: c.clientWidth, buffer: c.width }; });
  const splash = await hero();
  await page.click('#tap-start', { force: true }); // (force: it breathes)
  await page.waitForFunction(() => !document.body.matches('.sp-home, .sp-in'), null, { timeout: 10000 });
  const home = await hero();
  assert.notEqual(home.css, splash.css, 'the splash shows the figures in another box than the home');
  assert.equal(home.buffer, splash.buffer, 'the splash tap keeps the figures\' WebGL buffer');
  // the end sheet borrows the same canvas in its own box and keeps that buffer too (CSS contains it): a new one stalled
  // the sheet's opening 79-128 ms on the S10. No taps: the Mulassa runs out and ends the run.
  await page.click('#play', { force: true });
  for (const go of ['#help-go', '#level-go']) await page.locator(go).click({ force: true, timeout: 5000 }).catch(() => {});
  await page.waitForSelector('#end-menu:not([hidden])', { timeout: 90000 });
  await page.waitForTimeout(500);
  const end = await hero();
  assert.notEqual(end.css, home.css, 'the end sheet shows the culprit in another box than the home');
  assert.equal(end.buffer, home.buffer, 'the end sheet keeps the figures\' WebGL buffer');
  assert.deepEqual(errors, [], 'no page error in Mulassa Pop\'s production build');
  console.log('prod play: Mulassa Pop\'s splash tap and end sheet keep their WebGL buffer');
  // Memory's first tap used to open the output device (191 ms on the X230). The cover
  // prepares it, and only the player's gesture starts the music on that same context.
  const memory = await browser.newPage();
  await memory.addInitScript(() => {
    const link = WebGL2RenderingContext.prototype.linkProgram;
    window.__memoryLinks = 0;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      window.__memoryLinks++;
      return link.call(this, program);
    };
    window.AudioContext = class extends AudioContext {
      constructor(...args) { super(...args); window.__memoryContexts.push(this); }
    };
    window.__memoryContexts = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && this.buffer) window.__memoryLoop = this;
      return start.apply(this, args);
    };
  });
  await memory.goto(`${server.resolvedUrls.local[0]}memory/`);
  await memory.waitForSelector('#tap-start');
  await memory.locator('#boot').waitFor({ state: 'hidden' });
  assert.equal(await memory.evaluate(() => window.__memoryContexts.length), 1, 'output device opened before the tap');
  assert.equal(await memory.evaluate(() => !!window.__memoryLoop), false, 'no music before the tap');
  await memory.click('#tap-start', { force: true });
  await memory.waitForFunction(() => window.__memoryLoop?.context.state === 'running');
  assert(await memory.evaluate(() => window.__memoryLoop.context === window.__memoryContexts[0]), 'the tap reused the prepared context');
  await memory.waitForFunction(() => !document.body.matches('.sp-home, .sp-in'));
  const warmLinks = await memory.evaluate(() => window.__memoryLinks);
  assert(warmLinks > 0, 'the loading cover linked board programs');
  await memory.locator('#play').press('Enter');
  await memory.waitForFunction(() => document.querySelector('.card-btn') && document.getElementById('next-menu').hidden);
  assert.equal(await memory.evaluate(() => window.__memoryLinks), warmLinks, 'the first deal reuses the linked card program');
  await memory.close();
  console.log('prod play: Memory prepares its output device under the cover and plays its music on tap');
  await checkLanePause(browser, `${server.resolvedUrls.local[0]}lane/?mute`);
} finally { await server?.close(); await browser.close(); rmSync(outDir, { recursive: true, force: true }); }
