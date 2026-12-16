import assert from 'node:assert/strict';
import { createLeaderboardService, FIGURE_VERSIONS } from '../../src/services/leaderboard.js';
import { snapshotResult, validResult, VERSION_RULES } from '../../src/services/leaderboard-rules.js';
import { buildWorld, bucketProblem } from '../../src/dev/demo-data.js';

const board = 'medley-nadalenc', version = 'medley-nadalenc-v1';
const ended = { reason: 'end', query: new URLSearchParams() };
const calls = [];
let sessions = 0;
const client = {
  auth: { getSession: async () => { sessions++; return { data: { session: { user: { id: 'player' } } } }; } },
  rpc: async (name, args) => {
    calls.push([name, args]);
    return { data: name === 'submit_result' ? [{ improved: true, score: args.p_score }] : [] };
  },
};
const service = createLeaderboardService({ configured: true, publishingEnabled: true, getClient: async () => client });
assert.equal(FIGURE_VERSIONS[board], version);
await service.listAll({ figure: board });
await service.levelPodium({ figure: board, level: 1 });
await service.seasons(board);
assert.deepEqual(calls.splice(0), [
  ['get_leaderboard_all_v2', { p_version: version, p_period: 'all', p_offset: 0, p_limit: 50 }],
  ['get_level_podium_v2', { p_version: version, p_difficulty: 1 }],
  ['get_seasons', { p_figure: board }],
]);
assert.equal(sessions, 0, 'reading a public board needs no session');

for (const [diff, n] of [82, 133, 248].entries()) {
  const score = [49374, 85702, 152352][diff];
  const game = { figureVersion: version, diff, counts: { perfect: n, good: 0, miss: 0 }, score, maxCombo: n };
  for (const figureId of ['mulassa-valls', 'drac-valls', 'bou-tradicional-valls']) {
    const run = snapshotResult({ ...game, figureId }, ended);
    assert.equal(run.version, version);
    assert(Object.isFrozen(run) && Object.isFrozen(run.counts));
    assert.equal((await service.publish(run, 'Gralla')).score, score);
    assert.deepEqual(calls.pop(), ['submit_result', { p_version: version, p_difficulty: diff, p_perfect: n,
      p_good: 0, p_miss: 0, p_score: score, p_max_combo: n, p_alias: 'Gralla' }]);
    assert(!validResult({ ...run, score: VERSION_RULES[version].ceilings[diff] + 1 }));
    assert(!validResult({ ...run, counts: { ...run.counts, perfect: n - 1 }, maxCombo: n - 1 }));
  }
  for (const figureId of ['absent', board, '__proto__', 'constructor'])
    assert.equal(snapshotResult({ ...game, figureId }, ended), null, 'a song or unknown id cannot be the dancer');
  for (const query of ['autoplay', 'from=10', 'view=side', 'canco=medley-nadalenc'])
    assert.equal(snapshotResult(game, { ...ended, query: new URLSearchParams(query) }), null);
  assert.equal(snapshotResult(game, { ...ended, debugUsed: true }), null);
  assert.equal(snapshotResult(game, { ...ended, reason: 'collapse' }), null);
  assert.equal(snapshotResult({ ...game, practice: true }, ended), null);
}
assert.equal(sessions, 9);
const world = buildWorld();
assert(world.boards.some(b => b.version === version && b.rows.length));
const buckets = [...world.stats.values()].flatMap(stats => Object.entries(stats)).filter(([key]) => key.startsWith(board + '/'));
assert(buckets.length);
for (const [key, c] of buckets) assert.equal(bucketProblem(key, c), null);
console.log('Medley: signed-out reads, all nine dance/level combinations, score guards and demo data ok');
