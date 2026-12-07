import test from 'node:test';
import assert from 'node:assert/strict';

// progress.js reads the URL and localStorage when it loads: a plain page with an empty store
const mem = new Map();
globalThis.location = { search: '' };
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { pfStartIndex, pfReached, pfReachedIndex, pfPick } = await import('../../src/jocs/games/pixel-fire/progress.js');
const list = Array(5);

test('a win unlocks the next level, never goes back and stops at the last one', () => {
  assert.equal(pfStartIndex(list), 0);
  pfReached(3, list.length);
  pfReached(1, list.length); // replaying an earlier level
  assert.equal(pfReachedIndex(), 3);
  assert.equal(pfStartIndex(list), 3);
  pfReached(5, list.length); // the last level's win
  assert.equal(pfReachedIndex(), 4);
});

test('a level picked in the selector is where the board starts', () => {
  pfPick(1);
  assert.equal(pfStartIndex(list), 1);
  pfPick(9);
  assert.equal(pfStartIndex(list), 4);
});
