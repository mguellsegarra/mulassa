import assert from 'node:assert/strict';
import { perfectMax, ceilingOf } from '../../tools/data/score-ceiling.mjs';
import { makeDanceChart } from '../../src/game/chart.js';
import { fixture, sql } from '../../supabase/tests/fixture.mjs';

const migration = '202612300001_hivern_2027_songs.sql';
const { db, q, as, player, unlock, migrate, at } = await fixture();
const before = '2026-12-31 23:59:59 Europe/Madrid', midnight = '2027-01-01 00:00:00 Europe/Madrid';
const medley = 'medley-nadalenc-v1', winter = ['aligot', 'bequetero', 'polca-ours', 'polca-cervesa'];
const charts = [
  ['mulassa-valls', 'mulassa-v3', 108], ['drac-valls', 'drac-v1', 106], ['bou-tradicional-valls', 'bou-v1', 155],
  ['medley-nadalenc', medley, 82],
];
const open = async (version, d = 0) => (await q('select leaderboard_private.version_open($1,$2::smallint,now()) ok', [version, d]))[0].ok;
const submit = (version, hits) => q("select * from public.submit_result($1,0,$2,0,0,1000,$2,'Campana')", [version, hits]);
const closed = { code: 'P0001', message: 'leaderboard_season_closed' };
try {
  await migrate();
  const [season] = await q('select name,starts_at,ends_at from leaderboard_private.seasons where id=2');
  assert.equal(season.name, 'Hivern 2027');
  assert.equal(season.starts_at.toISOString(), '2026-12-31T23:00:00.000Z');
  assert.equal(season.ends_at.toISOString(), '2027-03-31T22:00:00.000Z');
  for (const id of winter) {
    const version = id + '-v1';
    const { default: song } = await import(`../../src/song-${id}.json`, { with: { type: 'json' } });
    const rows = await q('select * from leaderboard_private.versions where version=$1 order by difficulty', [version]);
    assert.equal(rows.length, 3, version);
    for (const [d, r] of rows.entries()) {
      const bound = perfectMax(song, d), chart = makeDanceChart(song, d);
      assert.deepEqual([r.figure_id, r.difficulty, r.active, r.ranked_from, r.ranked_until],
        [id, d, true, season.starts_at, null]);
      assert.deepEqual([r.judgments, r.max_score, r.extras_max, Number(r.duration_seconds)],
        [bound.judgments, ceilingOf(bound.max), ceilingOf(bound.extras), song.end]);
      assert.deepEqual([r.guapa_count, r.balloon_count, r.hold_count], [chart.filter(n => n.big).length,
        chart.filter(n => n.balloon).length, chart.filter(n => n.end && !n.balloon).length]);
    }
    charts.push([id, version, rows[0].judgments]);
  }
  const me = await player('Campana', { verified: true });
  await assert.rejects(() => q("update leaderboard_private.versions set ranked_until=ranked_from where version='aligot-v1'"),
    { code: '23514', constraint: 'versions_ranked_window' });
  assert.equal(await open('missing'), false);
  assert.equal(await open('aligot-v1', 3), false);
  for (const [time, isWinter] of [[before, false], [midnight, true]]) {
    await at(time);
    for (const d of [0, 1, 2]) assert.equal(await open(medley, d), !isWinter);
    for (const [, version] of charts.slice(4)) for (const d of [0, 1, 2]) assert.equal(await open(version, d), isWinter);
    assert.equal(await open('mulassa-v1'), true);
    assert.equal((await q('select leaderboard_private.season_for($1) id', [medley]))[0].id, 1);
    await unlock(); await as(me);
    await submit('mulassa-v1', 150);
    // A write just happened. If write_alias runs first, the rate limit masks the closure.
    for (const [, version, hits] of isWinter ? charts.slice(3, 4) : charts.slice(4)) {
      await assert.rejects(() => submit(version, hits), closed);
    }
    for (const [, version, hits] of isWinter ? charts.slice(4) : charts.slice(0, 4)) {
      await unlock(); await as(me);
      assert.equal((await submit(version, hits))[0].improved, true);
    }
  }
  await db.exec('reset role');
  assert.deepEqual(await q('select version,season_id from leaderboard_private.entries where user_id=$1 order by version', [me]),
    [{ version: 'mulassa-v1', season_id: 0 }, ...charts.map(([, version], i) => ({ version, season_id: i < 4 ? 1 : 2 }))]
      .sort((a, b) => a.version.localeCompare(b.version)));
  const key = ([id, version]) => id + '/' + version + '/0';
  const buckets = Object.fromEntries(charts.map(c => [key(c), { runs: 1, completed: 1, perfect: c[2], seconds: 60 }]));
  buckets.practice = { runs: 1, seconds: 30 };
  await as(me);
  await q('select public.merge_stats($1,$2::jsonb,$3::date[],auth.uid())',
    ['02000000-0000-4000-8000-000000000001', JSON.stringify(buckets), ['2026-12-16']]);
  await as(null, 'anon');
  await assert.rejects(() => q('select * from public.my_stats_v3()'), /permission denied/);
  const [row] = await q('select * from public.get_leaderboard_all($1)', [medley]);
  assert.equal(row.season_id, 1);
  assert.equal((await q('select * from public.get_leaderboard_all_v2($1)', [medley]))[0].season_id, 1);
  assert.equal((await q("select * from public.get_seasons('medley-nadalenc')"))[0].podium[0].alias, 'Campana');
  for (const [card, stats, count] of [['get_player_card', 'my_stats', 3], ['get_player_card_v2', 'my_stats', 3],
    ['get_player_card_v3', 'my_stats_v2', 4], ['get_player_card_v4', 'my_stats_v3', charts.length]]) {
    const visible = charts.slice(0, count);
    await as(null, 'anon');
    const [profile] = await q(`select * from public.${card}($1)`, [row.public_id]);
    assert.deepEqual(profile.podiums.map(p => p.version).sort(), ['mulassa-v1', ...visible.map(c => c[1])].sort());
    assert.deepEqual(Object.keys(profile.totals).sort(), visible.map(key).sort());
    assert(Object.values(profile.totals).every(b => !('errors' in b)));
    await as(me);
    const [own] = await q(`select * from public.${stats}()`);
    assert.deepEqual(Object.keys(own.buckets).sort(), [...visible.map(key), 'practice'].sort());
    assert.equal(Number(own.days_played), 1);
  }
  await db.exec('reset role');
  await q("update leaderboard_private.versions set active=false where version='aligot-v1'");
  assert.equal(await open('aligot-v1'), false);
  await assert.rejects(() => db.exec(sql(migration)), /hivern_version_contract_mismatch/);
  await db.exec("rollback; update leaderboard_private.versions set active=true where version='aligot-v1'");
  await q("update leaderboard_private.seasons set ends_at=ends_at-interval '1 second' where id=2");
  await assert.rejects(() => db.exec(sql(migration)), /hivern_season_contract_mismatch/);
  await db.exec('rollback');
  console.log('Hivern 2027: ranking windows, archived Medley, season zero and 1.6-1.8 reads ok');
} finally { await db.close(); }
