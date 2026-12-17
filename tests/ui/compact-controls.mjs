// Real layout and native keyboard defaults in the optional browser run (tests/jocs/home-controls.mjs).
import assert from 'node:assert/strict';
import { rulesFor } from '../../src/jocs/games/alquimia/rules.js';

async function openSelector(page, origin) {
  await page.goto(origin + '/tap/?mute&mock&lang=ca', { waitUntil: 'domcontentloaded' });
  await page.locator('#loader').waitFor({ state: 'hidden', timeout: 45000 });
  await page.touchscreen.tap(53, 91);
  await page.locator('#select[data-shown]').waitFor();
}

async function chooseBou(page) {
  await page.locator('[data-song-id="bou-tradicional-valls"] .hs-title-line').tap();
  await page.waitForFunction(() => {
    const open = document.querySelector('.hs-song.on');
    return open?.dataset.songId === 'bou-tradicional-valls' && !open.style.height;
  });
}

async function returnToMedley(page, origin) {
  await page.setViewportSize({ width: 375, height: 548 });
  await openSelector(page, origin);
  const body = page.locator('#hs-body');
  await body.evaluate(list => {
    // Reproduce the unsafe flex alignment seen on iOS 15 and 16 when the list overflows.
    if (getComputedStyle(list).justifyContent === 'safe center') list.style.justifyContent = 'center';
  });
  const medley = page.locator('[data-song-id="medley-nadalenc"] .hs-title-line');
  const reachable = () => medley.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });
  assert(await reachable(), 'the first song starts in reach');
  await chooseBou(page);
  await body.evaluate(list => { list.scrollTop = 0; });
  assert(await reachable(), 'scrolling back to the top reaches the Medley after opening the Bou');
  await medley.tap();
  await page.locator('[data-song-id="medley-nadalenc"][aria-selected="true"]').waitFor();
}

async function previousSongTitle(page, origin) {
  // On the iPhone 17 Pro the centre of the Medley title landed on the list's clip edge.
  await page.setViewportSize({ width: 402, height: 714 });
  await openSelector(page, origin);
  await chooseBou(page);
  await tapPreviousTitle(page);
  await chooseBou(page);
  await page.locator('#hs-pri').tap();
  await page.locator('.hs-lvl.on').waitFor();
  await page.locator('#hs-sec').tap();
  await page.locator('[data-song-id="bou-tradicional-valls"][aria-selected="true"]').waitFor();
  await tapPreviousTitle(page);
}

async function tapPreviousTitle(page) {
  const [list, title, card] = await Promise.all(['#hs-body', '[data-song-id="medley-nadalenc"] .hs-title-line', '.hs-song.on']
    .map(selector => page.locator(selector).boundingBox()));
  assert(title.y >= list.y, 'the previous song title stays above the fold and fully visible');
  assert(card.y + card.height <= list.y + list.height, 'the selected card still fits');
  await page.touchscreen.tap(title.x + title.width / 2 - 1, title.y + title.height / 2 - 2);
  await page.waitForFunction(() => {
    const open = document.querySelector('.hs-song.on');
    return open?.dataset.songId === 'medley-nadalenc' && !open.style.height;
  });
}

