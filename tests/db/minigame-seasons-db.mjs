// Pop & Lane seasonal leaderboards: existing scores archive into Tardor 2026 (season 1),
// midnight Jan 1 2027 opens Hivern 2027 (season 2) cleanly, old-client reads see the active season,
// past seasons stay readable via p_season and get_<game>_seasons(), and Lane wall-time anti-cheat holds across midnight.
import assert from 'node:assert/strict';
import { fixture, sql } from '../../supabase/tests/fixture.mjs';

const { db, q, as, player, migrate, at } = await fixture();
const popRec = (id, seed, score, hits = score, level = 0) =>
  q('select * from public.pop_record($1,$2,$3,$4,$5,$6)', [id, seed, score, 600, hits, level]).then(r => r[0]);
const laneRec = (id, seed, metres, ticks = 1800) =>
  q('select * from public.lane_record($1,$2,$3,$4)', [id, seed, metres, ticks]).then(r => r[0]);

try {
  // Simulate existing Tardor 2026 scores before the minigame seasons migration runs.
  await migrate({ exclude: ['202612300002_minigame_seasons.sql'] });
  const ana = await player('Ana', { verified: true });
  const biel = await player('Biel');
  await at('2026-12-31 23:55:00 Europe/Madrid');
  await as(null, 'service_role');
  await popRec(ana, 1, 120, 60, 2);
  await popRec(biel, 1, 80, 40, 1);
  await laneRec(ana, 1, 260, 1800);
  await laneRec(biel, 1, 240, 1800);

  // Apply the migration twice (idempotent).
  await db.exec('reset role');
  await db.exec(sql('202612300002_minigame_seasons.sql'));
  await db.exec(sql('202612300002_minigame_seasons.sql'));

  // Still 31 Dec 23:59:59: active season is Tardor 2026 (1).
  await at('2026-12-31 23:59:59 Europe/Madrid');
  await as(ana);
  assert.deepEqual((await q('select alias, score from public.get_pop_board()')).map(r => [r.alias, r.score]), [['Ana', 120], ['Biel', 80]]);
  assert.deepEqual((await q('select alias, score from public.get_lane_board()')).map(r => [r.alias, r.score]), [['Ana', 260], ['Biel', 240]]);
  assert.equal((await q('select * from public.my_pop()'))[0].score, 120);
  assert.equal((await q('select * from public.my_lane()'))[0].score, 260);
  const prePopSeasons = await q('select * from public.get_pop_seasons()');
  assert.equal(prePopSeasons.length, 1);
  assert.equal(prePopSeasons[0].season_id, 1);
  assert.equal(Number(prePopSeasons[0].participants), 2);
  assert.equal(Number(prePopSeasons[0].my_position), 1);

  // Midnight 1 Jan 2027 00:00:00 Europe/Madrid: Hivern 2027 (2) opens empty; Tardor 2026 (1) is archived.
  await at('2027-01-01 00:00:00 Europe/Madrid');
  await as(ana);
  assert.deepEqual(await q('select * from public.get_pop_board()'), [], 'Pop opens empty for Hivern 2027');
  assert.deepEqual(await q('select * from public.get_lane_board()'), [], 'Lane opens empty for Hivern 2027');
  assert.deepEqual(await q('select * from public.my_pop()'), []);
  assert.deepEqual(await q('select * from public.my_lane()'), []);
  assert.deepEqual((await q('select alias, score from public.get_pop_board(0, 50, 1::smallint)')).map(r => [r.alias, r.score]), [['Ana', 120], ['Biel', 80]]);
  assert.deepEqual((await q('select alias, score from public.get_lane_board(0, 50, 1::smallint)')).map(r => [r.alias, r.score]), [['Ana', 260], ['Biel', 240]]);

  const popSeasons = await q('select * from public.get_pop_seasons()');
  assert.deepEqual(popSeasons.map(s => [s.season_id, s.name, Number(s.participants)]), [
    [2, 'Hivern 2027', 0],
    [1, 'Tardor 2026', 2],
  ]);
  assert.equal(popSeasons[1].podium.length, 2);
  assert.equal(popSeasons[1].podium[0].alias, 'Ana');

  const laneSeasons = await q('select * from public.get_lane_seasons()');
  assert.deepEqual(laneSeasons.map(s => [s.season_id, s.name, Number(s.participants)]), [
    [2, 'Hivern 2027', 0],
    [1, 'Tardor 2026', 2],
  ]);
  assert.equal(laneSeasons[1].podium[0].alias, 'Ana');

  // New scores in Hivern 2027 do not overwrite Tardor 2026.
  await as(null, 'service_role');
  assert.deepEqual(await popRec(biel, 2, 95, 50, 1), { best: 95, improved: true, position: 1 });
  assert.deepEqual(await laneRec(biel, 2, 240, 1800), { best: 240, improved: true, position: 1 });

  // Lane wall-time anti-cheat still applies across season boundary.
  await at('2027-01-01 00:00:01 Europe/Madrid');
  await as(null, 'service_role');
  await assert.rejects(laneRec(biel, 3, 12000, 36000), /lane_too_soon/, 'wall-time limit crosses season boundary');

  // Season-scoped player cards & boards.
  await as(null, 'anon');
  const [bielRow2] = await q('select public_id, score from public.get_pop_board()');
  assert.equal(bielRow2.score, 95);
  const cardS2 = (await q('select * from public.get_pop_player($1, 2::smallint)', [bielRow2.public_id]))[0];
  const cardS1 = (await q('select * from public.get_pop_player($1, 1::smallint)', [bielRow2.public_id]))[0];
  assert.deepEqual([cardS2.best, Number(cardS2.position), Number(cardS2.runs)], [95, 1, 1]);
  assert.deepEqual([cardS1.best, Number(cardS1.position), Number(cardS1.runs)], [80, 2, 1]);

  const [laneRow2] = await q('select public_id, score from public.get_lane_board()');
  const lCardS2 = (await q('select * from public.get_lane_player($1, 2::smallint)', [laneRow2.public_id]))[0];
  const lCardS1 = (await q('select * from public.get_lane_player($1, 1::smallint)', [laneRow2.public_id]))[0];
  assert.deepEqual([lCardS2.best, Number(lCardS2.position), Number(lCardS2.runs)], [240, 1, 1]);
  assert.deepEqual([lCardS1.best, Number(lCardS1.position), Number(lCardS1.runs)], [240, 2, 1]);

  // Invalid / future season rejected.
  await assert.rejects(q('select * from public.get_pop_board(0, 50, 99::smallint)'), /leaderboard_invalid_season/);
  await assert.rejects(q('select * from public.get_lane_board(0, 50, 99::smallint)'), /leaderboard_invalid_season/);

  console.log('minigame seasons db ok');
} finally { await db.close(); }
