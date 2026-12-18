// Mulassa Alchemy's board (PGlite fixture): permissions, multi-device union merge (elements + Valls union),
// untimed ranking after every timed row, timed accounts staying timed on untimed uploads, split-batch pacing
// check in SQL, started_at clamping and earliest-across-devices, and public RPC column minimization.
import assert from 'node:assert/strict';
import { fixture } from '../../supabase/tests/fixture.mjs';
import { BASE, RECIPES, VALLS } from '../../src/jocs/games/alquimia/recipes.js';
import { reconstructSteps } from '../../src/jocs/games/alquimia/chain.js';

const { db, q, as, player, migrate, uid, at } = await fixture();

const DEV_A = '11111111-1111-4111-8111-111111111111';
const DEV_B = '22222222-2222-4222-8222-222222222222';
const DEV_C = '33333333-3333-4333-8333-333333333333';

const gate = (id, dev = DEV_A) => q('select * from public.alchemy_gate($1,$2)', [id, dev]).then(r => r[0]);
const record = (id, dev, found, playMs, timed = true, newCount = 1, startedAt = null, hints = 0) => {
  const valls = found.filter(x => VALLS.has(x)).length;
  return q(
    'select * from public.alchemy_record($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
    [id, dev, found, found.length, valls, playMs, timed, newCount, hints, startedAt],
  ).then(r => r[0]);
};
const board = () => q('select * from public.get_alchemy_board()');
const card = pubId => q('select * from public.get_alchemy_player($1)', [pubId]).then(r => r[0]);
const mine = () => q('select * from public.my_alchemy()');

const allSteps = reconstructSteps([...new Set(RECIPES.map(r => r[2]))]);
const batch = (start, count) => [...BASE, ...allSteps.slice(start, start + count).map(s => s[2])];
const dateIso = v => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

