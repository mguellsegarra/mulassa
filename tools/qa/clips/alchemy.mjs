// Mulassa Alchemy's clips for the games selector (tools/qa/record-clip.mjs): only the 4 base elements and a small
// starter shelf combined in the cauldron by a bot (no Valls or late-game spoilers). Because game.js schedules
// brew/reveal/clearMix with setTimeout and animates flying orbs with Web Animations, prepare() steps timers and
// document.getAnimations() in lockstep with the recorder's held clock. Run `npm run dev` first; PORT if it is not 5178.
export const url = `http://localhost:${process.env.PORT ?? 5178}/alchemy/?mute`;
export const seconds = 10;
export const css = '.alq-top, .alq-msg, .alq-coach, .alq-overlay, #rotate { display: none !important; }';
export const crf = 28;
export const clips = [
  // a big screen's hero, 8:3: the bench stands on the right, clear of the speaker and the left title
  {
    name: 'alchemy',
    viewport: [1920, 720],
    css: '.alq { justify-content: flex-end; background: radial-gradient(ellipse 46% 58% at 72% 34%, #6b3a5e 0%, transparent 72%), linear-gradient(#1a1636, #2a1a3a 45%, #1b1420) !important; } .alq-col { width: 490px; margin-right: 13vw; padding-top: 46px !important; } .alq-scene { height: 210px !important; }',
  },
  // a phone's backdrop: pushed down clear of the MULASSA logo at the top
  {
    name: 'alchemy-tall',
    viewport: [768, 720],
    css: '.alq-col { width: 460px; padding-top: 78px !important; } .alq-scene { height: 205px !important; }',
  },
];

const SHELF = [
  'aigua', 'foc', 'terra', 'vent', 'vapor', 'fang',
  'nuvol', 'pluja', 'pedra', 'foguera', 'planta', 'arbre',
];
const PAIRS = [
  ['aigua', 'foc'],   // Vapor (tutorial)
  ['terra', 'aigua'], // Fang
  ['aigua', 'vent'],  // Núvol
  ['foc', 'foc'],     // Foguera
];

export async function prepare(page) {
  await page.evaluate(shelf => {
    localStorage.setItem('minijocs.alquimia.found', JSON.stringify(shelf));
    localStorage.setItem('minijocs.alquimia.lesson', '1');
  }, SHELF);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.documentElement.classList.contains('ready'), null, { timeout: 120000 });
  // Apply clip layout before #play creates fx.js so embers and steam spawn from the shifted cauldron, never the centre.
  const wide = page.viewportSize().width > 1200;
  await page.addStyleTag({ content: `${css}\n${clips[wide ? 0 : 1].css}` });
  for (const id of ['tap-start', 'play']) {
    await page.waitForSelector(`#${id}`, { state: 'visible' });
    await page.click(`#${id}`, { force: true });
  }
  await page.waitForSelector('.alq-grid .alq-item', { state: 'visible' });
  // Wait for every medallion icon to finish decoding before holding the clock.
  await page.waitForFunction(() => [...document.querySelectorAll('.alq-item img')].every(img => img.complete && img.naturalWidth > 0), null, { timeout: 30000 });
  await page.waitForTimeout(300);

  await page.evaluate(pairs => {
    // Route setTimeout/clearTimeout and Web Animations through record-clip's held clock so mixes stay smooth at 30 fps.
    const realSet = window.setTimeout.bind(window), realClear = window.clearTimeout.bind(window);
    const timers = new Map();
    let nextId = 1, virtual = false, vt = 0;
    window.setTimeout = (fn, ms = 0, ...args) => {
      if (!virtual) return realSet(fn, ms, ...args);
      const id = nextId++;
      timers.set(id, { at: vt + Math.max(0, Number(ms) || 0), fn, args });
      return id;
    };
    window.clearTimeout = id => (timers.delete(id), realClear(id));

    const origHold = window.__clip.hold, origStep = window.__clip.step;
    let scheduled = false;
    const clickItem = id => document.querySelector(`.alq-item[data-id="${id}"]`)?.click();

    window.__clip.hold = () => {
      origHold();
      virtual = true;
      vt = performance.now();
      for (const a of document.getAnimations()) { try { a.pause(); } catch {} }
      if (!scheduled) {
        scheduled = true;
        // Start slightly after the 12-frame fade head (400 ms) so the poster frame shows the clean bubbling cauldron.
        let t = 500;
        for (const [a, b] of pairs) {
          window.setTimeout(() => clickItem(a), t);
          window.setTimeout(() => clickItem(b), t + 360);
          t += 2350;
        }
      }
    };
    window.__clip.step = ms => {
      vt += ms;
      for (const [id, item] of [...timers.entries()].sort((x, y) => x[1].at - y[1].at)) {
        if (item.at <= vt && timers.has(id)) {
          timers.delete(id);
          item.fn(...item.args);
        }
      }
      for (const a of document.getAnimations()) {
        try {
          if (a.playState !== 'paused') a.pause();
          const next = (Number(a.currentTime) || 0) + ms;
          const end = Number(a.effect?.getComputedTiming?.().endTime);
          if (Number.isFinite(end) && end > 0 && next >= end) {
            const target = a.effect?.target;
            try { a.finish(); } catch {}
            if (target?.classList?.contains('alq-ghost')) target.remove();
          } else a.currentTime = next;
        } catch {}
      }
      for (const g of document.querySelectorAll('.alq-ghost')) {
        if (!g.getAnimations().length) g.remove();
      }
      origStep(ms);
    };
  }, PAIRS);
}
