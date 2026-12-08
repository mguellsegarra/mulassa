import test from 'node:test';
import assert from 'node:assert/strict';

// particles.js paints its spark texture on a canvas when made: a stand-in that accepts any call
const fake = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : fake()), apply: () => fake(), set: () => true });
globalThis.document = { createElement: () => fake() };
const THREE = await import('three');
const { createParticles } = await import('../../src/jocs/games/pixel-fire/particles.js');

// lit colour of spark i in the Points' colour buffer
const colourAt = (pts, i) => new THREE.Color().fromArray(pts.geometry.attributes.color.array, i * 3);

// The owner asked for a popped block's chips as sparks of its own colour (8 Dec 2026), not cubes
test("a block's burst throws sparks of its colour", () => {
  const p = createParticles(new THREE.Scene());
  p.burstColour(new THREE.Vector3(), '#0099fe', 7);
  p.step(0.3); // past the white-hot start
  assert.equal(p.sparks.geometry.drawRange.count, 7);
  const c = colourAt(p.sparks, 0);
  assert.ok(c.b > c.r && c.b > c.g * 0.9, `a blue block's spark reads ${c.getHexString()}`);
});

// sparks add light: a black block's would vanish on the night square
test("a dark block's sparks still show", () => {
  const random = Math.random;
  Math.random = () => 0.5; // a 0.7 s spark, so the check reads it at the same point of its life
  try {
    const p = createParticles(new THREE.Scene());
    p.burstColour(new THREE.Vector3(), '#2a1d18', 1);
    p.step(0.3);
    const l = colourAt(p.sparks, 0).getHSL({}).l;
    assert.ok(l > 0.35, `a black block's spark is only ${l.toFixed(2)} light`);
  } finally { Math.random = random; }
});
