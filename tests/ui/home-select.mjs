import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

Object.assign(globalThis, { location: { search: '' }, matchMedia: () => ({ matches: false, addEventListener() {} }) });

const { FIGURES, MULASSA, DRAC, BOU, INVITE, playable, rememberedLevel, rememberLevel } = await import('../../src/game/figures.js');
const { songById, saveSongRecord } = await import('../../src/game/figure-song.js');
const { G, setChip, setMenuSound } = await import('../../src/game/state.js');
const stateMod = await import('../../src/game/state.js'); // live binding of menuMusic
const { setupHomeSelect } = await import('../../src/ui/home-select.js');
const { createHomeScroll } = await import('../../src/ui/home-select-scroll.js');
const { createHomeRehearsal } = await import('../../src/ui/home-select-rehearsal.js');
const { rehearseSelect, selectRehearsing } = await import('../../src/ui/select-warm.js');
const { createSongPreview } = await import('../../src/ui/home-select-preview.js');
const {
  HS_TXT, artVars, bestOfSong, songRowHtml, songBoardHtml, summaryBarHtml,
} = await import('../../src/ui/home-select-render.js');
const { figureGroups, allFiguresModalListHtml } = await import('../../src/ui/home-select-gallery.js');
const { tr } = await import('../../src/i18n/messages.js');

const realNow = Date.now;
Date.now = () => Date.parse('2026-12-30T12:00:00+01:00');

const mulassaSong = songById(MULASSA.id);
const dracSong = songById(DRAC.id);
const bouSong = songById(BOU.id);
const medleySong = songById('medley-nadalenc');

// ------------------------------------------------------------------ pure render helpers
{ // All four songs have a board. Only a fixed dance can be watched.
  for (const entry of [mulassaSong, dracSong, bouSong]) {
    const html = songRowHtml(entry, { selected: true, isNew: false, best: null, standing: null, ranked: true });
    assert(html.includes(`data-watch-song="${entry.id}"`), `${entry.id}: selected own-dance song renders "Mira el ball"`);
    assert(!html.includes('data-walk'), `${entry.id}: free play («Fes un tomb») stays off the song card`);
    assert(html.includes('data-open-board'), `${entry.id}: ranked own-dance song exposes online leaderboard`);
  }
  const medleyHtml = songRowHtml(medleySong, { selected: true, isNew: true, best: null, standing: null, ranked: true });
  // The picture is no button (it took taps meant for the card): «Escolta» lives in the open card only
  for (const entry of [dracSong, medleySong]) {
    const closed = songRowHtml(entry, { selected: false, isNew: false, best: null, standing: null, ranked: true });
    assert(!closed.includes('data-preview-song') && !/<button[^>]*hs-cover/.test(closed), `${entry.id}: a closed card has no play control`);
    const open = songRowHtml(entry, { selected: true, isNew: false, best: null, standing: null, ranked: true });
    assert.equal(open.match(/data-preview-song/g)?.length, 1, `${entry.id}: the open card has one «Escolta»`);
    assert(/<span class="hs-cover-art[^"]*" aria-hidden="true">/.test(open), `${entry.id}: the picture is decoration`);
  }
  assert(medleyHtml.includes('hs-song-acts solo'), 'Medley: «Escolta» alone, the whole width');
  assert(!medleyHtml.includes('data-watch-song'), 'Medley Nadalenc has no "Mira el ball" button');
  assert(medleyHtml.includes('data-open-board'), 'Medley Nadalenc has a public board before a dancer is chosen');
  assert(!medleyHtml.includes(HS_TXT.localOnly));
  assert(medleyHtml.includes('hs-chip-new'), 'novelty song renders the new badge');
  const rehearsalNewHtml = songRowHtml({ ...medleySong, rankedFrom: Date.now() + 60_000 }, { selected: false, isNew: true, best: null, standing: null, ranked: true });
  assert(rehearsalNewHtml.includes(`<span class="hs-chip-new">${HS_TXT.badgeNew}</span>`) && rehearsalNewHtml.includes('hs-chip-rehearsal'),
    'novelty song before rankedFrom renders both the new and rehearsal badges');

  const boardLocal = songBoardHtml(medleySong, null, null, { ranked: false });
  assert(!boardLocal.includes('data-open-board') && boardLocal.includes(HS_TXT.localOnly));
  assert.equal(boardLocal.match(/hs-tr-own/g)?.length, 3, 'with no ranking, the three rows tell the own record per level: every open card is as tall');
  const own = songBoardHtml(medleySong, null, [null, { score: 1234, quality: 80 }, null], { ranked: false });
  assert(own.split('hs-tr-own')[2].includes('hs-stars') && own.split('hs-tr-own')[1].includes('none'), 'a level never played shows a dash');
  assert(!own.includes('hs-ranked'), 'local-only board keeps its own 3-column layout without hs-ranked');

  const boardRanked = songBoardHtml(mulassaSong, {
    total: 12,
    rows: [
      { alias: 'Timbaler', verified: true, difficulty: 2, score: 109736 },
      { alias: 'Lauu', verified: false, difficulty: 1, score: 96068 },
      { alias: 'Estrella', verified: false, released: true, difficulty: null, score: 8502 },
    ],
  }, null, { ranked: true });
  assert(boardRanked.includes('hs-board-body hs-ranked'), 'ranked top-3 uses shared column grid');
  assert(boardRanked.includes('<span class="n">Timbaler</span>'), 'verified player keeps plain name class');
  assert(boardRanked.includes('<span class="n guest">Lauu</span>'), 'guest player gets muted guest class');
  assert(boardRanked.includes('<span class="n guest released">Estrella</span>'), 'released guest keeps both guest and released classes');
  assert.equal(boardRanked.match(/class="hs-tr-lvl[" ]/g)?.length, 3, 'every ranked row keeps a difficulty slot so scores stay aligned');

  // Inline standings badges, verified checks, escaping and responsive difficulty labels.
  const badgeCases = songBoardHtml(mulassaSong, {
    total: 4,
    rows: [
      { alias: 'Portadora', verified: true, badge_id: 'town:valls', difficulty: 2, score: 194520 },
      { alias: 'Capgròs', verified: true, badge_id: null, difficulty: 1, score: 178340 },
      { alias: '<Img>&"Test"', verified: true, badge_id: 'town:from-the-future', difficulty: 0, score: 120000 },
    ],
  }, null, { ranked: true });
  const badgeRows = badgeCases.split('<div class="hs-tr ').slice(1);
  assert.equal(badgeRows.length, 3);
  assert(badgeRows[0].includes('class="player-badge"') && badgeRows[0].includes('data-tip="Valls"') && badgeRows[0].includes('aria-label="'),
    'known badge renders .player-badge with data-tip and aria-label');
  assert(badgeRows[1].includes('class="verified-check"') && !badgeRows[1].includes('data-tip='),
    'verified player without badge renders .verified-check with no data-tip');
  assert(badgeRows[2].includes('class="verified-check"') && !badgeRows[2].includes('class="player-badge"'),
    'unknown badge_id falls back to .verified-check');
  assert(badgeRows[2].includes('&lt;Img&gt;&amp;&quot;Test&quot;') && !badgeRows[2].includes('<Img>'),
    'alias HTML characters are escaped');
  const guestRow = songBoardHtml(mulassaSong, {
    total: 1,
    rows: [{ alias: 'Convidat', verified: false, badge_id: 'town:valls', difficulty: 0, score: 50000 }],
  }, null, { ranked: true });
  assert(!guestRow.includes('player-badge') && !guestRow.includes('verified-check'),
    'guest row renders neither badge nor verified check');
  assert(badgeRows[0].includes('aria-label="DIFÍCIL"') && badgeRows[0].includes('hs-tr-lvl-full" aria-hidden="true">DIFÍCIL</span>') && badgeRows[0].includes('hs-tr-lvl-short" aria-hidden="true">D</span>'),
    'difficulty renders full/short spans with localized aria-label');
  assert(badgeRows[1].includes('aria-label="NORMAL"') && badgeRows[1].includes('hs-tr-lvl-short" aria-hidden="true">N</span>'));
  assert(badgeRows[2].includes('aria-label="FÀCIL"') && badgeRows[2].includes('hs-tr-lvl-short" aria-hidden="true">F</span>'));
}

