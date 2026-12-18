// Regression tests for Alchemy's ranking UI and shared ranking/ui.js:
// - Item 6: accountChanged() does not reopen/empty an open board when uid and name are unchanged.
// - Item 8: syncCustom passes owner: meState.uid to publish().
// - Item 11: formatStartDate includes year in every locale's short date format (e.g. 14/12/26 in ca).
// - Item 14: onBoardMe hides the sign-in box when me() failed (meState.uid === undefined).
// - Player card: Elements descoberts, Posició, De Valls (with crest SVG), Temps jugat (or — for untimed), Inici.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { viteLoad } from './pop-ssr.mjs';

process.env.VITE_SUPABASE_URL = 'https://test.invalid';

const els = {};
function makeEl(tag = 'div') {
  const children = [];
  let _html = '';
  const el = {
    tagName: tag.toUpperCase(),
    className: '',
    textContent: '',
    hidden: false,
    dataset: {},
    style: {},
    scrollTop: 0,
    scrollHeight: 0,
    clientHeight: 200,
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); },
    get children() { return children; },
    get firstChild() { return children[0] ?? null; },
    classList: {
      set: new Set(),
      add(...c) { c.forEach(x => this.set.add(x)); },
      remove(...c) { c.forEach(x => this.set.delete(x)); },
      toggle(c, f) { if (f == null ? !this.set.has(c) : f) this.set.add(c); else this.set.delete(c); },
    },
    animate() {},
    addEventListener() {},
    setAttribute() {},
    focus() {},
    getBoundingClientRect: () => ({ top: 0, bottom: 20, height: 20 }),
    replaceChildren(...nodes) { children.length = 0; children.push(...nodes); },
    append(...nodes) { children.push(...nodes); },
    before() {},
    remove() {},
    contains: () => false,
    closest: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  return el;
}

const mem = new Map();
Object.assign(globalThis, {
  localStorage: { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) },
  document: {
    documentElement: { lang: 'ca' },
    getElementById: id => (id === 'end-menu' ? null : (els[id] ??= makeEl())),
    createElement: tag => makeEl(tag),
    querySelector: () => null,
    activeElement: null,
    body: makeEl('body'),
    addEventListener() {},
  },
  window: { addEventListener() {}, removeEventListener() {}, innerWidth: 393, innerHeight: 852 },
  addEventListener() {},
  removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  IntersectionObserver: class { observe() {} disconnect() {} },
});

let meCalls = 0, boardCalls = 0, published = [];
globalThis.__state = {
  me: async () => { meCalls++; return { uid: 'uid-1', name: 'Ana', released: false, place: null }; },
  board: async () => { boardCalls++; return [{ alias: 'Ana', score: 50, hints: 2, play_ms: 2 * 3600e3 + 15 * 60e3, started_at: '2026-12-14', position: 1, total: 1, public_id: 'pub-1', is_self: true, released: false, verified: true, badge_id: null }]; },
  player: async () => ({ alias: 'Ana', best: 50, valls: 12, hints: 2, play_ms: 2 * 3600e3 + 15 * 60e3, started_at: '2026-12-14', position: 1, released: false, verified: true, badge_id: null }),
  publish: async body => { published.push(body); return { best: 50, found: ['foc', 'terra', 'aigua', 'vent', 'vapor'] }; },
};

const stub = `
export const me = () => globalThis.__state.me();
export const board = (...a) => globalThis.__state.board(...a);
export const player = (...a) => globalThis.__state.player(...a);
export const publish = body => globalThis.__state.publish(body);
export const keep = () => {}; export const pending = () => null; export const forget = () => {};
`;

