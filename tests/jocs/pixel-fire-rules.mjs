import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, groupFor, send, step, stuck } from '../../src/jocs/games/pixel-fire/sim.js';

const run = (s) => { const ev = []; while (!s.over && s.belt.length) ev.push(...step(s)); return ev; };

test('a diable back with shots left but nothing of its colour on the board leaves instead of taking a slot', () => {
  const s = createSim({ art: ['r'], belt: 5, wait: 5, queues: [[{ color: 'y', ammo: 2 }, { color: 'r', ammo: 1 }]] });
  send(s, { col: 0 });
  const ev = run(s);
  assert.ok(ev.some((e) => e.back && e.gone));
  assert.equal(s.waiting.length, 0);
});

test('a locked diable cannot go until the burning frees its key', () => {
  // the key is the hole in the middle of a red ring; burning the ring opens a path from it to the edge
  // (a yellow block left over keeps the level going)
  const level = { art: ['rrr.', 'r.r.', 'rrry'], keys: [[[1, 1]]], belt: 5, wait: 5,
    queues: [[{ color: 'r', ammo: 8 }], [{ color: 'y', ammo: 1, locked: true }]] };
  const s = createSim(level);
  assert.equal(groupFor(s, { col: 1 }), null);
  send(s, { col: 0 });
  const ev = run(s);
  assert.ok(ev.some((e) => e.key != null));
  assert.notEqual(groupFor(s, { col: 1 }), null);
});

test('linked diables go onto the belt together, one spacing apart', () => {
  const s = createSim({ art: ['rr'], belt: 5, wait: 5,
    queues: [[{ color: 'r', ammo: 1, link: 1 }, { color: 'r', ammo: 1, link: 1 }]] });
  assert.ok(send(s, { col: 0 }));
  assert.deepEqual(s.belt.map((d) => d.pos), [-s.spacing, -2 * s.spacing]);
  assert.equal(s.cols[0].length, 0);
});

test('the level is lost early when every slot is taken and no diable can burn a block', () => {
  // the yellow block sits inside a red ring: the waiting yellow diable cannot reach it, a red one could
  const level = (queues) => ({ art: ['rrr', 'ryr', 'rrr'], belt: 5, wait: 1, queues });
  const s = createSim(level([[{ color: 'y', ammo: 1 }]]));
  s.waiting.push(s.cols[0].shift());
  assert.equal(stuck(s), true);
  const t = createSim(level([[{ color: 'y', ammo: 1 }, { color: 'r', ammo: 8 }]]));
  t.waiting.push(t.cols[0].shift());
  assert.equal(stuck(t), false);
});

test('a freed key opens the lock nearest the front of any queue, not the next lock of the leftmost queue', () => {
  // once the red goes, queue 0's lock stands second and queue 1's at its head: the key opens queue 1's
  const s = createSim({ art: ['rrr.', 'r.r.', 'rrry'], keys: [[[1, 1]]], belt: 5, wait: 5, queues: [
    [{ color: 'r', ammo: 8 }, { color: 'y', ammo: 1 }, { color: 'y', ammo: 1, locked: true }],
    [{ color: 'y', ammo: 1, locked: true }],
  ] });
  send(s, { col: 0 });
  run(s);
  assert.equal(s.cols[1][0].locked, undefined);
  assert.equal(s.cols[0][1].locked, true);
});