{ // Summary bar at step 3: own-dance songs lock the figure (no data-goto="figures"); Medley allows changing it.
  const ownBar = summaryBarHtml(dracSong, DRAC, 3);
  assert(ownBar.includes('data-goto="songs"'), 'own-dance step 3 allows changing song');
  assert(!ownBar.includes('data-goto="figures"'), 'own-dance step 3 locks the figure');

  const medleyBar = summaryBarHtml(medleySong, DRAC, 3);
  assert(medleyBar.includes('data-goto="songs"'), 'Medley step 3 allows changing song');
  assert(medleyBar.includes('data-goto="figures"'), 'Medley step 3 allows changing figure');
}

{ // bestOfSong picks highest score across difficulties and highest star count.
  assert.deepEqual(bestOfSong([null, null, null]), { best: null, stars: 0 });
  const { best, stars } = bestOfSong([
    { score: 50000, quality: 96 }, // 3 stars, lower score
    { score: 85000, quality: 82 }, // 2 stars, higher score
    null,
  ]);
  assert.equal(best.score, 85000);
  assert.equal(best.level, 1);
  assert.equal(stars, 3);
}

{ // Portraits keep their real relative size (drawing heights, not card-filling ones), in both lists.
  const height = (f, body, w) => Number(artVars(f, true).match(/--fw:([\d.]+)/)[1]) * body / w;
  const [mula, drac, bou] = [MULASSA, DRAC, BOU].map(f => height(f, 100, 160));
  assert(Math.abs(mula - 1) < .01, 'the Mulassa fills the playable cards');
  assert(Math.abs(drac - 1.9 / 2.95) < .02 && Math.abs(bou - 2 / 2.95) < .02, 'the Drac and the Bou stand at their real heights beside her');
  const pend = id => Number(artVars(FIGURES.find(f => f.id === id), false).match(/--fw:([\d.]+)/)[1]);
  assert(pend('gegants-ciutat-valls') > pend('aliga-valls') && pend('aliga-valls') > pend('cavallets-valls'), 'gegants > Àliga > Cavallets');
  for (const f of FIGURES) assert.match(artVars(f, playable(f)), /^--fw:\d+\.\d+;--foot:0\.\d+$/, `${f.id}: sized`);
}

{ // "All figures" gallery order: playable figures first, then pending ones grouped by town; the invitation is a closing bar.
  const groups = figureGroups();
  assert(groups.length > 1, 'catalogue spans multiple towns');
  const html = allFiguresModalListHtml(groups, { selectedId: MULASSA.id, hearts: null });
  const ids = [...html.matchAll(/data-modal-fig="([^"]+)"/g)].map(m => m[1]);
  assert(!ids.includes(INVITE.id), 'the invitation is not a figure card');
  assert(html.lastIndexOf('data-pend-propose') > html.lastIndexOf('data-modal-fig'), 'the invitation bar closes the gallery');
  const catalogIds = ids;
  assert.equal(catalogIds.length, FIGURES.length, 'every visible catalogue figure appears once');
  const byId = new Map(FIGURES.map(f => [f.id, f]));
  const playableCount = FIGURES.filter(playable).length;
  assert(
    catalogIds.slice(0, playableCount).every(id => playable(byId.get(id))),
    'playable figures appear first in the all-figures list',
  );
  const pendingIds = catalogIds.slice(playableCount);
  assert(pendingIds.every(id => !playable(byId.get(id))), 'all remaining figures are pending');
  // Pending figures must be grouped contiguously by town (no town reappears after another town).
  const seenTowns = new Set();
  let lastTown = null;
  for (const id of pendingIds) {
    const town = byId.get(id).town;
    if (town !== lastTown) {
      assert(!seenTowns.has(town), `pending town "${town}" is grouped contiguously without splitting`);
      seenTowns.add(town);
      lastTown = town;
    }
  }
}

