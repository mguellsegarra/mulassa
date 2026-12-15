// Unit tests for Mulassa Alchemy's server-side verification (supabase/functions/alchemy-score/verify.js)
// and sim/ file parity (tools/jocs/alchemy-sim.mjs).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALCHEMY_SIM } from '../../tools/jocs/alchemy-sim.mjs';
import { BASE, RECIPES, VALLS } from '../../src/jocs/games/alquimia/recipes.js';
import { reconstructSteps, RULES_VERSION, MIN_STEP_MS, MIN_AVG_MS, AVG_AFTER } from '../../src/jocs/games/alquimia/progress-log.js';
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
    timed: true,
  });
  assert.equal(res.ok, true);
  assert.equal(res.elements, 211);
  assert.equal(res.valls, VALLS.size);
  assert.equal(res.newCount, 207);
}

// 3. Multi-device incremental sync: device 2 crafts using ingredients already in server.found.
{
  const res = verifyProgress(
    { v: RULES_VERSION, deviceId: '22222222-2222-4222-8222-222222222222', steps: [['nuvol', 'aigua', 'pluja']], playMs: 4000, timed: true },
    { found: [...BASE, 'nuvol'], devicePlayMs: 0, deviceTimed: true },
  );
  assert.equal(res.ok, true);
  assert.equal(res.elements, 6);
  assert.equal(res.newCount, 1);
}

// 4. Legacy 1.6 untimed payload passes with playMs: null.
{
  const res = verifyProgress({
    v: RULES_VERSION,
    deviceId: DEV1,
    steps: [['foc', 'aigua', 'vapor'], ['terra', 'aigua', 'fang']],
    playMs: null,
    timed: false,
  });
  assert.equal(res.ok, true);
  assert.equal(res.timed, false);
  assert.equal(res.playMs, null);
  assert.equal(res.elements, 6);
}

// 5. Tampered / implausible payloads are rejected.
const no = (body, expected, why, server) => assert.equal(verifyProgress(body, server).error, expected, why);
no(null, 'invalid', 'null body');
no({ v: RULES_VERSION + 1, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 2000, timed: true }, 'version', 'bad version');
no({ v: RULES_VERSION, deviceId: 'not-a-uuid', steps: [['foc', 'aigua', 'vapor']], playMs: 2000, timed: true }, 'invalid', 'bad uuid');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'foc']], playMs: 2000, timed: true }, 'invalid', 'base element as result');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor'], ['foc', 'aigua', 'vapor']], playMs: 4000, timed: true }, 'invalid', 'duplicate step');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['nuvol', 'aigua', 'pluja']], playMs: 2000, timed: true }, 'mismatch', 'unreachable ingredient');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'terra', 'pluja']], playMs: 2000, timed: true }, 'mismatch', 'non-existent recipe');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 1000, timed: false }, 'invalid', 'untimed must have playMs: null');
no({ v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: MIN_STEP_MS - 1, timed: true }, 'implausible', 'faster than MIN_STEP_MS');
no({ v: RULES_VERSION, deviceId: DEV1, steps: fullChain.slice(0, AVG_AFTER), playMs: AVG_AFTER * MIN_AVG_MS - 1, timed: true }, 'implausible', 'faster than MIN_AVG_MS at AVG_AFTER');
no(
  { v: RULES_VERSION, deviceId: DEV1, steps: [['foc', 'aigua', 'vapor']], playMs: 2000, timed: true },
  'implausible',
  'playMs went backwards on same device',
  { found: [...BASE], devicePlayMs: 5000, deviceTimed: true },
);

console.log('alchemy verify: sim parity, full 211 chain, multi-device sync, legacy untimed and anti-cheat checks ok');
