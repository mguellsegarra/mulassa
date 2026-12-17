// The tracker (packages/plassa/src/analytics.js): it sends after page_open, at a run's start and end and on hide, never inside
// the call or per track(); one page_hide per hide, seq runs across pages, an urgent event is written down, a failed send waits (capped), and dev hosts and tests never send.
import assert from 'node:assert/strict';
import { createAnalytics, analytics } from '../../src/services/analytics.js';
import { visitChannel } from '../../src/services/errors.js';
import { reportAccount } from '../../src/services/account-report.js';
import { sessionToken } from '../../src/services/supabase-client.js';

assert.equal(analytics.on, false, 'tests never send');
analytics.start({ page: 'pop' }); analytics.runStart({}); analytics.runEnd({}); analytics.flush();
for (const hostname of ['localhost', '192.168.1.20', 'mac.local']) assert.equal(visitChannel({ hostname }), null, `${hostname}: off`);
assert.equal(visitChannel({ hostname: 'mulassa.cat', webdriver: true }), null);
assert.equal(visitChannel({ hostname: 'mulassa.cat', search: '?autoplay' }), null);
assert.equal(visitChannel({ hostname: 'mulassa.cat' }), 'production');
assert.equal(visitChannel({ hostname: 'beta.mulassa.cat' }), 'beta');

const kvOf = (m = new Map()) => ({ m, get: k => m.get(k) ?? null, set: (k, v) => m.set(k, String(v)), remove: k => m.delete(k) });
let time = 1e9, ids = 0;
const settle = () => new Promise(r => setTimeout(r)); // a refused send is kept once its promise rejects
function page({ kv, tab = kvOf(), search = '', beacon = () => true, online = true }) {
  const h = {}, sent = [], timers = [], listen = (t, f) => { h[t] = f; };
  const document = { visibilityState: 'visible', referrer: '', addEventListener: listen };
  const win = { document, location: { search, origin: 'https://mulassa.cat' }, addEventListener: listen, setTimeout: f => timers.push(f),
    crypto: { randomUUID: () => `id-${++ids}` }, sessionStorage: { getItem: tab.get, setItem: tab.set },
    navigator: { onLine: online, userAgent: 'UA' },
    // keepalive fetch, never a beacon (blockers drop third-party beacons by type); a refusal arrives as a rejection
    fetch: (url, init) => { assert.equal(init.keepalive, true); const ok = beacon(); if (!ok) return Promise.reject(new TypeError('blocked')); sent.push(JSON.parse(init.body)); return Promise.resolve({ status: 204 }); } };
  const api = createAnalytics({ on: true, win, url: 'u', build: 'b', kv, language: () => 'ca', now: () => time });
  return { api, win, sent, kv, tab,
    idle() { while (timers.length) timers.shift()(); },
    hide() { document.visibilityState = 'hidden'; h.visibilitychange(); h.pagehide(); },
    show() { document.visibilityState = 'visible'; h.visibilitychange(); },
    events: () => sent.flatMap(b => b.events) };
}