// ------------------------------------------------------------------ 3-step selector navigation contract
class El {
  constructor(id = '', tag = 'div', doc = null) {
    this.id = id;
    this.tagName = tag.toUpperCase();
    this.doc = doc;
    this.className = '';
    this.attrs = {};
    this.dataset = {};
    this.style = { setProperty(k, v) { this[k] = v; } };
    this.listeners = {};
    this.children = [];
    this.hidden = false;
    this.disabled = false;
    this.inert = false;
    this.open = false;
    this.isConnected = true;
    this.scrollTop = 0;
    this.textContent = '';
    this._html = '';
    this.focused = 0;
    this.classList = {
      _set: new Set(),
      toggle(c, on = !this._set.has(c)) { if (on) this._set.add(c); else this._set.delete(c); return on; },
      contains(c) { return this._set.has(c); },
    };
  }
  showModal() { this.open = true; }
  close() { this.open = false; this.fire('close', {}); }
  focus() { this.focused++; if (this.doc) this.doc.activeElement = this; }
  blur() { if (this.doc && this.doc.activeElement === this) this.doc.activeElement = null; }
  set innerHTML(v) {
    this._html = String(v);
    if (this.doc) {
      for (const [, id] of this._html.matchAll(/\bid="([^"]+)"/g)) {
        if (!this.doc._nodes.has(id)) this.doc._nodes.set(id, new El(id, 'div', this.doc));
      }
    }
  }
  get innerHTML() { return this._html; }
  append(...kids) {
    for (const k of kids) {
      this.children.push(k);
      if (k?.id && this.doc) this.doc._nodes.set(k.id, k);
    }
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  toggleAttribute(k, on) { if (on) this.attrs[k] = ''; else delete this.attrs[k]; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  fire(type, e = {}) { for (const fn of this.listeners[type] || []) fn(e); }
  click() { this.fire('click', { target: this, stopPropagation() {} }); }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  contains(el) { return el === this || this.children.some(c => c === el || c.contains?.(el)); }
  hasAttribute(k) { return k in this.attrs; }
  closest() { return null; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 320, bottom: 500, width: 320, height: 500 }; }
}

function makeTarget(dataAttrs, extraClosest = {}) {
  const dataset = {};
  for (const [k, v] of Object.entries(dataAttrs)) {
    const camel = k.replace(/^data-/, '').replace(/-([a-z])/g, (_, c) => c.toUpperCase());
    dataset[camel] = String(v);
  }
  return {
    dataset,
    closest(sel) {
      if (sel in extraClosest) return extraClosest[sel];
      const m = sel.match(/^\[([a-z0-9-]+)\]$/);
      if (m && m[1] in dataAttrs) return this;
      return null;
    },
  };
}

function createHarness(opts = {}) {
  const mem = new Map();
  const store = { get: k => mem.get(k) ?? null, set: (k, v) => mem.set(k, v) };
  const doc = {
    _nodes: new Map(),
    activeElement: null,
    hidden: false,
    hasFocus: () => true,
    addEventListener() {},
    getElementById(id) { return this._nodes.get(id) ?? null; },
    createElement(tag) { return new El('', tag, this); },
  };
  doc.body = new El('body', 'body', doc);
  const root = new El('select', 'div', doc);
  doc._nodes.set('select', root);

  const winListeners = {};
  const win = {
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener(type, fn) { (winListeners[type] ||= []).push(fn); },
    keydown(key, extra = {}) {
      let prevented = false;
      for (const fn of winListeners.keydown || []) fn({ key, altKey: false, ctrlKey: false, metaKey: false, repeat: false, ...extra, preventDefault() { prevented = true; } });
      return prevented;
    },
  };

  const events = { songs: [], figures: [], plays: [], boards: [] };
  const api = setupHomeSelect({
    doc, win, store,
    onSong: s => events.songs.push(s.id),
    onSelect: f => events.figures.push(f.id),
    onPlay: (l, f, s) => events.plays.push({ level: l, figure: f.id, song: s.id }),
    onBoard: f => events.boards.push(f.id),
    hearts: { count: () => 0, mine: () => false, tap() {} },
    ...opts,
  });
  api.visible(true);

  const $ = id => doc.getElementById(id);
  const clickBody = (dataAttrs, extraClosest) => $('hs-body').fire('click', { target: makeTarget(dataAttrs, extraClosest), stopPropagation() {} });
  const clickTop = dataAttrs => $('hs-top').fire('click', { target: makeTarget(dataAttrs), stopPropagation() {} });
  return { api, root, doc, win, store, events, $, clickBody, clickTop };
}

{ // Desktop zoom changes screen coordinates, not scrollTop. The 6px focus gutters fit without a «more» strip.
  const list = new El('list'), wrap = new El('wrap'), more = new El('more'), zoom = 1.22;
  const bounds = (top, height) => ({ top: top * zoom, bottom: (top + height) * zoom, height: height * zoom, width: 400 * zoom });
  wrap.clientHeight = 288;
  Object.assign(list, { offsetWidth: 400, clientHeight: 300, scrollHeight: 306 });
  list.getBoundingClientRect = () => bounds(0, 300);
  list.querySelector = () => ({ getBoundingClientRect: () => bounds(132 - list.scrollTop, 200) });
  const scroll = createHomeScroll({}, list, wrap, more);
  scroll.updateScrollHints();
  assert(!wrap.hasAttribute('data-overflow'), 'no strip for six spare pixels of scroll');
  list.scrollHeight = 500;
  scroll.revealCurrent();
  assert(Math.abs(list.scrollTop - 60) < 0.01, 'leaves 28 CSS px under the selected row');
  assert(wrap.hasAttribute('data-overflow'), 'actual overflow reserves the strip');
  list.scrollTop = 42;
  scroll.updateScrollHints();
  assert(Math.abs(parseFloat(wrap.style['--hs-fade-bot']) - 10) < 0.01, 'the fade stops before the last 10 CSS px');
}

