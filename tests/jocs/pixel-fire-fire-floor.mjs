import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOOR_VERT, FLOOR_FRAG, EMBER_VERT, EMBER_FRAG, EMBERS, emberSeeds } from '../../src/jocs/games/pixel-fire/fireFloorGlsl.js';

// The home (bare WebGL) and the board (three.js) draw these same shaders: both feed uRes and uT and the same sparks.
test('the fire floor gives the home and the board the same sparks and uniforms', () => {
  const seeds = emberSeeds();
  assert.equal(seeds.length, EMBERS * 4);
  assert.deepEqual(emberSeeds(), seeds, 'the seeds change between calls');
  assert.ok(seeds.every((v) => v > 0 && v < 1));
  for (const src of [FLOOR_FRAG, EMBER_VERT]) for (const u of ['uRes', 'uT']) assert.ok(src.includes(u), `${u} missing`);
  assert.ok(FLOOR_VERT.includes('attribute vec3 position') && EMBER_VERT.includes('attribute vec4 aSeed'));
});

// GLSL ES 1.00 has no forward references: a constant used above its declaration only fails on the phone's compiler.
test('each shader constant is declared before its first use', () => {
  for (const src of [FLOOR_FRAG, EMBER_VERT, EMBER_FRAG]) {
    for (const [, name] of src.matchAll(/const \w+ (\w+)\b/g)) {
      const first = src.search(new RegExp(`\\b${name}\\b`));
      assert.match(src.slice(0, first).split('\n').pop(), /const \w+ $/, `${name} is used before it is declared`);
    }
  }
});
