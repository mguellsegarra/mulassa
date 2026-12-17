// Gaming analytics' ingest (202612080001): only the service role writes, a batch is validated and rate limited, a retry counts
// nothing twice, a deleted profile keeps its numbers without a name, and the panel's role reads the analytics schema only.
import assert from 'node:assert/strict';
import { fixture } from '../../supabase/tests/fixture.mjs';
import { readFileSync } from 'node:fs';
import { runDetail } from '../../src/game/run-detail.js';
import { makeDanceChart } from '../../src/game/chart.js';
import { alchemyDetail } from '../../src/jocs/games/alquimia/report.js';
const { db, q, as, player, migrate, uid, at } = await fixture();
const service = () => as(null, 'service_role');
const ingest = async (batch, ip = 'ip-a', uid = null) => (await q('select public.analytics_ingest($1,$2,$3,$4) r', [JSON.stringify(batch), ip, 'ES', uid]))[0].r;
const root = async sql => { await db.exec('reset role'); return q(sql); };
const T = Date.parse('2026-10-20T10:00:00+02:00');
const batch = (events, over = {}) => ({ v: 1, install: uid(), session: uid(), page: 'pop', build: '1.6.0+abc', lang: 'ca', platform: 'web', events, ...over });
const ev = (seq, n = 'page_open', over = {}) => ({ seq, n, t: T, ...over });
const run = seq => ev(seq, 'run_end', { game: 'pop', level: '1', result: 'drac', score: 212, ms: 38500, p: { song: 'mulassa', record: true } });
try {
  await migrate();
  const ana = await player('Ana', { verified: true });
  const pid = (await root(`select public_id from leaderboard_private.profiles where alias = 'Ana'`))[0].public_id;

  for (const role of ['anon', 'authenticated']) {
    await as(ana, role);
    await assert.rejects(ingest(batch([ev(1)])), /permission denied/, `${role} cannot write`);
    await assert.rejects(q('select * from analytics.events'), /permission denied/);
  }

  await service();
  for (const bad of [null, [], {}, batch([ev(1)], { v: 2 }), batch([]), batch([ev(1)], { install: 'x' }), batch([ev(1)], { page: 'admin' }),
    batch(Array.from({ length: 101 }, (_, i) => ev(i)))]) assert.equal(await ingest(bad), 'invalid');

  const mine = batch([ev(1), run(2), ev(3, 'page_hide', { p: { active_ms: 60000 } }), ev(4, 'made_up'),
    ev(5, 'run_end', { game: 'chess', level: 'a b', result: 7, score: -1, ms: 1e12, p: { deep: { a: 1 } }, t: 1 }), ev('x')],
  { pid, nick: 'Mallory', dev: { ua: 'u'.repeat(900), w: 360, dpr: 'big', gl: 'Mali' }, internal: false });
  const forged = batch([ev(1)], { pid, nick: 'Ana' });
  assert.equal(await ingest(forged), 'ok');
  assert.deepEqual(await root(`select i.public_id, i.nick, s.public_id as s_id, s.status from analytics.installs i join analytics.sessions s using (install_id)`),
    [{ public_id: null, nick: null, s_id: null, status: 'anonymous' }], 'a pid anyone can read off a board joins nothing');
  await db.exec('delete from analytics.events; delete from analytics.active_days; delete from analytics.sessions; delete from analytics.installs');
  await service();
  assert.equal(await ingest(mine, 'ip-a', ana), 'ok', 'bad values drop the field or the event, never the batch');
  assert.equal(await ingest(mine, 'ip-a', ana), 'ok', 'a retry is accepted');
  assert.deepEqual((await root('select seq from analytics.events order by seq')).map(r => r.seq), [1, 2, 3, 5], 'once each; unknown name and bad seq dropped');
  const [odd] = await root(`select game, level, result, score, duration_ms, props, ts = now() - interval '7 days' as clamped from analytics.events where seq = 5`);
  assert.deepEqual(odd, { game: null, level: null, result: null, score: null, duration_ms: null, props: null, clamped: true });
  assert.deepEqual(await root(`select runs, play_ms::int, active_ms::int from analytics.active_days where day = '2026-10-20'`),
    [{ runs: 1, play_ms: 38500, active_ms: 60000 }], 'the retry doubled nothing');
  const [who] = await root('select nick, status, length(ua) as ua, screen_w, dpr, country from analytics.installs i, lateral (select status from analytics.sessions s where s.install_id = i.install_id) s');
  assert.deepEqual(who, { nick: 'Ana', status: 'registered', ua: 300, screen_w: 360, dpr: null, country: 'ES' }, 'the profile names itself, not the client');

  const names = ['lang_change', 'lang_suggest', 'account', 'signup_step', 'install_prompt', 'share', 'practice_done', 'watch', 'music_toggle', 'pick'];
  const later = batch([...names.map((n, i) => ev(i + 1, n, { result: 'x', level: 'create' })), ev(20, 'made_up_too')]);
  await service();
  assert.equal(await ingest(later), 'ok');
  assert.deepEqual((await root(`select name from analytics.events where session_id = '${later.session}' order by seq`)).map(r => r.name), names, 'every client event is in the closed list');
  assert.deepEqual(await root('select flow, step, sessions::int from analytics.v_signup'), [{ flow: 'create', step: 'x', sessions: 1 }]);

  // an unverified batch (launcher, expired token) keeps the install's last verified profile, whatever it claims; signed_out
  // drops it; a verified account with no profile is nobody
  await service();
  const other = await player('Berta');
  const otherPid = (await root(`select public_id from leaderboard_private.profiles where alias = 'Berta'`))[0].public_id;
  await service();
  const sign = async (over = {}, who = null) => { await ingest(batch([ev(1)], { install: mine.install, ...over }), 'ip-a', who); const r = await root(`select nick from analytics.installs where install_id = '${mine.install}'`); await service(); return r[0].nick; };
  assert.equal(await sign(), 'Ana');
  assert.equal(await sign({ pid: otherPid, nick: 'Berta' }), 'Ana', 'a claimed pid does not take over the install');
  assert.equal(await sign({ signed_out: true }), null);
  assert.equal(await sign({ pid }), null);
  assert.equal(await sign({}, uid()), null);
  assert.equal(await sign({}, other), 'Berta');
  assert.equal(await sign({}, ana), 'Ana');

  // v_picks: players who viewed and chose each option beside the runs played with it; v_levels: Pop and Lane lose on any
  // result but quit; v_sessions: one row a visit
  await db.exec('reset role; delete from analytics.events');
  await service();
  const pick = (seq, step, what = 'figure', id = 'drac-valls') => ev(seq, 'pick', { p: { what, id, step } });
  const end = (seq, game, level, result, p) => ev(seq, 'run_end', { game, level, result, ms: 1000, p });
  const looker = batch([pick(1, 'viewed'), pick(2, 'viewed'), pick(3, 'viewed', 'nonsense')], { page: 'tap' });
  const chooser = batch([pick(1, 'viewed'), pick(2, 'chosen'), end(3, 'tap', 'drac-valls/drac-v1/2', 'fail', { song: 'drac' }),
    end(4, 'tap', 'practice', 'practice', { song: 'drac' }), ev(5, 'page_hide', { p: { active_ms: 700 } })], { page: 'tap' });
  const others = batch([end(1, 'pop', '1', 'drac'), end(2, 'pop', '1', 'quit'), end(3, 'lane', null, 'nan', { runner: 'bou' }),
    end(4, 'memory', 'm1', 'clear')]);
  for (const b of [looker, chooser, others]) assert.equal(await ingest(b, 'ip-a', b === chooser ? ana : null), 'ok');
  await db.exec('reset role; set role analytics_reader');
  const picks = await q('select what, id, viewers::int, choosers::int, choose_rate::float, runs::int from analytics.v_picks order by what, id');
  assert.deepEqual(picks.map(r => Object.values(r)), [['difficulty', '2', 0, 0, null, 1], ['figure', 'drac-valls', 2, 1, 0.5, 1],
    ['pop_level', '1', 0, 0, null, 2], ['runner', 'bou', 0, 0, null, 1], ['song', 'drac', 0, 0, null, 1]]);
  const shares = Object.fromEntries((await q('select game, fail_share::float f from analytics.v_levels')).map(r => [r.game, r.f]));
  assert.deepEqual(shares, { tap: shares.tap, pop: 0.5, lane: 1, memory: 0 }, 'anything but a quit loses in Pop and Lane');
  assert.deepEqual((await q(`select fail_share::float f from analytics.v_levels where game = 'tap' order by level`)).map(r => r.f), [1, 0], 'Tap as before');
  const [visit] = await q(`select nick, status, platform, extract(epoch from duration)::int as s, active_ms::int, pages, games, runs::int from analytics.v_sessions where session_id = '${chooser.session}'`);
  assert.deepEqual(visit, { nick: 'Ana', status: 'registered', platform: 'web', s: 0, active_ms: 700, pages: ['tap'], games: ['tap'], runs: 2 });
  await db.exec('reset role');

  // rate limits: 150 batches per 10 minutes an install, 60 new installs a day an address, a daily cap on events
  await at('2026-10-20 11:00:00+02'); await service();
  const one = batch([ev(1)]), answers = [];
  for (let i = 0; i < 151; i++) answers.push(await ingest(one, 'ip-b'));
  assert.deepEqual([answers[149], answers[150]], ['ok', 'rate']);
  await at('2026-10-20 11:11:00+02'); await service();
  assert.equal(await ingest(one, 'ip-b'), 'ok', 'the window passes');
  for (let i = 0; i < 400; i++) assert.equal(await ingest(batch([ev(1)]), 'ip-c'), 'ok');
  assert.equal(await ingest(batch([ev(1)]), 'ip-c'), 'rate', 'the 401st new install from one address');
  // events a day: 10000 an address, 1000 an install; a retry spends none of them
  const hundred = over => batch(Array.from({ length: 100 }, (_, i) => ev(i + 1)), over);
  const spent = async key => (await root(`select events from analytics.ip_day where ip_hash = '${key}' and day = '2026-10-20'`))[0]?.events ?? 0;
  const before = await spent('*');
  await service();
  const again = hundred();
  for (let i = 0; i < 3; i++) assert.equal(await ingest(again, 'ip-e'), 'ok');
  assert.deepEqual([await spent('ip-e'), await spent(again.install), await spent('*') - before], [100, 100, 100], 'the retries count once');
  await service();
  for (let i = 1; i < 100; i++) assert.equal(await ingest(hundred(), 'ip-e'), 'ok');
  assert.equal(await ingest(hundred(), 'ip-e'), 'rate', 'an address past 10000 events');
  assert.equal(await spent('ip-e'), 10000, 'nothing inserted over the cap');
  await service();
  assert.equal(await ingest(hundred(), 'ip-f'), 'ok', 'another address is not affected');
  const busy = uid();
  for (let i = 0; i < 10; i++) assert.equal(await ingest(hundred({ install: busy }), `ip-g${i % 2}`), 'ok');
  assert.equal(await ingest(hundred({ install: busy }), 'ip-h'), 'rate', 'an install past 1000 events, from any address');
  assert.equal(await spent(busy), 1000);
  await root(`update analytics.ip_day set events = 15000 where ip_hash = '*'`); await service();
  assert.equal(await ingest(batch([ev(1)]), 'ip-d'), 'full');

  // playing now: a recent last event that is no page_hide; in a run until a run_end or another page
  await db.exec('reset role; delete from analytics.events; delete from analytics.ip_day');
  const noon = '2026-10-20 12:00:00+02';
  await at(noon); await service();
  const live = async (events, over = {}, ago = 0, who = null) => {
    const b = batch(events.map(([n, o], i) => ev(i + 1, n, { t: Date.parse('2026-10-20T12:00:00+02:00') - ago * 60e3, game: 'pop', level: '3', ...o })), over);
    assert.equal(await ingest(b, 'ip-live', who), 'ok');
    return b.session;
  };
  const playing = await live([['page_open'], ['run_start']], { platform: 'pwa' }, 0, ana);
  const idle = await live([['page_open'], ['run_start'], ['run_end']], { page: 'lane' });
  const hopped = await live([['run_start'], ['page_open']], { page: 'jocs' });
  const back = await live([['run_start'], ['page_hide'], ['music_toggle']]);
  await live([['page_open'], ['run_start'], ['page_hide']]);
  await live([['page_open'], ['run_start']], {}, 11);
  await live([['page_open']], { internal: true });
  await db.exec('reset role; set role analytics_reader');
  const people = await q('select session_id, nick, game, level, in_run, status, platform from analytics.v_live_players');
  assert.deepEqual(people.map(r => r.session_id).sort(), [playing, idle, hopped, back].sort(), 'stale, hidden and internal are out');
  const of = id => people.find(r => r.session_id === id);
  assert.deepEqual(of(playing), { session_id: playing, nick: 'Ana', game: 'pop', level: '3', in_run: true, status: 'registered', platform: 'pwa' });
  assert.deepEqual([idle, hopped, back].map(id => [of(id).in_run, of(id).level]), [[false, null], [false, null], [true, '3']]);
  const counts = Object.fromEntries((await q('select * from analytics.v_live')).map(r => [`${r.dimension}:${r.value}`, [Number(r.players), Number(r.in_run)]]));
  assert.deepEqual(counts, { 'total:all': [4, 2], 'game:pop': [2, 2], 'game:lane': [1, 0], 'game:jocs': [1, 0],
    'status:registered': [1, 1], 'status:anonymous': [3, 1], 'platform:pwa': [1, 1], 'platform:web': [3, 1] });

  // the panel's role: reads, never writes or calls, nothing outside analytics
  await db.exec('reset role; set role analytics_reader');
  const [row] = await q(`select nick, email, status, pop_runs::int from analytics.v_players where nick = 'Ana'`);
  assert.deepEqual(row, { nick: 'Ana', email: 'synthetic@example.invalid', status: 'registered', pop_runs: 2 });
  for (const v of ['v_tap_phrases', 'v_tap_notes', 'v_pop_deaths', 'v_lane_deaths', 'v_memory_levels', 'v_attempts',
    'v_last_runs', 'v_abandons', 'v_run_bins', 'games', 'run_bins', 'v_runs', 'v_daily', 'v_levels', 'v_picks', 'v_sessions', 'v_funnel', 'v_signup', 'v_retention', 'v_existing_players', 'v_existing_stats', 'v_existing_days',
    'v_existing_entries', 'v_existing_pop_runs', 'v_existing_lane_runs', 'v_existing_hearts']) await q(`select * from analytics.${v}`);
  await assert.rejects(q('delete from analytics.events'), /permission denied/);
  await assert.rejects(q('select * from auth.users'), /permission denied/);
  await assert.rejects(q('select * from leaderboard_private.profiles'), /permission denied/);
  await assert.rejects(q(`select analytics.ingest('{}'::jsonb, 'x', null)`), /permission denied/);
  await assert.rejects(q('select public.analytics_rollup()'), /permission denied/);

  // deleting the account (delete-player: auth.users, cascading to the profile) keeps the rows, anonymised
  await db.exec('reset role'); await q('delete from auth.users where id in ($1,$2)', [ana, other]);
  const [left] = await root(`select count(*) filter (where public_id is not null or nick is not null)::int as named, count(*)::int as all
    from (select public_id, nick from analytics.installs union all select public_id, nick from analytics.sessions
      union all select public_id, null from analytics.active_days) t`);
  assert.equal(left.named, 0, 'no name or public id anywhere'); assert(left.all > 0);
  await service();
  assert.equal(await sign({}, ana), null, 'a token that still reads valid does not bring the deleted profile back');

  await root(`update analytics.events set received_at = now() - interval '31 days' where seq = 2`); await service();
  await q('select public.analytics_purge()');
  assert.equal((await root('select count(*)::int c from analytics.events where seq = 2'))[0].c, 0, 'raw events go after 30 days');
  assert((await root('select count(*)::int c from analytics.active_days'))[0].c > 0, 'the daily rollup stays');
  // run detail (events.detail): its own validator, only on run_end; a bad one loses the detail, never the run
  await db.exec('reset role; delete from analytics.events; delete from analytics.ip_day; delete from analytics.sessions; delete from analytics.installs');
  await at('2026-10-21 12:00:00+02');
  const clean = () => db.exec('reset role; delete from analytics.events; delete from analytics.ip_day; delete from analytics.run_bins');
  const day = Date.parse('2026-10-21T11:00:00+02:00');
  const ran = (seq, game, over) => ev(seq, 'run_end', { t: day, game, ms: 1000, ...over });
  const send = async (events, over) => { await service(); const b = batch(events, over); assert.equal(await ingest(b, 'ip-d'), 'ok'); return b; };
  const worst = JSON.parse(readFileSync(new URL('../../src/song-bou.json', import.meta.url)));
  const chart = makeDanceChart(worst, 2).map(n => ({ ...n, hit: 'miss', dt: -.2, ...(n.end && !n.balloon && { tail: 'miss' }) }));
  const errs = { early: 999, late: 999, move: 999, silent: 999, both: 999, hold: 999 };
  const real = runDetail({ chart, next: chart.length, errors: errs, gotDouble: true, energyMin: 0 }, -999, 999);
  const full = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`k${i}`, i]));
  const good = [real, full, { a: Array(64).fill(1), s: 'x'.repeat(64), b: false }];
  const bad = [{ ...full, k20: 1 }, { a: Array(65).fill(1) }, { a: [1, 'x'] }, { a: [[1]] }, { a: { b: 1 } }, { a: null },
    { s: 'x'.repeat(65) }, { ['k'.repeat(25)]: 1 }, Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`k${i}`, Array(64).fill(7)])), [1], 'x'];
  await send([...good, ...bad].map((d, i) => ran(i, 'tap', { d })).concat(ev(90, 'page_hide', { d: { a: 1 } })), { page: 'tap' });
  const kept = await root('select seq, detail from analytics.events order by seq');
  assert.deepEqual(kept.map(r => r.detail !== null), [...good.map(() => true), ...bad.map(() => false), false]);
  assert.deepEqual(kept[0].detail, real, "the longest song's hardest chart fits");

  // 16 props; a page and a game are the rows of analytics.games
  await clean();
  const props = n => Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${i}`, 1]));
  await send([ran(1, 'tower', { p: props(16) }), ran(2, 'chess', { p: props(17) })], { page: 'tower' });
  assert.deepEqual((await root('select game, page, props is not null as p from analytics.events order by seq')).map(r => Object.values(r)),
    [['tower', 'tower', true], [null, 'tower', false]]);
  await root(`insert into analytics.games values ('chess')`);
  await service(); assert.equal(await ingest(batch([ev(1)], { page: 'chess' }), 'ip-d'), 'ok', 'a new game is a row');

  // the views, with values a client could forge beside the real ones: left out, never an error
  await clean();
  const tap = (seq, result, d, p) => ran(seq, 'tap', { level: 'bou-valls/v1/2', result, p, d });
  await send([
    tap(1, 'collapse', { at: 1, pj: [4, 2], pm: [1, 2], tn: [4, 2, 0, 0, 0], tm: [1, 2, 0, 0, 0], dt: [0, 0, 0, 1, 3, 0, 0, 0, 0] }, { try: 1, fails: 0 }),
    tap(2, 'clear', { at: 2, pj: [4, 4, 2], pm: [0, 0, 1], tn: [8, 2, 0, 0, 0], tm: [1, 0, 0, 0, 0] }, { try: 2, first: true, first_ms: 2000, fails: 1 }),
    tap(3, 'quit', { at: 'one', pj: 7, pm: [1], tn: [1.5, 1e30], tm: [0, 0] }, { try: 'x', first: true, fails: 'y' }),
  ], { page: 'tap' });
  const pop = (seq, result, d) => ran(seq, 'pop', { level: '1', result, score: 20, d });
  await send([pop(1, 'drac', { prog: 12, prev: 'mula', age: 200, out: 3 }), pop(2, 'drac', { prog: 14, prev: 'drac', age: 900, out: 1 }),
    pop(3, 'drac', { prog: 'x', age: 'y' }), pop(4, 'quit', { prog: 3 })]);
  await send([
    ran(1, 'lane', { result: 'jaia', score: 300, p: { runner: 'bou' }, d: { lane: 0, me: 0, slide: false, since: 100, shown: 'alcaldessa', spd: 30 } }),
    ran(2, 'lane', { result: 'jaia', score: 100, p: { runner: 'bou' }, d: { lane: 2, me: 1, slide: true, spd: 'x' } }),
    ran(3, 'lane', { result: 'time', score: 100, d: { spd: 1 } }),
  ], { page: 'lane' });
  await send([
    ran(1, 'memory', { level: 'm1', result: 'clear', score: 8, p: { pairs: 4 }, d: { found: 4, known: 2 } }),
    ran(2, 'memory', { level: 'm1', result: 'quit', score: 3, p: { pairs: 4 }, d: { found: 1, known: 1 } }),
    ev(3, 'page_hide', { t: day, p: { run_game: 'memory', run_level: 'm1' } }),
  ], { page: 'memory' });
  await send([ev(1, 'page_hide', { t: day, p: { run_game: 'memory', run_level: 'm1' } }), ev(2, 'run_start', { t: day })], { page: 'memory' });
  const found = alchemyDetail({ fails: 3, repeats: 1, valls: ['drac'], other: ['vapor', 'fang'], total: 7, hints: 2, book: 3, wipe: true });
  await send([ran(1, 'alchemy', { result: 'leave', score: 3, d: found }),
    ran(2, 'alchemy', { result: 'leave', score: 1, d: { acts: 2, hits: 1, fails: 'x', hints: 'x', book: 1, wipe: 2, got: 'vapor,<b>', got9: 'pols', other: 'mar' } })], { page: 'alchemy' });
  await db.exec('reset role; set role analytics_reader');
  const rows = async sql => (await q(sql)).map(r => Object.values(r).map(v => (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v)));
  assert.deepEqual(await rows('select phrase, runs_reached, judged, missed, miss_rate, collapsed_here, left_here from analytics.v_tap_phrases order by phrase'),
    [[0, 2, 8, 1, 0.125, 0, 0], [1, 2, 6, 2, 0.333, 1, 0], [2, 1, 2, 1, 0.5, 0, 0]]);
  assert.deepEqual((await rows(`select kind, judged, missed from analytics.v_tap_notes where kind in ('gua', 'pa') order by kind`)).map(r => [r[0], r[2]]),
    [['gua', 2], ['pa', 2]]);
  assert.deepEqual(await rows('select cause, stage, runs, mulassas_lit, late_tap_share from analytics.v_pop_deaths order by stage'),
    [['drac', '10-24', 2, 2, 0.5], ['drac', 'unknown', 1, null, 0]]);
  assert.deepEqual(await rows('select obstacle, metres_band, obstacle_lane, her_lane, story, deaths, speed from analytics.v_lane_deaths order by obstacle'),
    [['alcaldessa', '200-499', 0, 0, 'moved late', 1, 30], ['jaia', '0-199', 2, 1, 'moved into it', 1, null]]);
  assert.deepEqual(await rows('select level, runs, clear_share, median_moves, moves_vs_perfect_memory, quit_at_share, avoidable_miss_share from analytics.v_memory_levels'),
    [['m1', 2, 0.5, 8, 1.24, 0.25, 0.5]]);
  assert.deepEqual(await rows('select runs, tries, discoveries, valls_discoveries, tries_per_discovery, fail_share, repeat_share, hints, book_opens, wipes from analytics.v_alchemy'),
    [[2, 9, 4, 1, 2.25, 0.333, 0.111, 2, 4, 1]]);
  assert.deepEqual(await rows('select element, finds, players from analytics.v_alchemy_elements order by element'),
    [['drac', 1, 1], ['fang', 1, 1], ['vapor', 2, 1]]);
  assert.deepEqual(await rows(`select game, tries, players, median_ms_to_clear from analytics.v_attempts`), [['tap', 2, 1, 2000]]);
  assert.deepEqual(await rows(`select result, fails_in_a_row, sessions from analytics.v_last_runs where game = 'memory'`), [['quit', 0, 1]]);
  assert.deepEqual(await rows('select game, level, hidden_mid_run, never_came_back from analytics.v_abandons'), [['memory', 'm1', 2, 1]]);

  // the nightly rollup: histograms that outlive the raw events; run again it changes nothing, and old days are left alone
  await db.exec('reset role');
  await root(`insert into analytics.run_bins values ('2026-09-01', 'pop', '1', 'result', 'drac', 5, 5)`);
  const bins = async () => { await service(); await q('select public.analytics_rollup()'); await db.exec('reset role');
    return rows(`select game, metric, bin, n, d from analytics.run_bins where day = '2026-10-21' order by game, metric, bin`); };
  const first = await bins();
  const bin = (game, metric, key) => first.find(r => r[0] === game && r[1] === metric && String(r[2]) === key)?.slice(3);
  assert.deepEqual([bin('tap', 'tap_phrase_miss', '0'), bin('tap', 'tap_note_miss', 'pa'), bin('tap', 'tap_timing', '4'), bin('tap', 'tries_to_clear', '2'),
    bin('tap', 'result', 'clear'), bin('pop', 'pop_cause_stage', 'drac@10-24'), bin('lane', 'lane_obstacle', 'alcaldessa@200-499'), bin('memory', 'memory_moves', '8')],
  [[1, 8], [2, 1000004], [3, 4], [1, 1], [1, 3], [2, 3], [1, 2], [1, 1]], 'a forged 1e30 is clamped, not an overflow');
  assert.deepEqual(bin('alchemy', 'alchemy_found', 'vapor'), [2, 4], 'the elements outlive the raw events');
  assert.deepEqual(await bins(), first, 'again: the same rows');
  await root('delete from analytics.events');
  assert.equal((await root(`select n::int from analytics.run_bins where day = '2026-09-01'`))[0].n, 5, 'an old day is never rewritten');
  console.log('analytics db ok');
} finally { await db.close(); }