{ // On iPhone SE only 33 px remain below the last figure. Never animate beyond the last hit target.
  const { $, win } = createHarness();
  const list = $('hs-body'), calls = [];
  Object.assign(list, {
    clientHeight: 280, scrollHeight: 356, scrollTop: 43,
    scrollBy({ top, behavior }) { calls.push([this.scrollTop + top, behavior]); },
    scrollTo({ top, behavior }) { calls.push([top, behavior]); },
  });
  $('hs-more').click();
  list.scrollHeight = 1040;
  win.matchMedia = () => ({ matches: true });
  $('hs-more').click();
  assert.deepEqual(calls, [[76, 'smooth'], [197, 'auto']]);
}

{ // Default tab: opens on step 1 (figures) with Gegant del Campanar first and selected; switching to songs tests own-dance shortcut.
  const { api, root, win, $, clickBody } = createHarness();
  assert.equal(root.getAttribute('data-step'), 'figures', 'opens on step 1 (figures)');
  assert.equal(api.figure.id, 'gegant-campanar-valls', 'opens on the release novelty figure');
  $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'songs' }) });
  assert.equal(root.getAttribute('data-step'), 'songs', 'switching tab opens songs');

  for (const fig of [MULASSA, DRAC, BOU]) {
    if (api.song.id !== fig.id) {
      clickBody({ 'data-song-id': fig.id }); // first click selects the song
      assert.equal(root.getAttribute('data-step'), 'songs', `${fig.id}: first click stays on step 1`);
    }
    assert.equal(api.song.id, fig.id);
    assert.equal(api.figure.id, fig.id, `${fig.id}: selecting own-dance song locks its figure`);

    // Primary button jumps straight from step 1 to step 3 (skipping figure selection).
    $('hs-pri').click();
    assert.equal(root.getAttribute('data-step'), 'level', `${fig.id}: advances straight from songs to level`);
    assert.equal(api.figure.id, fig.id, `${fig.id}: figure remains fixed on step 3`);
    assert(!$('hs-top').innerHTML.includes('data-goto="figures"'), `${fig.id}: step 3 summary bar has no figure-change button`);

    // Back button returns straight to step 1 (songs), skipping step 2.
    $('hs-sec').click();
    assert.equal(root.getAttribute('data-step'), 'songs', `${fig.id}: Back from level returns straight to songs`);

    // A second click on the selected song only selects it: the primary button is the one way on. Escape returns straight to step 1.
    clickBody({ 'data-song-id': fig.id });
    assert.equal(root.getAttribute('data-step'), 'songs', `${fig.id}: clicking the active song stays on songs`);
    $('hs-pri').click();
    win.keydown('Escape');
    assert.equal(root.getAttribute('data-step'), 'songs', `${fig.id}: Escape from level returns straight to songs`);
  }
}

{ // Only forward confirmations are choices, including the owner skipped by an own-dance song.
  const { analytics } = await import('../../src/services/analytics.js');
  const original = analytics.pick;
  try {
    for (const first of ['songs', 'figures']) for (const song of [medleySong, bouSong]) {
      const log = [];
      analytics.pick = (what, id, step) => log.push([what, id, step]);
      const { api, root, events, $, clickBody } = createHarness();
      if (first === 'songs') $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': first }) });
      for (let i = 0; i < 3; i++) {
        const view = root.getAttribute('data-step');
        if (view === 'figures' && api.figure !== BOU) clickBody({ 'data-fig-id': BOU.id });
        if (view === 'songs' && api.song !== song) clickBody({ 'data-song-id': song.id });
        $('hs-pri').click();
        if (view === 'level') break;
      }
      const id = song === medleySong ? 'medley-nadalenc' : 'bou';
      const choices = [['song', id, 'chosen'], ['figure', BOU.id, 'chosen']];
      if (first === 'figures') choices.reverse();
      choices.push(['difficulty', events.plays[0].level, 'chosen']);
      $('hs-sec').click();
      assert.deepEqual(log.filter(x => x[2] === 'chosen'), choices, `${first} first, ${id}, including Back`);
      for (const [kind, value] of choices) {
        const index = step => log.findIndex(([k, v, s]) => k === kind && value === v && s === step);
        assert(index('viewed') >= 0 && index('viewed') < index('chosen'), `${kind} ${value} viewed before confirmation`);
      }
      log.length = 0;
      api.visible(false); api.visible(true, true);
      assert.deepEqual(log, [], 'no rehearsal visits');
    }
    const picks = [];
    analytics.pick = (...p) => picks.push(p);
    const { $, clickBody } = createHarness();
    $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'figures' }) });
    $('hs-pri').click();
    clickBody({ 'data-locked-song': DRAC.id });
    $('hs-compat-modal').fire('click', { target: makeTarget({ 'data-compat-use-song': DRAC.id }) });
    $('hs-pri').click();
    assert.deepEqual(picks.filter(([what, id]) => what === 'figure' && id === DRAC.id).map(p => p[2]), ['viewed', 'chosen']);
    assert.deepEqual(picks.filter(([what, , step]) => what === 'song' && step === 'chosen'), [['song', 'drac', 'chosen']]);
  } finally { analytics.pick = original; }
}

