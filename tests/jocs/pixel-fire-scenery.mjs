import test from 'node:test';
import assert from 'node:assert/strict';

// braser.js and props.js draw canvases and load textures when made: a stand-in DOM that accepts any call
const fake = () => new Proxy(function () {}, { get: (t, k) => (k === 'width' || k === 'height' ? 64 : k === Symbol.toPrimitive ? () => 0 : fake()), apply: () => fake(), set: () => true });
globalThis.document = { createElement: () => fake(), createElementNS: () => fake(), documentElement: { classList: { contains: () => false } } };
globalThis.location = { href: 'http://localhost/', search: '' };
globalThis.matchMedia = () => ({ matches: true });
const THREE = await import('three');
const { REF, ROW } = await import('../../src/jocs/games/pixel-fire/stage.js');
const { createBraser, braserBelly } = await import('../../src/jocs/games/pixel-fire/braser.js');
const { createProps } = await import('../../src/jocs/games/pixel-fire/props.js');

// the world game.js lays out for a phone screen and a 20-wide drawing
function worldFor(width, height) {
  globalThis.innerWidth = width; globalThis.innerHeight = height;
  const w = Math.min(width, height * REF.aspect), u = 20 / (REF.board * w);
  const dz = (fy) => ((fy - REF.beltMidY) * height * u) * ROW;
  return { u, ds: REF.diable * w * u, pitch: REF.pitch * w * u, slotZ: dz(REF.slotY), slotH: REF.slotH * w * u };
}
const PHONES = [[320, 568], [375, 667], [393, 852], [430, 932]];

// The owner asked for the belt counter centred on the plain plate on the cauldron's belly, at every screen size
test('the belt counter sits on the same spot of the braser on every phone', () => {
  const at = PHONES.map(([w, h]) => {
    const world = worldFor(w, h), level = new THREE.Group(), braser = createBraser();
    braser.step(0, { world, level }, new THREE.PerspectiveCamera());
    const basket = level.children.find((s) => s.renderOrder === -1), box = braserBelly(world);
    assert.ok(Math.abs(box.x - basket.position.x) < 1e-9, `${w}: the counter is off the braser's middle`);
    assert.ok(box.w < basket.scale.x, `${w}: the counter is wider than the braser`);
    return (basket.position.z - box.z) / ROW / basket.scale.y; // its height on the braser, of the art's height
  });
  assert.ok(at.every((k) => Math.abs(k - at[0]) < 1e-9), `the counter moves on the braser: ${at}`);
  assert.ok(at[0] > 0.15 && at[0] < 0.5, `the counter is not on the belly: ${at[0]}`);
});

// A barrier stands outside the outermost queue: where the queues leave no room it is hidden, never drawn over them
test('the barriers make way for the queues', () => {
  const world = worldFor(393, 852), shown = (n) => {
    const level = new THREE.Group();
    createProps().mount(level, world, n);
    return level.children.map((s) => s.visible);
  };
  assert.deepEqual(shown(2), [true, true]);
  assert.deepEqual(shown(5), [false, false]);
  const level = new THREE.Group();
  createProps().mount(level, world, 2);
  const inner = (1 / 2) * world.pitch + 0.75 * world.ds; // the outer queue's reach, as props.js's REACH
  for (const s of level.children) assert.ok(Math.abs(s.position.x) - s.scale.x / 2 >= inner - 1e-9, 'a barrier overlaps a queue');
});
