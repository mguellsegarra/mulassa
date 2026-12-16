// Unit tests for Mulassa Alchemy's active play time clock, 1.6 legacy reconstruction, and multi-device union merge.
import { reconstructSteps } from '../../src/jocs/games/alquimia/chain.js';
import assert from 'node:assert/strict';
import {
  createProgressLog, MAX_GAP_MS, MIN_STEP_MS, MIN_AVG_MS, AVG_AFTER, MAX_HINTS, LOG_KEY,
} from '../../src/jocs/games/alquimia/progress-log.js';
import { BASE, RECIPES } from '../../src/jocs/games/alquimia/recipes.js';
import { verifyProgress } from '../../supabase/functions/alchemy-score/verify.js';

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

  // Item 3: another user (recovered e-mail profile or recreated account) adopts the log with a new deviceId and cleared synced*/remote.
  reloaded.resume();
  t += 5_000;
  reloaded.recordDiscovery('nuvol', 'aigua', 'pluja'); // built on user-a's merged nuvol
  t += 5_000;
  reloaded.recordDiscovery('terra', 'aigua', 'fang'); // derivable on this browser alone
  const prevDev = reloaded.state().deviceId;
  const adopted = reloaded.pendingPayload('user-b');
  assert.notEqual(adopted, null, 'different uid adopts log so progress uploads');
  // user-b has none of user-a's merged elements: a step built on one would be refused (422 mismatch) on every later sync
  assert.deepEqual(adopted.steps.map(s => s[2]), ['fang'], 'adoption keeps only steps derivable from BASE');
  assert.notEqual(adopted.deviceId, prevDev, 'adoption assigns a fresh deviceId');
  assert.equal(reloaded.state().owner, 'user-b');
  assert.equal(reloaded.state().syncedCount, 0);
  assert.equal(reloaded.state().remote.length, 0);

  // Item 9: markSynced after a reset (stale deviceId) does not apply old counts.
  const stalePayload = reloaded.pendingPayload('user-b');
  reloaded.reset();
  assert.equal(reloaded.state().owner, null, 'reset clears owner');
  assert.equal(reloaded.state().steps.length, 0);
  assert.equal(reloaded.state().activeMs, 0);
  assert.equal(reloaded.state().localReset, true);
  assert.notEqual(reloaded.state().deviceId, adopted.deviceId);
  reloaded.markSynced(stalePayload, [...BASE, 'vapor']);
  assert.equal(reloaded.state().syncedCount, 0, 'stale markSynced after reset is ignored');
  assert.equal(reloaded.state().syncedMs, 0);
  const afterReset = reloaded.mergeRemote([...BASE, 'vapor', 'nuvol'], [...BASE], 'user-b');
  assert.equal(afterReset.merged, false);
  assert(st.getItem(LOG_KEY));
}

// 5. Item 1 & 10: resume() is a no-op while running; reset() while running keeps clock running; tap() starts a stopped clock.
{
  let t = 200_000;
  const st = memStorage();
  let n = 0;
  const log = createProgressLog(st, { now: () => t, uuid: () => `55555555-5555-4555-8555-55555555555${++n}` });
  log.syncFound(BASE);
  log.resume();
  t += 4_000;
  log.resume(); // already running: must NOT overwrite lastTickAt and drop the 4 s
  t += 3_000;
  log.recordDiscovery('foc', 'aigua', 'vapor');
  assert.equal(log.state().activeMs, 7_000, 'resume while running preserves elapsed time');

  // Reset while running resumes the clock for replay.
  log.reset();
  t += 6_000;
  log.recordDiscovery('foc', 'aigua', 'vapor');
  assert.equal(log.state().activeMs, 6_000, 'replay after reset counts time');

  // Pause stops clock; tap() starts a stopped clock so subsequent play counts time.
  log.pause();
  t += 30_000;
  log.tap();
  assert.equal(log.state().activeMs, 6_000, 'tap from stopped starts clock without counting paused gap');
  t += 4_000;
  log.recordDiscovery('terra', 'aigua', 'fang');
  assert.equal(log.state().activeMs, 10_000, 'time after tap is counted');
}