{ // Medley Nadalenc (figureId === null): requires choosing a figure (step 1 -> 2 -> 3), back returns 3 -> 2 -> 1.
  const { api, root, win, store, events, $, clickBody, clickTop } = createHarness();
  $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'songs' }) });

  clickBody({ 'data-song-id': 'medley-nadalenc' });
  assert.equal(api.song.id, 'medley-nadalenc');
  assert.equal(root.getAttribute('data-step'), 'songs');
  assert(!$('hs-body').innerHTML.includes('data-watch-song="medley-nadalenc"'), 'medley row has no "Mira el ball"');

  // Advance from step 1 -> step 2 (must choose a figure).
  $('hs-pri').click();
  assert.equal(root.getAttribute('data-step'), 'figures', 'Medley advances to step 2 (figures), not level');

  // Pick Drac as dancer, then advance to step 3 (level).
  clickBody({ 'data-fig-id': DRAC.id });
  assert.equal(api.figure.id, DRAC.id);
  assert.equal(root.getAttribute('data-step'), 'figures', 'first click on another figure selects it');
  $('hs-pri').click();
  assert.equal(root.getAttribute('data-step'), 'level', 'step 2 advances to step 3 (level)');
  assert.equal(api.song.id, 'medley-nadalenc', 'song stays Medley Nadalenc');
  assert.equal(api.figure.id, DRAC.id, 'chosen figure (Drac) is preserved on step 3');
  assert($('hs-top').innerHTML.includes('data-goto="figures"'), 'Medley step 3 summary bar lets the player change figure');

  // Back from step 3 -> step 2 (figures), NOT step 1.
  $('hs-sec').click();
  assert.equal(root.getAttribute('data-step'), 'figures', 'Back from Medley level returns to figures (step 2)');

  // Back from step 2 -> step 1 (songs).
  win.keydown('Escape');
  assert.equal(root.getAttribute('data-step'), 'songs', 'Escape from figures returns to songs (step 1)');

  // Walk 1 -> 2 -> 3 again, test summary-bar goto="figures" and goto="songs", and onPlay payload.
  $('hs-pri').click(); // 1 -> 2
  assert.equal(root.getAttribute('data-step'), 'figures');
  clickBody({ 'data-fig-id': BOU.id }); // select Bou
  clickBody({ 'data-fig-id': BOU.id }); // second click on active figure -> step 3
  assert.equal(root.getAttribute('data-step'), 'level');
  assert.equal(api.figure.id, BOU.id);

  clickTop({ 'data-goto': 'figures' });
  assert.equal(root.getAttribute('data-step'), 'figures', 'summary bar "Canvia" figure jumps back to step 2');
  $('hs-pri').click(); // 2 -> 3
  clickBody({ 'data-level': '2' }); // pick Festiu (2)
  $('hs-pri').click(); // A BALLAR!
  assert.deepEqual(events.plays.at(-1), { level: 2, figure: BOU.id, song: 'medley-nadalenc' }, 'onPlay receives chosen level, figure and Medley song');
  assert.equal(rememberedLevel(store, 'medley-nadalenc'), 2, 'chosen difficulty is remembered per song id');

  clickTop({ 'data-goto': 'songs' });
  assert.equal(root.getAttribute('data-step'), 'songs', 'summary bar "Canvia" song jumps back to step 1');

  // Saving a record for Aligot does not crash repaint.
  saveSongRecord(store, medleySong, 2, 90, 50000, 60);
  clickBody({ 'data-song-id': MULASSA.id });
}

{ // Back from a run: the first step of the tab the player chose, the picks kept; the splash's rehearsal keeps ?step=level.
  const { api, root, $, clickBody } = createHarness();
  $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'songs' }) });
  clickBody({ 'data-song-id': DRAC.id });
  $('hs-pri').click();
  assert.equal(root.getAttribute('data-step'), 'level');
  api.visible(false); api.visible(true);
  assert.equal(root.getAttribute('data-step'), 'songs', 'a run left from the levels comes back to the song list');
  assert.equal(api.song.id, DRAC.id, 'the played song stays picked');
  $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'figures' }) });
  $('hs-pri').click();
  assert.equal(root.getAttribute('data-step'), 'songs', 'figure tab: step 2 is the song list');
  api.visible(false); api.visible(true);
  assert.equal(root.getAttribute('data-step'), 'figures', 'the figure tab comes back on its own first step');
  const rehearsed = createHarness();
  rehearsed.$('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'songs' }) });
  rehearsed.clickBody({ 'data-song-id': DRAC.id });
  rehearsed.$('hs-pri').click();
  rehearsed.api.visible(true, true); rehearsed.api.visible(false); rehearsed.api.visible(true);
  assert.equal(rehearsed.root.getAttribute('data-step'), 'level', 'the rehearsal paint under the page cover does not reset the step');
}

{ // The rehearsal under the page cover: every screen painted once, nothing told to the host, the home left as it was.
  const seen = [], state = ['figures', 3], gal = [];
  const r = createHomeRehearsal({ rehearse: on => gal.push(on) }, { at: () => [...state], go: (...to) => { state.splice(0, 2, ...to); }, paint: () => seen.push(state.join()) });
  r.end(); assert.deepEqual(gal, [], 'nothing to undo before it');
  let t = 0; rehearseSelect(t, true, true);
  while (selectRehearsing()) { r.frame(); r.frame(); rehearseSelect(t += 1000, true, true); }
  r.end();
  assert.deepEqual(seen, ['songs,1', 'figures,1', 'figures,1', 'figures,2', 'figures,3'], 'each screen painted once');
  assert.deepEqual(gal, [false, false, true, false, false, false], 'the gallery shown on its own turn only, and closed after');
  assert.deepEqual(state, ['figures', 3], 'back where it was');
  // No key reaches the screens under the cover.
  const { api, win, $ } = createHarness();
  api.visible(false); api.visible(true, true);
  assert.equal($('hs-body').className, 'hs-body hs-lvls', 'it ends on the levels');
  assert.equal(win.keydown('ArrowDown'), false, 'an arrow under the cover picks nothing');
  // Six or more stroked icons flip the home's layer to MSAA unless one paint in it has no antialiasing (docs/agents/reference/dom-costs.md)
  assert.match(readFileSync(new URL('../../src/styles/home-select.css', import.meta.url), 'utf8'), /\.hs-board \.hs-hd svg \{[^}]*shape-rendering: crispEdges/);
  assert.match(readFileSync(new URL('../../src/styles/home-select.css', import.meta.url), 'utf8'), /--tiles: url\([^;]*shape-rendering='crispEdges'/, 'the figures\' floor too');
}

{ // Another figure chosen: the mark moves between the rows already there, and the list is not written again.
  const { $, clickBody, api } = createHarness();
  const row = (id, on) => { const el = new El(); el.setAttribute('data-fig-id', id); if (on) el.classList.toggle('on', true); return el; };
  $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'figures' }) });
  const body = $('hs-body'), rows = [row(MULASSA.id, true), row(DRAC.id)], before = body.innerHTML;
  body.querySelectorAll = q => (q === '[data-fig-id]' ? rows : []);
  body.querySelector = q => (q === '.hs-fig-row.on' ? rows.find(r => r.classList.contains('on')) : null);
  clickBody({ 'data-fig-id': DRAC.id });
  assert.equal(api.figure.id, DRAC.id);
  assert.equal(body.innerHTML, before, 'the rows stay');
  assert.deepEqual(rows.map(r => [r.classList.contains('on'), r.getAttribute('aria-selected'), r.tabIndex]), [[false, 'false', -1], [true, 'true', 0]]);
}

