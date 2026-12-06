import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoard, levelQueues, ammoMismatch, linkedGroup } from '../../src/jocs/games/pixel-fire/logic.js';

test('hand-written queues are used as written, and a wrong count is reported per colour', () => {
  const level = { art: ['rr', 'ry'], queues: [[{ color: 'r', ammo: 2 }], [{ color: 'y', ammo: 2 }]] };
  const board = createBoard(level.art);
  assert.equal(levelQueues(board, level), level.queues);
  assert.deepEqual(ammoMismatch(board, level.queues), { r: 1, y: -1 });
});

test('a linked pair goes together only once both stand at the head of the queues', () => {
  const a = { link: 0 }, b = { link: 0 }, x = {};
  assert.equal(linkedGroup(a, [[a], [x, b]], []), null);
  assert.deepEqual(linkedGroup(a, [[a], [b, x]], []), [a, b]);
  assert.deepEqual(linkedGroup(a, [[a, b, x]], []), [a, b]); // one right behind the other in the same queue
  assert.deepEqual(linkedGroup(x, [[x]], []), [x]);
  assert.equal(linkedGroup(a, [[x], [b]], [a]), null); // its mate is still queued
});