{ // sent after page_open, at a run's start and end, in an idle moment; never per track()
  const p = page({ kv: kvOf() }), names = () => p.sent.map(b => b.events.map(e => e.n));
  p.api.start({ page: 'pop', context: () => ({ gl: 'Mali' }) });
  assert.equal(p.sent.length, 0, 'not inside start');
  p.idle();
  assert.deepEqual(names(), [['page_open']]);
  assert.deepEqual([p.sent[0].dev.ua, p.sent[0].dev.gl], ['UA', 'Mali'], 'the first batch has the device facts');
  p.api.track('soon_tap'); p.idle();
  assert.equal(p.sent.length, 1, 'track() alone sends nothing');
  p.api.runStart({ game: 'pop', level: '1', p: { song: 'mulassa' } });
  assert.equal(p.sent.length, 1, 'not inside the start tap');
  p.idle();
  assert.deepEqual(names()[1], ['soon_tap', 'run_start'], 'with whatever was queued');
  const { seq, t, ...start } = p.sent[1].events[1];
  assert.deepEqual(start, { n: 'run_start', game: 'pop', level: '1', p: { song: 'mulassa' } });
  p.api.runEnd({ result: 'quit' }); p.idle();
  assert.deepEqual(names()[2], ['run_end']);
  assert.equal(p.sent[2].dev, undefined, 'device facts once a page');
  p.api.runStart({ game: 'tap' }); p.api.runStart(null); p.idle(); // the demo
  assert.equal(p.sent.length, 3, 'a run forgotten at once says nothing');
}
{ // selector picks: one 'viewed' per option and visit, every 'chosen'
  const p = page({ kv: kvOf() });
  p.api.start({ page: 'tap' });
  p.api.visit();
  for (const id of ['a', 'b', 'a', 'a']) p.api.pick('figure', id, 'viewed');
  p.api.pick('difficulty', 1, 'viewed');
  p.api.pick('figure', 'a', 'chosen'); p.api.pick('figure', 'a', 'chosen');
  p.api.visit(); p.api.pick('figure', 'a', 'viewed');
  p.hide();
  assert.deepEqual(p.events().filter(e => e.n === 'pick').map(e => `${e.p.what} ${e.p.id} ${e.p.step}`),
    ['figure a viewed', 'figure b viewed', 'difficulty 1 viewed', 'figure a chosen', 'figure a chosen', 'figure a viewed']);
}
{ // page_hide once; engaged time and the open run
  const kv = kvOf(), p = page({ kv });
  p.api.start({ page: 'pop', context: () => ({ gl: 'Mali' }) });
  p.api.runStart({ game: 'pop', level: '1', p: { song: 'mulassa' } });
  time += 5000;
  p.hide(); // before any idle moment
  assert.equal(p.sent.length, 1, 'one batch, though both events fired');
  const [b] = p.sent;
  assert.deepEqual(b.events.map(e => [e.seq, e.n]), [[1, 'page_open'], [2, 'run_start'], [3, 'page_hide']]);
  assert.deepEqual(b.events[2].p, { active_ms: 5000, run_game: 'pop', run_level: '1', run_ms: 5000 });
  assert.equal(b.events[0].p.first, true);
  assert.equal(p.win.__mulassaSid, b.session, 'crash reports can name the session');
  p.show(); time += 1000;
  p.api.runEnd({ result: 'drac', score: 9, p: { record: true } });
  p.api.runEnd({ result: 'quit' });
  p.hide();
  const end = p.events().filter(e => e.n === 'run_end');
  assert.equal(end.length, 1, 'a run ends once');
  assert.deepEqual([end[0].ms, end[0].level, end[0].p], [6000, '1', { song: 'mulassa', record: true, try: 1, row: 1, fails: 0, first: true, first_ms: 6000 }]);
  assert.equal(p.events().at(-1).p.active_ms, 1000, 'each page_hide adds only its own time');

  // the next page of the tab goes on with the session and its seq; 30 idle minutes start another
  const next = page({ kv, tab: p.tab });
  next.api.start({ page: 'jocs' }); next.hide();
  assert.equal(next.sent[0].session, b.session); assert.equal(next.sent[0].install, b.install);
  assert.equal(next.events()[0].seq, p.events().at(-1).seq + 1);
  assert(!('token' in next.sent[0]) && !('signed_out' in next.sent[0]), 'a page that knows no session says nothing about it');
  assert.equal(next.events()[0].p.first, false);
  time += 31 * 60e3; next.show(); next.api.track('soon_tap'); next.hide();
  assert.notEqual(next.sent.at(-1).session, b.session); assert.equal(next.events().find(e => e.n === 'soon_tap').seq, 1);
}
{ // time with the page hidden is not played time; a hidden page's second event adds nothing
  const p = page({ kv: kvOf() });
  p.api.start({ page: 'memory' });
  p.api.runStart({ game: 'memory', level: 'm1' });
  time += 2000; p.hide(); time += 600e3; p.show(); time += 3000; p.hide(); time += 1000; p.show(); time += 500; p.hide();
  assert.deepEqual(p.events().filter(e => e.n === 'page_hide').map(e => e.p.run_ms), [2000, 5000, 5500]);
  time += 9000;
  p.api.runEnd({ result: 'quit' }); p.show(); p.hide(); // ended while hidden
  assert.equal(p.events().find(e => e.n === 'run_end').ms, 5500);
  p.show(); p.api.runStart({ game: 'memory', level: 'm1' }); time += 700; p.api.runEnd({ result: 'quit' }); p.hide();
  assert.equal(p.events().filter(e => e.n === 'run_end').at(-1).ms, 700, 'the next run starts from nothing');
}
{ // attempts: tries and the first success per level and install, runs in a row and failures before; the demo counts nothing
  const kv = kvOf(), p = page({ kv });
  p.api.start({ page: 'tap' });
  const play = (level, result, ms, extra, on = p) => {
    on.api.runStart({ game: 'tap', level }); on.api.runEnd({ result, ms, p: extra }); on.hide(); on.show();
    const { try: tries, row, fails, first, first_ms } = on.events().filter(e => e.n === 'run_end').at(-1).p;
    return [tries, row, fails, first, first_ms];
  };
  assert.deepEqual(play('a', 'fail', 100), [1, 1, 0, undefined, undefined]);
  assert.deepEqual(play('a', 'quit', 50), [2, 2, 1, undefined, undefined]);
  p.api.runStart({ game: 'tap', level: 'a' }); p.api.runStart(null);
  assert.deepEqual(play('a', 'clear', 200), [3, 3, 2, true, 350]);
  assert.deepEqual(play('a', 'clear', 200), [4, 4, 0, undefined, undefined], 'the first clear is said once');
  assert.deepEqual(play('b', 'drac', 10, { record: true }), [1, 1, 0, true, 10], 'a record is a success; another level starts its own row');
  assert.deepEqual(play('a', 'fail', 10), [5, 1, 0, undefined, undefined]);
  const next = page({ kv });
  next.api.start({ page: 'tap' });
  assert.deepEqual(play('a', 'clear', 10, undefined, next), [6, 1, 0, undefined, undefined], 'tries outlive the page; the row does not');
  kv.set('analytics-tries', '{oops');
  assert.deepEqual(play('a', 'fail', 10, undefined, next).slice(0, 1), [1], 'a broken store counts again');
}
{ // detail: carried on run_end, dropped alone when oversized; a batch is cut before the function's 32 KB
  const p = page({ kv: kvOf(), online: false });
  p.api.start({ page: 'tap' });
  p.api.runStart({ game: 'tap' }); p.api.runEnd({ result: 'clear', d: { at: 3, pj: [1, 2] } });
  p.api.runStart({ game: 'tap' }); p.api.runEnd({ result: 'quit', d: { pj: 'x'.repeat(1500) } });
  p.hide();
  const ends = JSON.parse(p.kv.get('analytics-queue')).flatMap(b => b.events).filter(e => e.n === 'run_end');
  assert.deepEqual(ends.map(e => [e.result, e.d]), [['clear', { at: 3, pj: [1, 2] }], ['quit', undefined]]);
  const q = page({ kv: kvOf() });
  q.api.start({ page: 'tap' });
  const big = { pj: Array(64).fill(1234567), pm: Array(64).fill(1234567), tn: Array(40).fill(1234567) };
  for (let i = 0; i < 40; i++) { q.api.runStart({ game: 'tap' }); q.api.runEnd({ result: 'fail', d: big }); }
  q.hide();
  assert(q.sent.length > 2, `cut by size (${q.sent.length} batches)`);
  for (const b of q.sent) assert(JSON.stringify(b.events).length <= 12 * 1024 + 100, `${JSON.stringify(b.events).length} bytes`);
  assert.equal(q.events().filter(e => e.n === 'run_end').length, 40, 'nothing lost in the cut');
}
{ // urgent: written down at once, sent once
  const p = page({ kv: kvOf(), search: '?internal=1' });
  p.api.start({ page: 'jocs' });
  p.api.track('game_pick', { game: 'pop' }, true);
  assert(p.kv.get('analytics-queue').includes('game_pick'), 'saved before the navigation');
  p.hide();
  assert.equal(p.events().filter(e => e.n === 'game_pick').length, 1);
  assert.equal(p.kv.get('analytics-queue'), null);
  assert.equal(p.sent[0].internal, true);
}
{ // refused or offline: kept for the next page, oldest dropped past the cap
  const kv = kvOf(), down = page({ kv, beacon: () => false });
  down.api.start({ page: 'lane' });
  for (let k = 0; k < 8; k++) { for (let i = 0; i < 60; i++) down.api.track('soon_tap'); down.api.flush(); await settle(); }
  const waiting = JSON.parse(kv.get('analytics-queue'));
  const count = waiting.reduce((n, b) => n + b.events.length, 0);
  assert(count > 0 && count <= 200 && kv.get('analytics-queue').length <= 32 * 1024, `capped (${count})`);
  assert.equal(waiting.at(-1).events.at(-1).seq, 481, 'the newest stay');
  const off = page({ kv: kvOf(), online: false });
  off.api.start({ page: 'tap' }); off.api.runStart({ game: 'tap' }); off.idle();
  assert.equal(off.kv.get('analytics-queue'), null, 'offline: no small batches before the page hides');
  off.hide();
  assert.equal(off.sent.length, 0); assert(off.kv.get('analytics-queue'), 'offline: kept, not handed to the beacon');
  const up = page({ kv });
  up.api.start({ page: 'jocs' }); up.hide();
  assert(up.events().length > count, 'the next page sends what waited with its own');
  assert.equal(kv.get('analytics-queue'), null);
}
{ // the session's token: only in what is sent, as it is when it leaves; never written down; no session is said as such
  const kv = kvOf();
  let token = 'secret.jwt.one', up = false;
  const p = page({ kv, beacon: () => up });
  p.api.start({ page: 'tap', context: () => ({ token, pid: 'forged' }) });
  p.api.track('game_pick', {}, true);
  p.api.flush(); await settle(); // refused: kept
  assert(kv.get('analytics-queue') && !JSON.stringify([...kv.m, ...p.tab.m]).includes('secret'), 'the token is never persisted');
  up = true; token = 'secret.jwt.two'; p.hide();
  assert(p.sent.length && p.sent.every(b => b.token === token && !b.signed_out && !('pid' in b)), 'the current token, on the waiting batch too');
  token = null; p.show(); p.api.track('soon_tap'); p.hide();
  assert.equal(p.sent.at(-1).signed_out, true); assert(!('token' in p.sent.at(-1)));
  token = undefined; p.show(); p.api.track('soon_tap'); p.hide();
  assert(!('token' in p.sent.at(-1)) && !('signed_out' in p.sent.at(-1)));

  // what a page reads: supabase-js's stored session, only while it is valid
  const stored = v => ({ getItem: k => (k === 'mulassa-leaderboard-session' ? v : null) });
  const session = JSON.stringify({ access_token: 'a.b.c', expires_at: 2000 });
  assert.equal(sessionToken(stored(session), 1999e3), 'a.b.c');
  assert.equal(sessionToken(stored(session), 2000e3), undefined, 'expired');
  assert.equal(sessionToken(stored(null)), null, 'no session');
  assert.equal(sessionToken(stored('{')), undefined);
  assert.equal(sessionToken({ getItem() { throw new Error('blocked'); } }), undefined);
}
{ // blocked storage: it still sends, marked ephemeral
  const p = page({ kv: { get: () => null, set() {}, remove() {} } });
  p.api.start({ page: 'memory' }); p.hide();
  assert.equal(p.sent[0].ephemeral, true);
}
{ // account steps from onAccount: a profile from before is no sign-up; created, confirmed, signed out, deleted
  const kv = kvOf(), steps = [];
  let who = null, tell;
  const service = { onAccount: f => { tell = f; }, ownerId: async () => who?.id ?? null, profile: async () => who && { verified: who.verified } };
  reportAccount(service, kv, { track: (n, f) => steps.push(f.result) });
  const change = async (next, type = 'changed') => { who = next; tell({ type }); await new Promise(r => setTimeout(r)); };
  await change({ id: 'a', verified: false });
  await change({ id: 'a', verified: false });
  await change({ id: 'a', verified: true });
  await change(null);
  await change({ id: 'a', verified: true }); // recovered: not a new account
  await change(null, 'gone');
  assert.deepEqual(steps, ['created', 'confirmed', 'signed_out', 'deleted']);
  const old = kvOf(new Map([['leaderboard-alias', 'Ana']]));
  reportAccount(service, old, { track: (n, f) => steps.push(f.result) });
  await change({ id: 'b', verified: false });
  assert.equal(steps.length, 4, 'a profile from before the tracker');
}
console.log('analytics: send moments, picks, batching, session, hidden time, attempts, detail, urgent save, offline queue, session token and gate ok');