// ------------------------------------------------------------------ regression coverage (items 3-11)
{ // Item 6: ?figura=drac opens on Drac and its own song, not overwritten to Mulassa.
  const { api } = createHarness({ firstFigure: DRAC.id });
  assert.equal(api.figure.id, DRAC.id, 'firstFigure=drac stays on Drac');
  assert.equal(api.song.id, DRAC.id, 'firstFigure=drac starts on Drac song');
}

{ // The gallery keeps its rehearsed cards and their hearts, even while filtering by town.
  let drac = 2;
  const { $, clickBody } = createHarness({ firstFigure: MULASSA.id, hearts: { count: id => (id === DRAC.id ? drac : 0), mine: () => false, tap() {} } });
  const list = $('hs-m-list'), open = () => clickBody({}, { '[data-open-all-figs]': new El() });
  open();
  const andratx = FIGURES.find(f => f.town === 'andratx');
  const live = new El(), pending = new El(), prompt = new El(), span = new El(), box = new El();
  const cards = [MULASSA, DRAC, andratx].map(f => {
    const el = new El();
    el.setAttribute('data-modal-fig', f.id);
    el.dataset.figTown = f.town;
    return el;
  });
  live.append(cards[0], cards[1]);
  pending.append(cards[2]);
  cards[1].querySelector = q => (q === '.hs-m-heart' ? box : null);
  box.querySelector = () => span;
  list.querySelector = q => q === '.hs-m-invite-bar > span' ? prompt : null;
  list.querySelectorAll = q => q.includes('grid') ? [live, pending] : cards;
  const close = () => $('hs-modal').fire('click', { target: makeTarget({ 'data-close-modal': '' }) });
  close(); list.innerHTML = 'kept'; drac = 5; open();
  assert.equal(list.innerHTML, 'kept', 'the same cards');
  assert.equal(span.textContent, '5', 'with the hearts that came meanwhile');
  assert(cards[0].classList.contains('on') && !cards[1].classList.contains('on'), 'the chosen figure marked');
  const choose = id => $('hs-modal').fire('click', { target: makeTarget({ 'data-town-opt': id }) });
  choose(DRAC.town);
  assert.deepEqual(cards.map(c => c.classList.contains('hs-m-off')), [false, false, true]);
  assert(cards.every(c => !c.hidden), 'the filter never writes `hidden` on a card: Safari re-checks every :has([hidden]) rule per write');
  assert(pending.hidden && !live.hidden);
  choose(andratx.town);
  assert(live.hidden && !pending.hidden && pending.hasAttribute('data-single'));
  assert.deepEqual(cards.map(c => c.classList.contains('hs-m-off')), [true, true, false]);
  assert.match(prompt.textContent, /d[’']Andratx/);
  assert.equal(list.innerHTML, 'kept');
  assert.equal($('hs-m-town-btn').focused, 2, 'return to the town button after each selection');
  close(); open();
  assert.equal(list.innerHTML, 'kept');
  assert(!live.hidden && !pending.hidden && cards.every(c => !c.classList.contains('hs-m-off')), 'opening again brings every town back');
  assert(!prompt.textContent.includes('Andratx'));
}

{ // A song the chosen figure cannot dance: its notice is a modal dialog (focus stays in it), counted as an open sheet, closed by Escape.
  const { api, doc, win, clickBody } = createHarness();
  const notice = doc.body.children.find(c => c.id === 'hs-compat-modal');
  assert.equal(notice.tagName, 'DIALOG');
  clickBody({ 'data-locked-song': DRAC.id });
  assert(notice.open && api.sheetOpen);
  win.keydown('Escape');
  assert(!notice.open && !api.sheetOpen, 'Escape closes it');
}
for (const [key, choice] of [['Enter', 'data-compat-use-song'], [' ', 'data-compat-alt-song']]) {
  const { api, root, doc, win, clickBody, $ } = createHarness({ keyboard: () => true });
  $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'figures' }) });
  $('hs-pri').click();
  const locked = new El('locked', 'div', doc), selected = new El('active', 'div', doc);
  locked.matches = sel => sel === '[data-locked-song]';
  locked.click = () => clickBody({ 'data-locked-song': DRAC.id });
  root.append(locked);
  locked.focus();
  assert(win.keydown(key, { repeat: true }) && !api.sheetOpen, 'holding the key cannot reopen a sheet');
  assert(win.keydown(key) && api.sheetOpen, 'the focused locked song opens its notice');
  $('hs-body').querySelector = q => q === '.hs-song.on' ? selected : null;
  const own = choice === 'data-compat-use-song';
  $('hs-compat-modal').fire('click', { target: makeTarget({ [choice]: own ? DRAC.id : medleySong.id }) });
  assert.equal(api.song.id, own ? DRAC.id : medleySong.id);
  assert.equal(api.figure.id, own ? DRAC.id : 'gegant-campanar-valls');
  assert(!api.sheetOpen && doc.activeElement === selected, 'the chosen song gets focus after the rows move');
}
for (const native of [true, false]) {
  const { api, doc, win, $, clickBody } = createHarness({ keyboard: () => true });
  const opener = new El('all', 'button', doc);
  clickBody({}, { '[data-open-all-figs]': opener });
  const modal = $('hs-modal'), town = $('hs-m-town-btn');
  modal.fire('click', { target: makeTarget({}, { '#hs-m-town-btn': town }) });
  assert.equal(town.getAttribute('aria-expanded'), 'true');
  const escape = () => native ? modal.fire('cancel', {}) : win.keydown('Escape');
  escape();
  assert(api.sheetOpen && modal.open && $('hs-m-town-pop').hidden, 'the first Escape only dismisses towns');
  assert.equal(doc.activeElement, town);
  assert(win.keydown('Escape', { repeat: true }) && modal.open);
  escape();
  assert(!api.sheetOpen && !modal.open, 'the second Escape closes the gallery');
  assert.equal(doc.activeElement, opener);
}
{ // Item 4: modal exposes sheetOpen, Escape closes even when busy() reads sheetOpen, and focus restores to opener.
  let apiRef = null;
  let kbd = false;
  const { api, doc, win, $, clickBody } = createHarness({ busy: () => Boolean(apiRef?.sheetOpen), keyboard: () => kbd });
  apiRef = api;
  const opener = new El('opener', 'button', doc);
  doc.activeElement = opener;
  assert.equal(api.sheetOpen, false);
  clickBody({ 'data-open-all-figs': '' }, { '[data-open-all-figs]': opener });
  assert.equal(api.sheetOpen, true, 'sheetOpen is true while modal is open');
  assert.equal($('hs-modal').open, true, 'native dialog showModal() opened');
  kbd = true; // Escape is keyboard use; a tap would leave focus alone (no ring on touch)
  win.keydown('Escape');
  assert.equal(api.sheetOpen, false, 'Escape closes modal even though busy() returns true via sheetOpen');
  assert.equal($('hs-modal').open, false, 'dialog closed');
  assert.equal(opener.focused, 1, 'focus restored to modal opener');
}