async function selectTown(page, origin) {
  await openSelector(page, origin);
  const more = page.locator('#hs-more');
  await more.waitFor();
  const targets = await more.evaluate(el => {
    const b = el.getBoundingClientRect();
    return [-7, 15, 37].map(dy => el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + dy)));
  });
  assert(targets.every(Boolean), 'the edges as well as the centre of the 44px More target must belong to it');
  await page.locator('#hs-pri').tap();
  await page.locator('[data-fig-id="drac-valls"]').tap();
  await page.locator('[data-open-all-figs]').first().tap();
  const button = page.locator('#hs-m-town-btn');
  await button.tap();
  const pop = page.locator('#hs-m-town-pop');
  const [dialog, menu] = await Promise.all([page.locator('#hs-modal').boundingBox(), pop.boundingBox()]);
  assert(menu.x > dialog.x && menu.x + menu.width < dialog.x + dialog.width, 'the whole list must fit inside the dialog');
  assert.equal(await pop.getByText('Tots els pobles', { exact: true }).count(), 1);
  assert.equal(await pop.evaluate(el => el.scrollWidth <= el.clientWidth), true, 'town labels fit without sideways scrolling');
  await page.locator('[data-town-opt="andratx"]').tap();
  assert.equal(await page.locator('#hs-m-list [data-modal-fig]:visible').count(), 1);
  const proposed = page.locator('#hs-m-list [data-pend-propose]');
  assert(await proposed.evaluate(b => {
    const p = b.getBoundingClientRect(), l = b.closest('#hs-m-list').getBoundingClientRect();
    return p.height >= 44 && p.bottom <= l.bottom && p.top >= l.top;
  }), 'a one-figure town leaves the invitation accessible');
  await button.press('Enter');
  await pop.waitFor();
  await page.keyboard.press('Escape');
  assert(await pop.isHidden() && await button.evaluate(b => b === document.activeElement));
  await page.keyboard.press('Escape');
  assert(await page.locator('#hs-modal').isHidden());
  assert(await page.locator('[data-open-all-figs]:focus').count());
}

async function openBench(page, origin) {
  await page.addInitScript(() => {
    const rehearsal = new MutationObserver(() => {
      const bench = document.querySelector('#app[inert] > .alq');
      if (!bench) return;
      window.firstShelf = {
        ready: document.documentElement.classList.contains('ready'),
        slots: bench.querySelectorAll('.alq-slot .orb.empty').length,
        target: bench.querySelector('.alq-item.hint')?.dataset.id,
        tip: bench.querySelector('.alq-tip:not([hidden])')?.textContent,
      };
      rehearsal.disconnect();
    });
    rehearsal.observe(document, { childList: true, subtree: true });
  });
  await page.goto(origin + '/alchemy/?mute&mock&lang=ca', { waitUntil: 'domcontentloaded' });
  await page.locator('#tap-start:not([inert])').press('Enter');
  await page.locator('body:not(.sp-home):not(.sp-in)').waitFor();
  assert.equal(await page.locator('#app .alq').count(), 0, 'no hidden bench or running tutorial left behind the menu');
  await page.locator('#play').press('Enter');
  await page.locator('.alq-grid .alq-item').first().waitFor({ timeout: 5000 });
  const warm = await page.evaluate(() => window.firstShelf);
  assert(warm && !warm.ready && warm.slots === 2, 'paint the two empty slots before removing the cover');
  assert.equal(await page.locator('.alq-tip').count(), 1, 'only one coach remains during play');
  return warm;
}

async function readBook(page, origin) {
  const all = rulesFor().all;
  await page.addInitScript(ids => {
    localStorage.setItem('minijocs.alquimia.found', JSON.stringify(ids));
    localStorage.setItem('minijocs.alquimia.lesson', '1');
  }, all);
  const warm = await openBench(page, origin);
  assert(!warm.tip && !warm.target, 'a completed collection skips the tutorial rehearsal');
  const book = page.locator('.alq-book'), list = page.locator('.alq-list');
  await book.press('Enter');
  await list.waitFor();
  assert(await page.locator('.alq-col').evaluate(el => el.inert));
  assert.equal(await page.locator('.alq-overlay :focus').getAttribute('data-act'), 'go');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('.alq-overlay :focus').getAttribute('data-act'), 'arm');
  await page.keyboard.press('Tab');
  assert(await list.evaluate(el => el === document.activeElement));
  await page.keyboard.press('ArrowDown');
  assert(await list.evaluate(el => el === document.activeElement), 'Down scrolls the focused list');
  await page.waitForFunction(() => document.querySelector('.alq-list').scrollTop > 0);
  await page.waitForFunction(n => document.querySelectorAll('.alq-entry').length === n, all.length);
  assert(await list.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.locator('[data-act="arm"]').press('Enter');
  assert.equal(await page.locator('.alq-overlay :focus').getAttribute('data-act'), 'book', 'Cancel reset has focus');
  await page.keyboard.press('Escape');
  await list.waitFor();
  await page.keyboard.press('Escape');
  assert(await book.evaluate(el => !el.closest('[inert]') && el === document.activeElement));
  assert.equal(await page.locator('.alq-grid .alq-item').count(), all.length);
  // Pending batches must not append entries to a closed sheet.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.locator('.alq-entry').count(), 0);
}

