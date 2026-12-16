// 1.6.x clients label an unknown board as the Mulassa: their reads must not carry the Medley, 1.7.0's must.
import assert from 'node:assert/strict';
import { fixture, sql } from '../../supabase/tests/fixture.mjs';

const fix = '202612160003_medley_reads_v3.sql', medley = 'medley-nadalenc-v1';
const { db, q, as, player, unlock, migrate, at } = await fixture();
const counters = n => ({ runs: 1, completed: 1, collapsed: 0, seconds: 80, perfect: n - 2, good: 1, miss: 1, guapa: 10, guapaTotal: 11,
  balloons: 1, holds: 0, bestCombo: 60, bestStars: 2, errors: { early: 1, late: 1, silent: 0, both: 0, hold: 0, move: 0 }, best: null });
const buckets = { practice: { runs: 1, seconds: 30 }, 'mulassa-valls/mulassa-v3/0': counters(108), [`medley-nadalenc/${medley}/0`]: counters(82) };
const card = async (fn, id) => (await q(`select * from public.${fn}($1)`, [id]))[0];
const submit = async (id, v, judgments, score) => {
  await unlock(); await as(id);
  await q("select * from public.submit_result($1,0,$2,0,0,$3,$2,'Campana')", [v, judgments, score]);
};
const legacy = c => ({ ...c, totals: Object.fromEntries(Object.entries(c.totals).filter(([k]) => !k.startsWith('medley-nadalenc/'))),
  podiums: c.podiums.filter(p => p.version !== medley) });
try {
  await migrate({ exclude: [fix] });
  await at('2026-12-16 12:00 Europe/Madrid');
  const me = await player('Campana', { verified: true });
  await submit(me, 'mulassa-v3', 108, 34000);
  await submit(me, medley, 82, 49374);
  await as(me);
  await q('select public.merge_stats($1,$2::jsonb,$3::date[],auth.uid())', ['02000000-0000-4000-8000-000000000001', JSON.stringify(buckets), ['2026-12-16']]);
  const ownBefore = (await q('select * from public.my_stats()'))[0];
  await as(null, 'anon');
  const pid = (await q('select public_id from public.get_leaderboard_all_v2($1)', [medley]))[0].public_id;
  const before = await card('get_player_card_v2', pid);
  // Without the fix the old read carries the Medley: the bug this file guards.
  assert(before.podiums.some(p => p.version === medley) && Object.keys(before.totals).some(k => k.startsWith('medley-nadalenc/')));
  assert(Object.keys(ownBefore.buckets).some(k => k.startsWith('medley-nadalenc/')));

  await db.exec('reset role'); await db.exec(sql(fix)); await db.exec(sql(fix));
  await as(null, 'anon');
  const full = await card('get_player_card_v3', pid);
  assert.deepEqual(full, before, 'the new read is the card as it was');
  assert.deepEqual(await card('get_player_card_v2', pid), legacy(full), 'v2 hides only the Medley');
  const { badge_id: _, ...plain } = legacy(full);
  assert.deepEqual(await card('get_player_card', pid), plain);
  assert.deepEqual((await card('get_player_card_v2', pid)).podiums.map(p => p.version), ['mulassa-v3']);
  await as(me);
  const own = (await q('select * from public.my_stats_v2()'))[0], old = (await q('select * from public.my_stats()'))[0];
  assert.deepEqual(own, ownBefore, 'my_stats_v2 is my_stats as it was');
  assert.deepEqual(Object.keys(old.buckets).sort(), ['mulassa-valls/mulassa-v3/0', 'practice']);
  assert.deepEqual({ ...old, buckets: null }, { ...own, buckets: null });

  await as(null, 'anon');
  await assert.rejects(() => q('select * from public.my_stats_v2()'), /permission denied|leaderboard_auth/);
  await assert.rejects(() => q("select leaderboard_private.legacy_buckets('{}')"), /permission denied/);
  await db.exec('reset role');
  const meta = async fn => (await q(`select prosecdef, proconfig, (select array_agg(g.grantee::regrole::text order by 1) from aclexplode(proacl) g
    where g.privilege_type = 'EXECUTE' and g.grantee <> 0 and g.grantee <> proowner) as runs from pg_proc where oid = $1::regprocedure`, [fn]))[0];
  assert.deepEqual(await meta('public.get_player_card_v3(uuid)'), await meta('public.get_player_card_v2(uuid)'));
  assert.deepEqual(await meta('public.my_stats_v2()'), await meta('public.my_stats()'));
  assert.deepEqual((await meta('public.get_player_card_v3(uuid)')).runs, ['anon', 'authenticated']);
  assert.deepEqual((await meta('public.my_stats_v2()')).runs, ['authenticated']);
  assert.deepEqual((await meta('public.get_player_card_v3(uuid)')).proconfig, ['search_path=""']);
  console.log('Medley legacy reads: old card and own stats hide it, v3 and my_stats_v2 show it, same grants ok');
} finally { await db.close(); }