{ // Item 5: step 2 arrow cycling, Enter repeat ignored, Space acts like click on rows.
  const { api, root, doc, win, events, $, clickBody } = createHarness();
  $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'songs' }) });
  clickBody({ 'data-song-id': 'medley-nadalenc' });
  $('hs-pri').click(); // -> step 2 (figures)
  assert.equal(root.getAttribute('data-step'), 'figures');
  const firstId = api.figure.id;
  win.keydown('ArrowDown');
  assert.notEqual(api.figure.id, firstId, 'ArrowDown cycles live figures on step 2');
  win.keydown('ArrowUp');
  assert.equal(api.figure.id, firstId, 'ArrowUp cycles back on step 2');

  // Repeat Enter on a row must not advance or start play.
  const row = new El('row', 'div', doc);
  row.matches = sel => sel.includes('[data-fig-id]');
  root.children.push(row);
  doc.activeElement = row;
  win.keydown('Enter', { repeat: true });
  assert.equal(root.getAttribute('data-step'), 'figures', 'repeated Enter ignored');

  // Space on a row clicks it.
  let rowClicks = 0;
  row.click = () => { rowClicks++; };
  win.keydown(' ');
  assert.equal(rowClicks, 1, 'Space on row acts like a click');
  assert.equal(events.plays.length, 0);
}

{ // Item 7: api.show(id) stops preview, switches song + rememberedLevel, lands on step 1 for own-dance songs.
  const { api, root, store, events, $, clickBody } = createHarness();
  $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'songs' }) });
  rememberLevel(store, DRAC.id, 2);
  clickBody({ 'data-song-id': 'medley-nadalenc' });
  $('hs-pri').click(); // step 2
  api.show(DRAC.id);
  assert.equal(api.song.id, DRAC.id, 'show(drac) switches to Drac song');
  assert.equal(api.figure.id, DRAC.id, 'show(drac) selects Drac');
  assert.equal(root.getAttribute('data-step'), 'songs', 'show(drac) lands on step 1 for own-dance song');
  $('hs-pri').click(); // -> step 3
  $('hs-pri').click(); // play
  assert.equal(events.plays.at(-1).level, 2, 'show(drac) loaded rememberedLevel for Drac');
}

