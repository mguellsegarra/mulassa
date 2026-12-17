// Unit tests for Mulassa Alchemy's server-side verification (supabase/functions/alchemy-score/verify.js)
// and sim/ file parity (tools/jocs/alchemy-sim.mjs).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALCHEMY_SIM } from '../../tools/jocs/alchemy-sim.mjs';
import { BASE, RECIPES, VALLS } from '../../src/jocs/games/alquimia/recipes.js';
import { reconstructSteps } from '../../src/jocs/games/alquimia/chain.js';
import { RULES_VERSION, MIN_STEP_MS, MIN_AVG_MS, AVG_AFTER, MAX_HINTS } from '../../src/jocs/games/alquimia/progress-log.js';
import { verifyProgress } from '../../supabase/functions/alchemy-score/verify.js';

// 1. Exact byte parity between client files and edge function sim/ copies.
for (const f of ALCHEMY_SIM) {
  const page = readFileSync(new URL(`../../src/jocs/games/alquimia/${f}`, import.meta.url), 'utf8');
  const server = readFileSync(new URL(`../../supabase/functions/alchemy-score/sim/${f}`, import.meta.url), 'utf8');
  assert.equal(server, page, `${f}: server copy differs; run node tools/jocs/alchemy-sim.mjs`);
}

const DEV1 = '11111111-1111-4111-8111-111111111111';
const allTargets = [...new Set(RECIPES.map(r => r[2]))];
const fullChain = reconstructSteps(allTargets);
assert.equal(fullChain.length + BASE.length, 211, 'every element is reachable from BASE');

// 2. Full 211-element valid chain passes and computes exact element + Valls counts.
{
  const res = verifyProgress({
    v: RULES_VERSION,
    deviceId: DEV1,
    steps: fullChain,
    playMs: fullChain.length * MIN_AVG_MS + 10_000,
    hints: 3,
    timed: true,
  });
  assert.equal(res.ok, true);
  assert.equal(res.elements, 211);
  assert.equal(res.valls, VALLS.size);
  assert.equal(res.hints, 3);
  assert.equal(res.newCount, 207);
}

// 3. Multi-device incremental sync: device 2 crafts using ingredients already in server.found.
{
  const res = verifyProgress(
    { v: RULES_VERSION, deviceId: '22222222-2222-4222-8222-222222222222', steps: [['nuvol', 'aigua', 'pluja']], playMs: 4000, hints: 0, timed: true },
    { found: [...BASE, 'nuvol'], devicePlayMs: 0, deviceTimed: true },
  );
  assert.equal(res.ok, true);
  assert.equal(res.elements, 6);
  assert.equal(res.hints, 0);
  assert.equal(res.newCount, 1);
}

// 4. Legacy 1.6 untimed payload passes with playMs: null.
{
  const res = verifyProgress({
    v: RULES_VERSION,
    deviceId: DEV1,
    steps: [['foc', 'aigua', 'vapor'], ['terra', 'aigua', 'fang']],
    playMs: null,
    hints: 0,
    timed: false,
  });
  assert.equal(res.ok, true);
  assert.equal(res.timed, false);
  assert.equal(res.playMs, null);
  assert.equal(res.hints, 0);
  assert.equal(res.elements, 6);
}

// 5. Tampered / implausible payloads are rejected.
const no = (body, expected, why, server) => assert.equal(verifyProgress(body, server).error, expected, why);
no(null, 'invalid', 'null body');
no({ v: RULES_VERSION + 1, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 2000, hints: 0, timed: true }, 'version', 'bad version');
no({ v: RULES_VERSION, deviceId: 'not-a-uuid', steps: [['foc', 'aigua', 'vapor']], playMs: 2000, hints: 0, timed: true }, 'invalid', 'bad uuid');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 2000, timed: true }, 'invalid', 'missing hints');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 2000, hints: -1, timed: true }, 'invalid', 'negative hints');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 2000, hints: MAX_HINTS + 1, timed: true }, 'invalid', 'hints over MAX_HINTS');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'foc']], playMs: 2000, hints: 0, timed: true }, 'invalid', 'base element as result');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor'], ['foc', 'aigua', 'vapor']], playMs: 4000, hints: 0, timed: true }, 'invalid', 'duplicate step');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['nuvol', 'aigua', 'pluja']], playMs: 2000, hints: 0, timed: true }, 'mismatch', 'unreachable ingredient');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'terra', 'pluja']], playMs: 2000, hints: 0, timed: true }, 'mismatch', 'non-existent recipe');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 1000, hints: 0, timed: false }, 'invalid', 'untimed must have playMs: null');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: MIN_STEP_MS - 1, hints: 0, timed: true }, 'implausible', 'faster than MIN_STEP_MS');
no({ v: RULES_VERSION, deviceId: DEV1, steps: fullChain.slice(0, AVG_AFTER), playMs: AVG_AFTER * MIN_AVG_MS - 1, hints: 0, timed: true }, 'implausible', 'faster than MIN_AVG_MS at AVG_AFTER');
no(
  { v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 2000, hints: 0, timed: true },
  'implausible',
  'playMs went backwards on same device',
  { found: [...BASE], devicePlayMs: 5000, deviceTimed: true },
);
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 2000, hints: 0, timed: true, startedAt: '2026-02-30' }, 'invalid', 'non-existent calendar date');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 2000, hints: 0, timed: true, startedAt: 'bad' }, 'invalid', 'malformed startedAt');

// 6. Valid startedAt is preserved; null/omitted becomes null.
{
  const withDate = verifyProgress({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 2000, hints: 0, timed: true, startedAt: '2026-12-14' });
  assert.equal(withDate.ok, true);
  assert.equal(withDate.startedAt, '2026-12-14');
  const noDate = verifyProgress({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 2000, hints: 0, timed: true });
  assert.equal(noDate.ok, true);
  assert.equal(noDate.startedAt, null);
}

// 7. Item 15: index.ts validates deviceId UUID syntax before calling alchemy_gate (422, not 503).
{
  const idx = readFileSync(new URL('../../supabase/functions/alchemy-score/index.ts', import.meta.url), 'utf8');
  assert.match(idx, /UUID_RE\.test\(deviceId\)[\s\S]*alchemy_gate/, 'index.ts validates UUID before alchemy_gate');
}

// 8. A save from before a recipe changed still syncs: its log resends the retired way (Bou + Aigua → Bou de Valls, 1.7.3).
{
  const oldChain = fullChain.map(s => (s[2] === 'bouvalls' ? ['bou', 'aigua', 'bouvalls'] : s));
  assert(!RECIPES.some(([a, b, r]) => r === 'bouvalls' && [a, b].includes('aigua')), 'the game no longer offers Bou + Aigua');
  const old = verifyProgress({ v: RULES_VERSION, deviceId: DEV1, steps: oldChain, playMs: oldChain.length * MIN_AVG_MS + 10_000, hints: 0, timed: true });
  assert.equal(old.ok, true, `an older save's log is accepted, not rejected as ${old.error}`);
  const made = verifyProgress({ v: RULES_VERSION, deviceId: DEV1, steps: [['aigua', 'terra', 'bouvalls']], playMs: 5000, hints: 0, timed: true }, { found: ['bou'], devicePlayMs: 0, deviceTimed: true });
  assert.equal(made.error, 'mismatch', 'a retired way only covers its own pair');
}

console.log('alchemy verify: sim parity, full 211 chain, multi-device sync, legacy untimed and anti-cheat checks ok');