const { load, close } = await viteLoad({
  '/src/jocs/games/alquimia/ranking.js': stub,
  './ranking.js': stub,
});
try {
const { setupAccount, formatStartDate, formatPlayTime } = await load('../alquimia/account.js');

const ca = JSON.parse(readFileSync(new URL('../../src/jocs/games/alquimia/locales/ca.json', import.meta.url), 'utf8'));
const t = (k, vars = {}) => {
  const raw = ca[k] ?? k;
  const s = typeof raw === 'object' ? (vars.count === 1 ? raw.one : raw.other) : raw;
  return String(s).replace(/\{(\w+)\}/g, (_, x) => vars[x] ?? '');
};

// Item 11: formatStartDate with year in locale's date format.
assert.equal(formatStartDate('2026-12-14', 'ca'), '14/12/26', 'ca formats as dd/mm/yy');
assert.equal(formatStartDate('2026-12-14', 'en-US'), '12/14/26', 'en-US uses locale order');
assert.equal(formatStartDate('2026-12-14', 'de'), '14.12.26', 'de uses locale separator');
assert.equal(formatStartDate(null, 'ca'), null);

// Card time formatting.
assert.equal(formatPlayTime(2 * 3600e3 + 15 * 60e3, t), '2 h 15 min');
assert.equal(formatPlayTime(45 * 60e3, t), '45 min');
assert.equal(formatPlayTime(120 * 60e3, t), '2 h');
assert.equal(formatPlayTime(null, t), '—');

// Set up Alchemy account with a stub progress log.
let syncedPayloads = [];
let shelf = null, adopted = false;
const fakeLog = {
  adoptOwner: () => adopted,
  collected: () => ['foc'],
  mergeRemote: () => ({ merged: false, found: [], added: [] }),
  pendingPayload: () => ({ v: 1, deviceId: '11111111-1111-4111-8111-111111111111', steps: [['foc', 'aigua', 'vapor']], playMs: 5000, hints: 2, timed: true, startedAt: '2026-12-14' }),
  claimOwner() {},
  unclaimOwner() {},
  markSynced(p) { syncedPayloads.push(p); },
};

const ui = setupAccount({ t, log: fakeLog, getFound: () => [], applyMerged: found => { shelf = found; } });

// Item 8: sync passes owner: meState.uid to publish.
await ui.sync();
assert.equal(published.length, 1);
assert.equal(published[0].owner, 'uid-1', 'syncCustom passes owner: meState.uid to publish');

assert.equal(shelf, null, 'same account: the shelf stays');
adopted = true;
await ui.sync();
assert.deepEqual(shelf, ['foc'], 'another account on this browser: the shelf follows its log');
adopted = false;

// Item 6: accountChanged() while board is open does NOT reopen when uid and name are unchanged.
// The first board also loads badge art through Vite. Its import can span several event-loop turns.
async function untilBoard(ready) {
  const deadline = performance.now() + 3000;
  while (!ready()) {
    assert.ok(performance.now() < deadline, `board did not settle: ${els['board-note']?.textContent}, ${boardCalls} loads`);
    await new Promise(resolve => setImmediate(resolve));
  }
}
const rendered = () => els['board-note'].hidden && els['board-list'].firstChild;
ui.openBoard();
await untilBoard(rendered);
assert.equal(boardCalls, 1, 'initial openBoard loaded board once');
assert.equal(els['board-menu'].hidden, false);

const subChildren = els['board-list'].firstChild.children[0].children[1].children[1].children;
assert.deepEqual(
  subChildren.map(c => c.className),
  ['alq-rank-hints', 'alq-rank-sep', 'alq-rank-time'],
  'board row subline shows hints and play time, not start date',
);
assert.equal(subChildren[2].textContent, '2 h 15 min', 'board row formats play_ms');

const firstRow = els['board-list'].firstChild, previousCalls = meCalls;
ui.accountChanged();
await untilBoard(() => meCalls >= previousCalls + 2); // sync, then the open board checks its owner
assert.equal(boardCalls, 1, 'same uid + name on tab focus does NOT reopen board');
assert.equal(els['board-list'].firstChild, firstRow, 'unchanged owner keeps the visible row');

// When name actually changes, accountChanged() DOES reopen the board.
globalThis.__state.me = async () => ({ uid: 'uid-1', name: 'NouNom', released: false, place: null });
ui.accountChanged();
await untilBoard(() => rendered() && els['board-list'].firstChild !== firstRow);
assert.equal(boardCalls, 2, 'changed name reopens board');

// Item 14: if me() fails (uid === undefined), #board-signin stays hidden.
globalThis.__state.me = async () => { throw new Error('offline'); };
ui.openBoard();
await untilBoard(rendered);
assert.equal(els['board-signin'].hidden, true, 'failed me() hides sign-in prompt');

// Signed out (uid === null, name === null) shows #board-signin.
globalThis.__state.me = async () => ({ uid: null, name: null, released: false, place: null });
ui.openBoard();
await untilBoard(rendered);
assert.equal(els['board-signin'].hidden, false, 'signed-out me() shows sign-in prompt');

console.log('alchemy ranking ui: ok');
} finally {
  await close();
}