try {
  await migrate();
  await at('2026-12-15 10:00:00+01');

  const ana = await player('Ana');
  const biel = await player('Biel', { verified: true });
  const clara = await player('Clara');
  const cheater = await player('Trampos');
  const seed = await player('Llavor', { seed: true });
  const nameless = await player(null);

  // 1. Permissions: anon and authenticated cannot call alchemy_gate/alchemy_record or read private tables.
  await as(ana);
  await assert.rejects(gate(ana), /permission denied/, 'player cannot call alchemy_gate');
  await assert.rejects(record(ana, DEV_A, [...BASE, 'vapor'], 3000), /permission denied/, 'player cannot call alchemy_record');
  await assert.rejects(q('select * from leaderboard_private.alchemy_progress'), /permission denied/);
  await assert.rejects(q('select * from leaderboard_private.alchemy_devices'), /permission denied/);
  await as(null, 'anon');
  await assert.rejects(record(ana, DEV_A, [...BASE, 'vapor'], 3000), /permission denied/);
  await assert.rejects(q('select * from leaderboard_private.alchemy_progress'), /permission denied/);

  // 2. Service role auth/profile checks and rate limiting.
  await as(null, 'service_role');
  await assert.rejects(gate(uid()), /leaderboard_auth_required/, 'unknown account rejected');
  await assert.rejects(gate(nameless), /alchemy_profile_required/, 'guest without profile rejected');
  await gate(ana, DEV_A);

  // 3. Multi-device union merge + Valls union + hints sum: two timed devices sum their hints.
  const r1 = await record(ana, DEV_A, [...BASE, 'vapor', 'valls', 'drac'], 10_000, true, 3, '2026-12-10', 2);
  assert.equal(r1.best, 7);
  assert.equal(r1.valls, 2);
  assert.equal(r1.hints, 2);
  assert.equal(r1.improved, true);
  // Device B brings 2 DIFFERENT Valls elements ('mulassa', 'bou'), 1 hint, and an earlier started_at.
  const r2 = await record(ana, DEV_B, [...BASE, 'fang', 'mulassa', 'bou'], 12_000, true, 3, '2026-12-05', 1);
  assert.equal(r2.best, 10, 'union of elements across devices');
  assert.equal(r2.valls, 4, 'v_valls counts the union (4), not greatest(2, 2)');
  assert.equal(r2.hints, 3, 'hints summed across timed devices');
  assert.equal(r2.play_ms, 22_000, 'active time summed across timed devices');

  // 4. Item 7: an account that is already timed stays timed when an untimed (1.6) device uploads,
  // and its hints become null (unknown) so legacy progress cannot claim 0 hints.
  const r3 = await record(ana, DEV_C, [...BASE, 'pols', 'nuvol', 'aliga'], null, false, 3, null, 0);
  assert.equal(r3.best, 13, 'untimed device adds its elements to the union');
  assert.equal(r3.valls, 5, 'untimed Valls element included in union');
  assert.equal(r3.hints, null, 'untimed 1.6 merge marks hints unknown (null)');
  assert.equal(r3.play_ms, 22_000, 'already-timed account keeps its play_ms unchanged');

  // 5. Untimed account (only untimed device) ranks AFTER every timed account, even with more elements.
  await record(clara, DEV_A, batch(0, 30), null, false, 30, null); // 34 elements, untimed
  await record(biel, DEV_A, [...BASE, 'vapor', 'fang'], 8_000, true, 2, '2026-12-12'); // 6 elements, timed
  await record(seed, DEV_A, batch(0, 40), 200_000, true, 40, '2026-12-01'); // seed hidden from board

  // 6. Item 11: started_at clamping (not before 2026-01-01, not in the future).
  await record(biel, DEV_B, [...BASE, 'vapor', 'fang', 'pols'], 4_000, true, 1, '2099-05-01'); // future -> clamped to today, keeps earlier 2026-12-12
  await record(biel, DEV_C, [...BASE, 'vapor', 'fang', 'pols', 'nuvol'], 4_000, true, 1, '2020-01-01'); // too old -> clamped to 2026-01-01

  // 6b. Hints tie-breaker: at equal elements, fewer hints beats faster active play time.
  const delfi = await player('Delfi');
  await record(delfi, DEV_A, [...BASE, 'vapor', 'fang', 'pols', 'nuvol'], 10_000, true, 4, '2026-12-14', 2); // 8 elements, faster (10s), 2 hints -> ranks AFTER Biel (8 elements, 16s, 0 hints)
  // 7. Item 5: the ranked time never drops under the merged collection's pacing floor (1.2 s, 2.5 s from the 20th).
  // Split batches: two devices each send 15 discoveries (< AVG_AFTER=20) at 1200 ms each -> 30 in 36000 ms, ranked at 30 * 2500.
  await record(cheater, DEV_A, batch(0, 15), 15 * 1200, true, 15, '2026-12-14');
  const split = await record(cheater, DEV_B, batch(15, 15), 15 * 1200, true, 15, '2026-12-14');
  assert.equal(split.play_ms, 30 * 2500, 'split batches across devices are ranked at the pacing floor, not their claimed time');
  // One timed element, then 40 untimed (1.6) ones: the account stays timed, but its time rises to the floor of 41.
  const lone = await record(cheater, DEV_C, batch(0, 41), null, false, 11, null);
  assert.equal(lone.play_ms, 41 * 2500, 'untimed elements merged into a timed account cannot buy a fast time');
  await db.exec('reset role');
  await q('delete from auth.users where id=$1', [cheater]);

  // 8. Item 12 & 13: public board includes hints + play_ms + started_at and omits valls; card keeps valls/hints/play_ms; my_alchemy includes hints + started_at.
  await as(null, 'anon');
  const rows = await board();
  assert.deepEqual(
    rows.map(r => [r.alias, r.score, r.hints, Number(r.position)]),
    [['Ana', 13, null, 1], ['Biel', 8, 0, 2], ['Delfi', 8, 2, 3], ['Clara', 34, null, 4]],
    'fewer hints beats faster time at equal elements; timed players rank ahead of untimed; seed hidden',
  );
  assert.deepEqual(
    Object.keys(rows[0]).sort(),
    ['alias', 'badge_id', 'hints', 'is_self', 'play_ms', 'position', 'public_id', 'released', 'score', 'started_at', 'total', 'verified'],
    'get_alchemy_board includes hints and play_ms and omits valls',
  );
  assert.equal(rows[0].play_ms, 22_000, 'board row includes active play_ms');
  assert.equal(rows[3].play_ms, null, 'untimed board row has null play_ms');
  assert.equal(dateIso(rows[0].started_at), '2026-12-05', 'Ana keeps earliest started_at across devices');
  assert.equal(dateIso(rows[1].started_at), '2026-01-01', 'Biel pre-2026 started_at clamped to 2026-01-01');
  assert.equal(dateIso(rows[3].started_at), '2026-12-15', 'Clara untimed without started_at uses first upload date');

  const anaCard = await card(rows[0].public_id);
  assert.deepEqual(
    Object.keys(anaCard).sort(),
    ['alias', 'badge_id', 'best', 'hints', 'play_ms', 'position', 'released', 'started_at', 'valls', 'verified'],
    'get_alchemy_player keeps valls, hints and play_ms, omits best_at timestamp',
  );
  assert.equal(anaCard.valls, 5);
  assert.equal(anaCard.hints, null);
  assert.equal(anaCard.play_ms, 22_000);
  assert.equal(dateIso(anaCard.started_at), '2026-12-05');

  const claraCard = await card(rows[3].public_id);
  assert.equal(claraCard.play_ms, null, 'untimed player card has null play_ms');
  assert.equal(claraCard.hints, null, 'untimed player card has null hints');

  await as(ana);
  const myRows = await mine();
  assert.equal(myRows.length, 1);
  assert.equal(myRows[0].score, 13);
  assert.equal(myRows[0].hints, null);
  assert.equal(dateIso(myRows[0].started_at), '2026-12-05', 'my_alchemy includes started_at');

  // 9. Rate limit: 21st gate call in a minute fails with alchemy_rate_limited.
  await as(null, 'service_role');
  for (let i = 0; i < 20; i++) await gate(biel, DEV_A);
  await assert.rejects(gate(biel, DEV_A), /alchemy_rate_limited/);

  // 10. Deleting account cascades to alchemy_progress and alchemy_devices.
  await db.exec('reset role');
  await q('delete from auth.users where id=$1', [ana]);
  await q('delete from auth.users where id=$1', [delfi]);
  await as(null, 'anon');
  assert.deepEqual((await board()).map(r => r.alias), ['Biel', 'Clara']);

  // An old tab shares the device id of the 1.7 tab. Only a new discovery loses the hint count.
  const ona = await player('Ona');
  await as(null, 'service_role');
  await record(ona, DEV_A, batch(0, 1), 4000, true, 1, null, 1);
  const duplicate = await record(ona, DEV_A, batch(0, 1), null, false, 0);
  assert.deepEqual([duplicate.improved, duplicate.hints, duplicate.play_ms], [false, 1, 4000]);
  const sameDevice = await record(ona, DEV_A, batch(0, 2), null, false);
  assert.deepEqual([sameDevice.best, sameDevice.hints, sameDevice.play_ms], [6, null, 4000]);
  const timedAgain = await record(ona, DEV_A, batch(0, 3), 5000, true, 1, null, 2);
  assert.deepEqual([timedAgain.hints, timedAgain.play_ms], [null, 5000]);
  const otherDevice = await record(ona, DEV_B, batch(3, 1), 2500);
  assert.deepEqual([otherDevice.best, otherDevice.hints, otherDevice.play_ms], [8, null, 7500]);
  const pau = await player('Pau');
  await as(null, 'service_role');
  await record(pau, DEV_A, batch(0, 4), 11000, true, 4, null, 3);
  await as(ona);
  const tie = (await board()).filter(r => ['Pau', 'Ona'].includes(r.alias));
  assert.deepEqual(tie.map(r => [r.alias, r.score, r.hints]), [['Pau', 8, 3], ['Ona', 8, null]]);
  assert.equal((await mine())[0].hints, null);
  assert.equal((await card(tie[1].public_id)).hints, null);

  console.log('alchemy board db ok');
} finally {
  await db.close();
}
