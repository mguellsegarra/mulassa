import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { levelMechanics } from '../../src/jocs/games/pixel-fire/mechanics.js';

const dir = new URL('../../tools/dev/pixel-fire/pf-levels/', import.meta.url);
const read = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));

// The path's medallions read unlocks.json: a level or mechanic change without rerunning pf-unlocks.mjs would tease the wrong level.
test('unlocks.json names the first playable level that brings each mechanic, numbered as the game shows it', () => {
  const playable = read('index.json').filter((l) => !l.missing.length);
  for (const { id, level, fileN } of read('unlocks.json')) {
    assert.equal(playable[level - 1].n, fileN, `${id}: game level ${level} is not file ${fileN}`);
    assert.ok(levelMechanics(read(`${fileN}.json`)).includes(id), `${id} is not in level ${level}`);
    for (const { n } of playable.slice(0, level - 1)) assert.ok(!levelMechanics(read(`${n}.json`)).includes(id), `${id} already comes in file ${n}`);
  }
});