// 6. Item 4: two tabs sharing localStorage do not overwrite each other or flip timed=false.
{
  let t = 300_000;
  const st = memStorage();
  const tabA = createProgressLog(st, { now: () => t, uuid: () => '66666666-6666-4666-8666-666666666666' });
  tabA.syncFound(BASE);
  const tabB = createProgressLog(st, { now: () => t, uuid: () => '77777777-7777-4777-8777-777777777777' });
  tabB.syncFound(BASE);
  tabB.resume();
  t += 5_000;
  tabB.recordDiscovery('foc', 'aigua', 'vapor');

  // Tab A (stale in-memory copy) now discovers a second element.
  tabA.resume();
  t += 4_000;
  tabA.recordDiscovery('terra', 'aigua', 'fang');
  const s = tabA.state();
  assert.equal(s.timed, true, 'second tab keeps timed=true');
  assert.deepEqual(s.steps.map(x => x[2]), ['vapor', 'fang'], 'Tab A preserves Tab B discovery');
}

// 7. Item 5 & 11: raised pacing floors and startedAt date in payload.
{
  assert(MIN_STEP_MS >= 1200, 'MIN_STEP_MS raised to realistic floor');
  assert(MIN_AVG_MS >= 2500, 'MIN_AVG_MS raised to realistic floor');
  const st = memStorage();
  const ts = Date.UTC(2026, 11, 14, 12, 0, 0);
  const log = createProgressLog(st, { now: () => ts, uuid: () => '88888888-8888-4888-8888-888888888888' });
  log.syncFound(BASE);
  log.resume();
  log.recordDiscovery('foc', 'aigua', 'vapor');
  const p = log.pendingPayload('user-date');
  assert.match(p.startedAt, /^\d{4}-\d{2}-\d{2}$/, 'timed payload includes local YYYY-MM-DD startedAt');

  const st16 = memStorage();
  const log16 = createProgressLog(st16, { now: () => ts, uuid: () => '99999999-9999-4999-8999-999999999999' });
  log16.syncFound([...BASE, 'vapor']);
  assert.equal(log16.pendingPayload('user-16').startedAt, null, '1.6 legacy sends null startedAt');
}

