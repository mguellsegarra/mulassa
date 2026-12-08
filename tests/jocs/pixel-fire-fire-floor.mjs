import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOOR_VERT, FLOOR_FRAG } from '../../src/jocs/games/pixel-fire/fireFloorGlsl.js';

// The home (bare WebGL) and the board (three.js) draw this same shader: both feed it uRes, and only the board adds the belt.
test('the felt ground takes the uniforms its two drawers feed it', () => {
  assert.ok(FLOOR_VERT.includes('attribute vec3 position'));
  assert.match(FLOOR_FRAG, /uniform vec2 uRes/);
  assert.match(FLOOR_FRAG, /#ifdef BELT\s+uniform vec4 uBelt; uniform vec2 uBeltR;/);
  assert.doesNotMatch(FLOOR_FRAG, /\buT\b/, 'the felt is still: no clock uniform nobody needs');
});

// GLSL ES 1.00 has no forward references: a constant used above its declaration only fails on the phone's compiler.
test('each shader constant is declared before its first use', () => {
  for (const [, name] of FLOOR_FRAG.matchAll(/const \w+ (\w+)\b/g)) {
    const first = FLOOR_FRAG.search(new RegExp(`\\b${name}\\b`));
    assert.match(FLOOR_FRAG.slice(0, first).split('\n').pop(), /const \w+ $/, `${name} is used before it is declared`);
  }
});