async function missingArt(page, origin) {
  let release, offline = true;
  const stalled = new Promise(resolve => { release = resolve; });
  const music = [];
  page.on('request', request => {
    // Vite serves the ?url import as a JS module. The music itself loads via fetch.
    if (request.resourceType() !== 'script' && new URL(request.url()).pathname.endsWith('.mp3')) music.push(request.url());
  });
  await page.addInitScript(() => {
    window.AudioContext = class extends AudioContext {
      constructor(...args) { super(...args); window.effects = this; }
    };
  });
  await page.route('**/cards/foc.png', async route => { await stalled; await route.continue(); });
  await page.route('**/cards/terra.png', route => offline ? route.fulfill({ status: 404 }) : route.continue());
  try {
    const warm = await openBench(page, origin);
    await page.waitForFunction(() => window.effects?.state === 'running');
    assert.deepEqual(music, [], 'muting the menu still allows effects, without loading the music');
    const tip = page.locator('.alq-tip:visible');
    await tip.waitFor();
    assert.equal(warm.target, 'foc');
    assert.equal(warm.tip, await tip.textContent(), 'the real opening tip was painted under the cover');
    assert(await tip.evaluate(el => {
      // Both ignore taps. Include them in hit testing to check the actual paint order over the cauldron.
      const smoke = el.parentElement.querySelector('.alq-fx');
      const r = el.getBoundingClientRect();
      el.style.pointerEvents = smoke.style.pointerEvents = 'auto';
      const stack = document.elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      el.style.pointerEvents = smoke.style.pointerEvents = '';
      return stack.includes(el) && stack.indexOf(el) < stack.indexOf(smoke);
    }), 'the tutorial stays legible in front of the steam');
    const fire = page.locator('.alq-grid [data-id="foc"]');
    assert.equal(await fire.innerText(), 'Foc', 'the name is usable while the picture is missing');
    await fire.tap();
    assert(await fire.evaluate(el => el.classList.contains('on')));
    assert.equal(await page.locator('#app > .alq').count(), 1);
    await page.waitForFunction(() => document.querySelector('.alq-grid [data-id="terra"] img').complete);
    await page.evaluate(() => {
      const img = document.querySelector('.alq-grid [data-id="terra"] img');
      img.addEventListener('error', () => { img.dataset.failed = 'again'; }, { once: true });
      dispatchEvent(new Event('online'));
    });
    await page.locator('.alq-grid [data-id="terra"] img[data-failed="again"]').waitFor({ state: 'attached', timeout: 5000 });
    offline = false;
    release();
    await page.evaluate(() => dispatchEvent(new Event('online')));
    await page.waitForFunction(() => [...document.querySelectorAll('.alq-grid img')].every(i => i.complete && i.naturalWidth), null, { timeout: 5000 });
  } finally { release(); }
}

export async function compactControls(browser, origin) {
  for (const check of [returnToMedley, previousSongTitle, selectTown, readBook, missingArt]) {
    const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
    const errors = [];
    try {
      page.on('pageerror', err => errors.push(err.message));
      await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
      await check(page, origin);
      assert.deepEqual(errors, [], check.name);
    } finally { await page.context().close(); }
  }
}
