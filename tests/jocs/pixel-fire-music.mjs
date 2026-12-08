// Pixel Fire's music (src/jocs/games/pixel-fire/music.js, files from tools/music/pixel-fire/build_music.py): every tune
// it imports has its file and its loop point, and each loop is its whole number of bars from the first note
// (a loop point off by a beat is heard as a stumble at every turn).
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const dir = new URL('../../src/jocs/games/pixel-fire/', import.meta.url);
const loops = JSON.parse(readFileSync(new URL('music.json', dir), 'utf8'));
const src = readFileSync(new URL('music.js', dir), 'utf8');
const files = [...src.matchAll(/from '\.\/(music-[\w-]+\.mp3)\?url'/g)].map(m => m[1]);

assert.deepEqual(files, ['music-menu.mp3', 'music-joc-1.mp3', 'music-joc-2.mp3', 'music-joc-3.mp3']);
for (const f of files) assert.ok(existsSync(new URL(f, dir)), f);
assert.equal(loops.joc.length, files.length - 1, 'a loop point for each tune in play');
// [loop, bars, BPM]: Banyetes for the home and level 1, Caliu, Espurnes
for (const [loop, bars, bpm] of [[loops.menu, 72, 104], [loops.joc[0], 72, 104], [loops.joc[1], 64, 92], [loops.joc[2], 72, 112]]) {
  assert.equal(loop.start, 0, 'from the first note');
  assert.ok(Math.abs(loop.end - bars * 240 / bpm) < 1e-3, `${bars} bars at ${bpm}: ${loop.end}`);
}
console.log('pixel fire music: four files, a loop point each, whole bars');
