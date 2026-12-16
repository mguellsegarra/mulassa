// Exercise the real public RPCs, including anonymous reads and a running 1.7 server upgraded in place.
import assert from 'node:assert/strict';
import { fixture, sql } from '../../supabase/tests/fixture.mjs';
import { VERSION_RULES } from '../../src/services/leaderboard-rules.js';
import { perfectMax, ceilingOf } from '../../tools/data/score-ceiling.mjs';
import { makeDanceChart } from '../../src/game/chart.js';
import song from '../../src/song-medley-nadalenc.json' with { type: 'json' };

const migration = '202612160002_medley_board.sql', version = 'medley-nadalenc-v1', board = 'medley-nadalenc';
const { db, q, as, player, unlock, migrate, at } = await fixture();
const list = (v = version) => q('select * from public.get_leaderboard_all_v2($1)', [v]);
const podium = d => q('select * from public.get_level_podium_v2($1,$2)', [version, d]);
const hall = () => q('select * from public.get_seasons($1)', [board]);
const register = async (id, name, d, points, hits, misses = 0, v = version) => {
  await unlock(); await as(id);
  return q('select * from public.submit_result($1,$2,$3,0,$4,$5,$3,$6)', [v, d, hits, misses, points, name]);
};
try {
  await migrate({ exclude: [migration] });
  await at('2026-12-16 12:00 Europe/Madrid');
  const me = await player('Canya', { verified: true }), other = await player('Gralla');
  await register(me, 'Canya', 0, 34000, 108, 0, 'mulassa-v3');
  const before = await list('mulassa-v3');
  await assert.rejects(() => register(me, 'Canya', 0, 49374, 82), /leaderboard_invalid_result/);
  await db.exec('reset role');
  await db.exec(sql(migration)); await db.exec(sql(migration));
  const rows = await q('select * from leaderboard_private.versions where version=$1 order by difficulty', [version]);
  assert.equal(rows.length, 3);
  const rules = VERSION_RULES[version];
  for (const [d, r] of rows.entries()) {
    const chart = makeDanceChart(song, d), bound = perfectMax(song, d);
    const limits = [bound.judgments, ceilingOf(bound.max), ceilingOf(bound.extras)];
    assert.deepEqual([r.difficulty, r.active, r.figure_id], [d, true, board]);
    assert.deepEqual([r.judgments, r.max_score, r.extras_max], limits);
    assert.deepEqual([rules.judgments[d], rules.ceilings[d], rules.extras[d]], limits);
    assert.deepEqual([r.guapa_count, r.hold_count, r.balloon_count],
      [chart.filter(n => n.big).length, chart.filter(n => n.end && !n.balloon).length, chart.filter(n => n.balloon).length]);
    assert.equal(Number(r.duration_seconds), song.end, 'play time stops at the last beat, before the audio tail');
    const submit = (score, hits = r.judgments, missed = 0) => register(me, 'Canya', d, score, hits, missed);
    await assert.rejects(() => submit(1000, r.judgments - 1), /leaderboard_invalid_result/);
    await assert.rejects(() => submit(r.max_score + 1), /leaderboard_score_ceiling/);
    await assert.rejects(() => submit(r.extras_max + 1, 0, r.judgments), /leaderboard_score_ceiling/);
    await submit([49374, 85702, 152352][d]);
    assert.equal((await podium(d))[0].alias, 'Canya');
  }
  await register(other, 'Gralla', 1, 86500, 133);
  await register(me, 'Canya', 2, 100000, 248);
  assert.deepEqual(await list('mulassa-v3'), before, 'earlier rankings stay intact');
  assert.equal((await list())[0].is_self, true);
  await as(null, 'anon');
  const publicRows = await list();
  assert.deepEqual(publicRows.map(r => [r.alias, r.difficulty, r.score]),
    [['Canya', 2, 152352], ['Gralla', 1, 86500]], 'one best result per player, across levels');
  assert(publicRows.every(r => !r.is_self && r.public_id));
  assert.deepEqual((await podium(1)).map(r => r.alias), ['Gralla', 'Canya']);
  const card = (await q('select * from public.get_player_card_v2($1)', [publicRows[0].public_id]))[0];
  assert.equal(card.alias, 'Canya');
  const seasons = await hall();
  assert(seasons.some(s => s.version === version && s.podium[0]?.alias === 'Canya' && Number(s.players) === 2));
  const exposed = JSON.stringify([publicRows, card, seasons, await podium(1)]);
  assert(!exposed.includes(me) && !exposed.includes(other) && !/user_id|email|device_id/.test(exposed));
  await assert.rejects(() => q("select * from public.submit_result($1,0,82,0,0,1000,82,'Prova')", [version]), /permission denied/);
  await assert.rejects(() => q('select * from leaderboard_private.versions'), /permission denied/);
  await at('2027-01-02 12:00 Europe/Madrid'); await as(null, 'anon');
  assert.deepEqual(await list(), [], 'the open season starts empty');
  const past = (await hall()).find(s => s.version === version && s.podium.length);
  assert.equal(past.podium[0].score, 152352, 'the previous season is still public');
  const closed = await q("select * from public.get_leaderboard_all_v2($1,'all',0,50,$2::smallint)", [version, past.season_id]);
  assert.deepEqual(closed.map(r => r.alias), ['Canya', 'Gralla']);
  await db.exec('reset role');
  await q('update leaderboard_private.versions set active=false where version=$1 and difficulty=0', [version]);
  await assert.rejects(() => db.exec(sql(migration)), /medley_version_contract_mismatch/);
  await db.exec('rollback');
  assert.equal((await q('select active from leaderboard_private.versions where version=$1 and difficulty=0', [version]))[0].active, false);
  console.log('Medley: upgrade, chart bounds, public ranking, podium, profile, season rollover and permissions ok');
} finally { await db.close(); }
