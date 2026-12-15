// Unit tests for Mulassa Alchemy's active play time clock, 1.6 legacy reconstruction, and multi-device union merge.
import assert from 'node:assert/strict';
import {
  createProgressLog, reconstructSteps, MAX_GAP_MS, MIN_STEP_MS, MIN_AVG_MS, AVG_AFTER, LOG_KEY,
} from '../../src/jocs/games/alquimia/progress-log.js';
import { BASE, RECIPES } from '../../src/jocs/games/alquimia/recipes.js';

function memStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
  };
}

// 1. Active play time: only ticks while resumed, idle gaps clamped to 60 s, discoveryMs frozen until next discovery.
{
  let t = 1_000_000;
  const st = memStorage();
  const log = createProgressLog(st, { now: () => t, uuid: () => '11111111-1111-4111-8111-111111111111' });
  log.syncFound(BASE);
  assert.equal(log.state().timed, true);
  assert.equal(log.pendingPayload(), null, 'nothing discovered yet -> no payload');

  // Time spent before resume (menu / hidden) does not count.
  t += 120_000;
  log.tick();
  assert.equal(log.state().activeMs, 0);

  log.resume();
  t += 5_000;
  assert.equal(log.recordDiscovery('foc', 'aigua', 'vapor'), true);
  assert.equal(log.state().activeMs, 5_000);
  assert.equal(log.state().discoveryMs, 5_000);

  // Idle gap of 10 minutes while visible counts at most 60 s.
  t += 600_000;
  log.tick();
  assert.equal(log.state().activeMs, 5_000 + MAX_GAP_MS);
  assert.equal(log.state().discoveryMs, 5_000, 'discoveryMs stays frozen until a new discovery');

  // Pause stops the clock while hidden/in menu.
  log.pause();
  t += 300_000;
  log.resume();
  t += 10_000;
  assert.equal(log.recordDiscovery('terra', 'aigua', 'fang'), true);
  assert.equal(log.state().activeMs, 5_000 + MAX_GAP_MS + 10_000);
  assert.equal(log.state().discoveryMs, 5_000 + MAX_GAP_MS + 10_000);

  const p = log.pendingPayload('user-a');
  assert.equal(p.steps.length, 2);
  assert.equal(p.playMs, 5_000 + MAX_GAP_MS + 10_000);
  assert.equal(p.timed, true);
}

// 2. Client pacing floor guarantees rapid honest play never fails server pacing checks.
{
  let t = 10_000;
  const st = memStorage();
  const log = createProgressLog(st, { now: () => t, uuid: () => '22222222-2222-4222-8222-222222222222' });
  log.syncFound(BASE);
  log.resume();
  const allSteps = reconstructSteps([...new Set(RECIPES.map(r => r[2]))]);
  assert(allSteps.length >= AVG_AFTER);
  for (let i = 0; i < AVG_AFTER; i++) {
    t += 100; // faster than MIN_STEP_MS
    const [a, b, r] = allSteps[i];
    log.recordDiscovery(a, b, r);
  }
  assert(log.state().discoveryMs >= AVG_AFTER * MIN_AVG_MS, 'client enforces average pacing floor');
  assert(log.state().discoveryMs >= AVG_AFTER * MIN_STEP_MS);
}

// 3. Legacy 1.6 progress (found without log): untimed, topological chain reconstructed.
{
  const st = memStorage();
  const log = createProgressLog(st, { uuid: () => '33333333-3333-4333-8333-333333333333' });
  log.syncFound([...BASE, 'vapor', 'fang', 'nuvol', 'pluja']);
  const s = log.state();
  assert.equal(s.timed, false);
  assert.equal(s.discoveryMs, null);
  assert.equal(s.steps.length, 4);
  const p = log.pendingPayload('user-16');
  assert.equal(p.timed, false);
  assert.equal(p.playMs, null);
}

// 4. Multi-device union merge + owner isolation + local reset.
{
  let t = 50_000;
  const st = memStorage();
  const log = createProgressLog(st, { now: () => t, uuid: () => '44444444-4444-4444-8444-444444444444' });
  log.syncFound(BASE);
  // Device B signs in and receives elements discovered on Device A.
  const merged = log.mergeRemote([...BASE, 'vapor', 'nuvol'], [...BASE], 'user-a');
  assert.equal(merged.merged, true);
  assert.deepEqual(new Set(merged.found), new Set([...BASE, 'vapor', 'nuvol']));
  assert.equal(log.state().timed, true, 'remote elements do not mark device untimed');
  assert.equal(log.state().activeMs, 0, 'remote elements do not inflate local activeMs');

  // Reloading after merge keeps timed = true because remote ids are tracked.
  const reloaded = createProgressLog(st, { now: () => t });
  reloaded.syncFound(merged.found);
  assert.equal(reloaded.state().timed, true);

  // Another user on the same device cannot claim or upload user-a's progress.
  reloaded.resume();
  t += 5_000;
  reloaded.recordDiscovery('nuvol', 'aigua', 'pluja');
  assert.equal(reloaded.pendingPayload('user-b'), null);
  assert.notEqual(reloaded.pendingPayload('user-a'), null);

  // Local reset clears local steps/time and sets localReset so remote merge does not overwrite replay.
  reloaded.reset();
  assert.equal(reloaded.state().steps.length, 0);
  assert.equal(reloaded.state().activeMs, 0);
  assert.equal(reloaded.state().localReset, true);
  assert.notEqual(reloaded.state().deviceId, '44444444-4444-4444-8444-444444444444');
  const afterReset = reloaded.mergeRemote([...BASE, 'vapor', 'nuvol'], [...BASE], 'user-a');
  assert.equal(afterReset.merged, false);
  assert(st.getItem(LOG_KEY));
}

console.log('alchemy progress: active clock, 60 s cap, legacy 1.6 untimed, multi-device merge and owner guard ok');
