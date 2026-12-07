import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, send, step, replay, solve, openings } from '../../src/jocs/games/pixel-fire/sim.js';

test('a diable shoots only the first block of its lane, and only when it is its colour', () => {
  // From below, column 0 shows the yellow block: the red diable must not shoot through it, but from the right side the
  // top row shows red.
  const s = createSim({ art: ['r', 'y'], belt: 5, wait: 5, queues: [[{ color: 'r', ammo: 1 }, { color: 'y', ammo: 1 }]] });
  send(s, { col: 0 }); step(s);
  assert.deepEqual(s.board.cells, [['r'], ['y']]);
  while (s.belt.length) step(s);
  assert.deepEqual(s.board.cells, [[null], ['y']]);
  assert.equal(s.waiting.length, 0); // its last shot spent, it leaves the belt instead of waiting
});

test('a full waiting area loses the level when one more diable comes back', () => {
  // the yellow block hides inside a red ring, so both yellow diables come back with their shot
  const r = replay({ art: ['rrr', 'ryr', 'rrr'], belt: 5, wait: 1, queues: [[{ color: 'y', ammo: 1 }], [{ color: 'y', ammo: 1 }]] }, [{ col: 0 }, { col: 1 }]);
  assert.equal(r.over, 'lost');
});

test('the solver wins a level, and its move log replays to the same win', () => {
  // two colours in two queues, each colour split over two diables, the yellow hidden behind the red from below
  const level = { art: ['yyyy', 'rrrr', 'rrrr'], belt: 5, wait: 5,
    queues: [[{ color: 'r', ammo: 4 }, { color: 'y', ammo: 2 }], [{ color: 'r', ammo: 4 }, { color: 'y', ammo: 2 }]] };
  const r = solve(level);
  assert.equal(r.result, 'won');
  assert.equal(replay(level, r.moves).over, 'won');
});

test('the solver says when no order wins, and which first taps still can', () => {
  // With the red short of a shot, nothing wins; with one diable per colour, either can go first.
  assert.equal(solve({ art: ['ry'], belt: 5, wait: 5, queues: [[{ color: 'r', ammo: 1 }], [{ color: 'y', ammo: 1 }]] }).result, 'won');
  assert.equal(solve({ art: ['rr'], belt: 5, wait: 5, queues: [[{ color: 'r', ammo: 1 }]] }).result, 'lost');
  const first = openings({ art: ['ry'], belt: 5, wait: 5, queues: [[{ color: 'r', ammo: 1 }], [{ color: 'y', ammo: 1 }]] });
  assert.deepEqual(first.map((o) => [o.color, o.result]), [['r', 'won'], ['y', 'won']]);
});

test('the solver parks a diable that cannot shoot yet, to reach the hammer behind it', () => {
  // the only pixel lies under wood, and the hammer that breaks it stands behind the diable of its colour; only the parking playouts run
  const level = { art: ['o'], belt: 5, wait: 5, slabs: [{ kind: 'wood', c: 0, r: 0, w: 1, h: 1, size: 1, hp: 1 }],
    queues: [[{ color: 'o', ammo: 1 }, { color: '#', ammo: 1, hammer: true }]] };
  const only = { budget: 0, looks: [], beams: [] }, r = solve(level, only);
  assert.equal(r.result, 'won');
  assert.equal(replay(level, r.moves).over, 'won');
  assert.equal(solve(level, { ...only, parks: 0 }).result, 'unknown');
});