{ // Item 8: preview audio unmutes via onSound, releases buffers via radioKeep, restores menu loop on onEnd, stops on mute.
  const prevChip = G.chip;
  const calls = { radio: [], keep: [], onSound: 0, onChange: 0 };
  let lastOnEnd = null;
  setMenuSound(false);
  const chip = {
    radioLoad: async () => ({ duration: 30 }),
    radio(buf, opts) { calls.radio.push(buf); lastOnEnd = opts?.onEnd ?? null; this.radioSrc = buf ? {} : null; },
    radioKeep(urls) { calls.keep.push(urls); },
  };
  setChip(chip);
  const docL = {}, winL = {};
  const doc = { hidden: false, hasFocus: () => true, addEventListener: (t, fn) => { docL[t] = fn; } };
  const win = { addEventListener: (t, fn) => { winL[t] = fn; } };
  const preview = createSongPreview({
    doc, win,
    isActive: () => true,
    onSwitchSong() {},
    onChange: () => { calls.onChange++; },
    onSound: () => { calls.onSound++; },
  });
  preview.toggle(dracSong);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(preview.songId, dracSong.id);
  assert.equal(calls.onSound, 1, 'preview unmutes and notifies onSound');
  assert.deepEqual(calls.keep.at(-1), [dracSong.data.audio], 'radioKeep retains only active preview');
  lastOnEnd();
  assert.equal(preview.songId, null, 'natural end clears songId');
  assert.equal(stateMod.menuMusic, false, 'the end puts back the menu silence the player had chosen');
  assert.equal(calls.onSound, 2, 'and repaints the speaker');
  assert.deepEqual(calls.keep.at(-1), [], 'natural end releases preview buffers');

  setMenuSound(true);
  const play = async () => { preview.toggle(dracSong); await new Promise(r => setTimeout(r, 0)); assert.equal(preview.songId, dracSong.id); };
  await play();
  chip.radioSrc = null; // the sync sheet's menu(false) silences the radio behind the preview's back
  assert.equal(preview.songId, null, 'a silenced radio is not shown as playing');
  await play(); // so one tap plays again, not a silent stop
  doc.hidden = true; docL.visibilitychange();
  assert.equal(preview.songId, null, 'a hidden page stops the preview: iOS would resume it at the next tap');
  assert.equal(calls.radio.at(-1), null, 'with the menu music on, the stop brings the loop back via chip.radio(null)');
  doc.hidden = false;
  await play();
  doc.hasFocus = () => false; winL.blur();
  assert.equal(preview.songId, null, 'an unfocused window stops it too');
  doc.hasFocus = () => true;
  setMenuSound(false);
  await play();
  chip.radioSrc = null; // muted, and the radio silenced elsewhere: the silence still comes back
  assert.equal(preview.songId, null);
  assert.equal(stateMod.menuMusic, false, 'a preview cut from outside puts back the muted menu too');
  await play(); // muted again: the preview switched the music on
  const theirs = {}; chip.radioSrc = theirs; // free play's radio took the slot (Fes un tomb from the help)
  const radios = calls.radio.length, keeps = calls.keep.length;
  doc.hasFocus = () => false; winL.blur(); doc.hasFocus = () => true;
  assert.equal(preview.songId, null, 'the preview lets go of a radio it no longer owns');
  assert.equal(chip.radioSrc, theirs, 'and leaves the other song playing');
  assert.equal(calls.radio.length, radios, 'no radio(null) over it');
  assert.equal(calls.keep.length, keeps, 'nor its buffers dropped');
  assert.equal(stateMod.menuMusic, true, 'nor the music muted under it');
  setChip(prevChip ?? null);
}

{ // Item 9: paintHearts updates heart button in place without replacing bodyEl.innerHTML.
  let count = 3, mine = false;
  const { api, $ } = createHarness({
    hearts: { count: () => count, mine: () => mine, tap() {} },
  });
  const span = new El('', 'span');
  const heartBtn = new El('', 'button');
  heartBtn.dataset.heartId = DRAC.id;
  heartBtn.querySelector = () => span;
  const bodyEl = $('hs-body');
  const htmlBefore = bodyEl.innerHTML;
  bodyEl.querySelectorAll = sel => (sel === '[data-heart-id]' ? [heartBtn] : []);
  count = 4; mine = true;
  api.paintHearts();
  assert.equal(bodyEl.innerHTML, htmlBefore, 'paintHearts does not replace bodyEl.innerHTML');
  assert.equal(heartBtn.getAttribute('aria-pressed'), 'true');
  assert.equal(span.textContent, '4');
}

{ // Item 10: failed/null standing() replaces skeleton with loadFailed message.
  const { $, clickBody } = createHarness({ ranked: true, standing: () => Promise.resolve(null) });
  $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'songs' }) });
  clickBody({ 'data-song-id': MULASSA.id });
  await new Promise(r => setTimeout(r, 0));
  assert(!$('hs-body').innerHTML.includes('hs-sk'), 'failed standing does not leave skeleton forever');
  assert($('hs-body').innerHTML.includes(tr('ui.standings.loadFailed')), 'shows standings loadFailed message');
}

{ // Item 11: taps inside .hs-open do not advance step, while [data-open-board] still opens board.
  const { root, events, $, clickBody } = createHarness({ ranked: true });
  $('hs-step-hd').fire('click', { target: makeTarget({ 'data-start-by': 'songs' }) });
  assert.equal(root.getAttribute('data-step'), 'songs');
  clickBody({ 'data-song-id': medleySong.id });
  clickBody({ 'data-open-board': '' }, { '.hs-open': {} });
  assert.deepEqual(events.boards, [medleySong.id]);
  clickBody({ 'data-song-id': MULASSA.id });
  clickBody({ 'data-song-id': MULASSA.id }, { '.hs-open': {} });
  assert.equal(root.getAttribute('data-step'), 'songs', 'tap inside .hs-open does not advance step');
  clickBody({ 'data-open-board': '' }, { '.hs-open': {} });
  assert.deepEqual(events.boards, [medleySong.id, MULASSA.id], 'each song opens its own board');
}

{ // From 1 Jan 2027 00:00 Europe/Madrid: opens on songs (Cançó first), Medley closed, rollover on return from a run flips once.
  const pre = createHarness();
  assert.equal(pre.root.getAttribute('data-step'), 'figures', 'before midnight: starts on figures');
  pre.api.visible(false); // player enters a run just before midnight
  Date.now = () => Date.parse('2027-01-02T12:00:00+01:00');
  pre.api.visible(true); // returns after midnight
  assert.equal(pre.root.getAttribute('data-step'), 'songs', 'returning after midnight flips to songs once');
  const post = createHarness();
  assert.equal(post.root.getAttribute('data-step'), 'songs', 'after midnight: opens on songs');
  const hd = post.$('hs-step-hd').innerHTML;
  assert(hd.indexOf('data-start-by="songs"') < hd.indexOf('data-start-by="figures"'), 'after midnight: Cançó tab comes first');
  assert(!post.$('hs-body').innerHTML.includes('data-song-id="medley-nadalenc"'), 'after midnight: Medley is retired');
  for (const id of ['aligot', 'bequetero', 'polca-ours', 'polca-cervesa']) {
    assert(post.$('hs-body').innerHTML.includes(`data-song-id="${id}"`), `after midnight: ${id} is open`);
  }
}

Date.now = realNow;
console.log('home selector flow, render helpers, modal, keyboard, preview, hearts and standings ok');
