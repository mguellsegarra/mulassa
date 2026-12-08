// Gaming analytics' ingest (202612080001): only the service role writes, a batch is validated and rate limited, a retry counts
// nothing twice, a deleted profile keeps its numbers without a name, and the panel's role reads the analytics schema only.
import assert from 'node:assert/strict';
import { fixture } from '../../supabase/tests/fixture.mjs';
const { db, q, as, player, migrate, uid, at } = await fixture();
const service = () => as(null, 'service_role');
const ingest = async (batch, ip = 'ip-a', country = 'ES') => (await q('select public.analytics_ingest($1,$2,$3) r', [JSON.stringify(batch), ip, country]))[0].r;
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
  assert.equal(await ingest(mine), 'ok', 'bad values drop the field or the event, never the batch');
  assert.equal(await ingest(mine), 'ok', 'a retry is accepted');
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

  // a page with no identity (launcher) keeps the install's; an explicit null (signed out) drops it; an unknown id is nobody
  await service();
  const sign = async over => { await ingest(batch([ev(1)], { install: mine.install, ...over })); const r = await root(`select public_id, nick from analytics.installs where install_id = '${mine.install}'`); await service(); return r[0].nick; };
  assert.equal(await sign({}), 'Ana');
  assert.equal(await sign({ pid: null, nick: 'Ana' }), null);
  assert.equal(await sign({ pid: uid() }), null);
  assert.equal(await sign({ pid }), 'Ana');

  // v_picks: players who viewed and chose each option beside the runs played with it; v_levels: Pop and Lane lose on any
  // result but quit; v_sessions: one row a visit
  await db.exec('reset role; delete from analytics.events');
  await service();
  const pick = (seq, step, what = 'figure', id = 'drac-valls') => ev(seq, 'pick', { p: { what, id, step } });
  const end = (seq, game, level, result, p) => ev(seq, 'run_end', { game, level, result, ms: 1000, p });
  const looker = batch([pick(1, 'viewed'), pick(2, 'viewed'), pick(3, 'viewed', 'nonsense')], { page: 'tap' });
  const chooser = batch([pick(1, 'viewed'), pick(2, 'chosen'), end(3, 'tap', 'drac-valls/drac-v1/2', 'fail', { song: 'drac' }),
    end(4, 'tap', 'practice', 'practice', { song: 'drac' }), ev(5, 'page_hide', { p: { active_ms: 700 } })], { page: 'tap', pid });
  const others = batch([end(1, 'pop', '1', 'drac'), end(2, 'pop', '1', 'quit'), end(3, 'lane', null, 'nan', { runner: 'bou' }),
    end(4, 'memory', 'm1', 'clear')]);
  for (const b of [looker, chooser, others]) assert.equal(await ingest(b), 'ok');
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
  for (let i = 0; i < 60; i++) assert.equal(await ingest(batch([ev(1)]), 'ip-c'), 'ok');
  assert.equal(await ingest(batch([ev(1)]), 'ip-c'), 'rate', 'the 61st new install from one address');
  await root(`update analytics.ip_day set events = 50000 where ip_hash = '*'`); await service();
  assert.equal(await ingest(batch([ev(1)]), 'ip-d'), 'full');

  // playing now: a recent last event that is no page_hide; in a run until a run_end or another page
  await db.exec('reset role; delete from analytics.events; delete from analytics.ip_day');
  const noon = '2026-10-20 12:00:00+02';
  await at(noon); await service();
  const live = async (events, over = {}, ago = 0) => {
    const b = batch(events.map(([n, o], i) => ev(i + 1, n, { t: Date.parse('2026-10-20T12:00:00+02:00') - ago * 60e3, game: 'pop', level: '3', ...o })), over);
    assert.equal(await ingest(b, 'ip-live'), 'ok');
    return b.session;
  };
  const playing = await live([['page_open'], ['run_start']], { pid, platform: 'pwa' });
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
  for (const v of ['v_runs', 'v_daily', 'v_levels', 'v_picks', 'v_sessions', 'v_funnel', 'v_signup', 'v_retention', 'v_existing_players', 'v_existing_stats', 'v_existing_days',
    'v_existing_entries', 'v_existing_pop_runs', 'v_existing_lane_runs', 'v_existing_hearts']) await q(`select * from analytics.${v}`);
  await assert.rejects(q('delete from analytics.events'), /permission denied/);
  await assert.rejects(q('select * from auth.users'), /permission denied/);
  await assert.rejects(q('select * from leaderboard_private.profiles'), /permission denied/);
  await assert.rejects(q(`select analytics.ingest('{}'::jsonb, 'x', null)`), /permission denied/);

  // deleting the account (delete-player: auth.users, cascading to the profile) keeps the rows, anonymised
  await db.exec('reset role'); await q('delete from auth.users where id=$1', [ana]);
  const [left] = await root(`select count(*) filter (where public_id is not null or nick is not null)::int as named, count(*)::int as all
    from (select public_id, nick from analytics.installs union all select public_id, nick from analytics.sessions
      union all select public_id, null from analytics.active_days) t`);
  assert.equal(left.named, 0, 'no name or public id anywhere'); assert(left.all > 0);
  await service();
  assert.equal(await sign({ pid }), null, 'a browser that still remembers the deleted profile does not bring its name back');

  await root(`update analytics.events set received_at = now() - interval '31 days' where seq = 2`); await service();
  await q('select public.analytics_purge()');
  assert.equal((await root('select count(*)::int c from analytics.events where seq = 2'))[0].c, 0, 'raw events go after 30 days');
  assert((await root('select count(*)::int c from analytics.active_days'))[0].c > 0, 'the daily rollup stays');
  console.log('analytics db ok');
} finally { await db.close(); }
