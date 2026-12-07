// Dev only: writes pf-levels/unlocks.json, the level that first brings each mechanic, for the level path's medallions.
// `level` is the number the game shows (the position among the playable levels), `fileN` the file's. Run after pf-export.mjs:
// node tools/dev/pixel-fire/pf-unlocks.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { levelMechanics } from '../../../src/jocs/games/pixel-fire/mechanics.js';

const dir = new URL('./pf-levels/', import.meta.url);
const read = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
const first = new Map();
read('index.json').filter((l) => !l.missing.length).forEach(({ n }, i) => {
  for (const id of levelMechanics(read(`${n}.json`))) if (!first.has(id)) first.set(id, { id, level: i + 1, fileN: n });
});
const unlocks = [...first.values()].sort((a, b) => a.level - b.level);
assert.ok(unlocks.length, 'no level brings a mechanic: is pf-levels/ empty?');
writeFileSync(new URL('unlocks.json', dir), JSON.stringify(unlocks));
console.log(unlocks.map((u) => `${u.id} ${u.level}`).join(', '));
