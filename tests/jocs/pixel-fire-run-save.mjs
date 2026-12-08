import test from 'node:test';
import assert from 'node:assert/strict';

// progress.js reads the saved run when it loads: a page reloaded mid-level, with a run left in the store
const KEY = 'jocs.pixelFire.run';
const mem = new Map([[KEY, JSON.stringify({ id: 'b', li: 2, moves: [{ tick: 0, col: 0 }, { tick: 4, wait: 0 }], tick: 9 })]]);
globalThis.location = { search: '' };
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { savedRunLevel, beginRun, noteMove, noteTick, endRun } = await import('../../src/jocs/games/pixel-fire/progress.js');
const stored = () => JSON.parse(mem.get(KEY) ?? 'null');

test('a reloaded page goes back to the saved level, and replays its taps once', () => {
  assert.equal(savedRunLevel(), 2);
  const back = beginRun('b', 2);
  assert.deepEqual(back.moves, [{ tick: 0, col: 0 }, { tick: 4, wait: 0 }]);
  assert.equal(back.tick, 9);
  assert.equal(beginRun('b', 2), null); // a restart of the same level starts clean
  assert.equal(savedRunLevel(), null);
});

test('each tap is kept with its tick, a pause keeps its tick, and the end of the level forgets the run', () => {
  beginRun('c', 3);
  noteMove(5, { col: 1 });
  noteTick(12); // the phone locks: the game pauses here
  noteTick(7); // a tick never goes back
  assert.deepEqual(stored(), { id: 'c', li: 3, l: null, moves: [{ tick: 5, col: 1 }], tick: 12 });
  endRun();
  assert.equal(stored(), null);
});

test('a test link (?l=) goes back to the run it opened, even on a later level, and another link starts clean', async () => {
  const boot = async (search, save) => {
    mem.set(KEY, JSON.stringify(save)); globalThis.location = { search };
    return (await import(`../../src/jocs/games/pixel-fire/progress.js?${search}${Math.random()}`)).savedRunLevel();
  };
  assert.equal(await boot('?l=0', { id: 'b', li: 2, l: '0', moves: [], tick: 9 }), 2);
  assert.equal(await boot('?l=4', { id: 'b', li: 2, l: '0', moves: [], tick: 9 }), null);
  assert.equal(await boot('?l=0', { id: 'b', li: 2, moves: [], tick: 9 }), null); // a run opened from the home
});