// 8. Hints counter: monotonic, frozen at discoveryHints, persisted across reload, cleared on local reset.
{
  let t = 400_000;
  const st = memStorage();
  const log = createProgressLog(st, { now: () => t, uuid: () => 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' });
  log.syncFound(BASE);
  log.resume();
  t += 3_000;
  log.recordHint();
  assert.equal(log.state().hints, 1);
  assert.equal(log.state().discoveryHints, 0, 'discoveryHints stays 0 until a discovery');

  log.recordDiscovery('foc', 'aigua', 'vapor');
  assert.equal(log.state().discoveryHints, 1);
  assert.equal(log.pendingPayload('user-h').hints, 1);

  log.recordHint();
  assert.equal(log.state().hints, 2);
  assert.equal(log.state().discoveryHints, 1);

  const reloaded = createProgressLog(st, { now: () => t });
  assert.equal(reloaded.state().hints, 2);
  assert.equal(reloaded.state().discoveryHints, 1);
  reloaded.resume();
  t += 4_000;
  reloaded.recordDiscovery('terra', 'aigua', 'fang');
  assert.equal(reloaded.state().discoveryHints, 2);
  assert.equal(reloaded.pendingPayload('user-h').hints, 2);

  reloaded.reset();
  assert.equal(reloaded.state().hints, 0);
  assert.equal(reloaded.state().discoveryHints, 0);
  assert(MAX_HINTS >= 1000);
}

// 9. A shared browser: the new account's shelf drops what only the old one had, so nothing it finds is ever refused.
{
  let t = 500_000;
  const log = createProgressLog(memStorage(), { now: () => t });
  log.syncFound(BASE);
  let shelf = log.mergeRemote([...BASE, 'nuvol'], [...BASE], 'user-a').found;
  assert.equal(log.adoptOwner('user-a'), false);
  assert.equal(log.adoptOwner('user-b'), true);
  shelf = log.collected(shelf);
  assert(!shelf.includes('nuvol'), 'user-a\'s merged element leaves user-b\'s shelf: user-b can find it');
  log.resume();
  for (const step of [['aigua', 'vent', 'nuvol'], ['nuvol', 'aigua', 'pluja']]) { t += 5_000; assert(log.recordDiscovery(...step)); }
  const sent = verifyProgress(log.pendingPayload('user-b'));
  assert.equal(sent.ok, true);
  assert.equal(sent.timed, true);
  assert(sent.found.includes('pluja'));
}

// 9b. A log that holds an account's elements is never let go without an owner: the next account would inherit them.
{
  const log = createProgressLog(memStorage());
  log.syncFound(BASE);
  log.mergeRemote([...BASE, 'nuvol'], [...BASE], 'user-a');
  log.recordDiscovery('nuvol', 'aigua', 'pluja');
  log.unclaimOwner('user-a'); // its upload was refused: the session had changed
  assert.equal(log.adoptOwner('user-b'), true);
  assert.equal(log.pendingPayload('user-b'), null);
}

// 10. A log with a step the server refuses (built on another account's element) mends itself and is sent again whole.
{
  const st = memStorage();
  st.setItem(LOG_KEY, JSON.stringify({
    deviceId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', owner: 'user-b', timed: true, activeMs: 90_000, discoveryMs: 90_000,
    steps: [['nuvol', 'aigua', 'pluja'], ['terra', 'aigua', 'fang']], remote: [], syncedCount: 2, syncedMs: 90_000,
  }));
  const payload = createProgressLog(st).pendingPayload('user-b');
  assert.deepEqual(payload.steps, [['terra', 'aigua', 'fang']]);
  assert.equal(verifyProgress(payload).ok, true);
  // an element the server holds and the shelf already showed is the account's: steps on it stay
  const st2 = memStorage(), log = createProgressLog(st2);
  log.syncFound(BASE);
  log.mergeRemote([...BASE, 'nuvol'], [...BASE, 'nuvol'], 'user-b');
  log.recordDiscovery('nuvol', 'aigua', 'pluja');
  assert.equal(log.pendingPayload('user-b').steps.length, 1);
}

// 11. A shelf written over by another tab's older list comes back from the log; without an account nothing is dropped.
{
  const log = createProgressLog(memStorage());
  log.syncFound(BASE);
  log.recordDiscovery('foc', 'aigua', 'vapor');
  log.recordDiscovery('terra', 'aigua', 'fang');
  assert.deepEqual(new Set(log.collected([...BASE, 'fang', 'llamp'])), new Set([...BASE, 'vapor', 'fang', 'llamp']));
}

// 12. A browser that keeps nothing (full or blocked storage): the log and the shelf play on from memory.
{
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); }, removeItem() {} };
  const log = createProgressLog({ ...full, getItem: () => JSON.stringify({ deviceId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' }) });
  log.syncFound(BASE);
  log.recordDiscovery('foc', 'aigua', 'vapor');
  log.recordDiscovery('terra', 'aigua', 'fang');
  assert.deepEqual(log.state().steps.map(s => s[2]), ['vapor', 'fang']);
  globalThis.localStorage = full;
  const { stored, saveFound, wipeFound } = await import('../../src/jocs/games/alquimia/found-store.js');
  saveFound(['foc', 'vapor']);
  assert.deepEqual(stored(), ['foc', 'vapor']);
  wipeFound();
  assert.deepEqual(stored(), []);
  delete globalThis.localStorage;
}

console.log('alchemy progress: active clock, 60 s cap, legacy 1.6 untimed, multi-device merge and owner guard ok');
