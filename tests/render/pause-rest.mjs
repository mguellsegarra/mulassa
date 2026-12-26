// A paused run is a still picture: drawn, then at rest. Coming back to the tab and the 3, 2, 1 draw again.
import assert from 'node:assert/strict';
import { run, document } from './game-context.mjs';

run(`var pauseDraws = 0, pauseNow = 1000; renderer.render = () => { pauseDraws++; };
  chip = { suspend() {}, resume() {}, unlock() {}, stop() {}, menu() {}, blip() {}, noiseHit() {}, sfx() {}, t0: 0, now: () => 5, start: () => Promise.resolve(false), ctx: { currentTime: 0, state: 'running', suspend() {}, resume() {} } };
  startGame(1); G.state = 'play'; drawn = true; coverUp = false; G.paused = true; G.resuming = null;`);
const drawsIn = frames => run(`pauseDraws = 0; for (let f = 0; f < ${frames}; f++) frame(pauseNow += 17); pauseDraws`);
assert(drawsIn(4) > 0, 'the pause is drawn');
assert.equal(drawsIn(60), 0, 'then a second of it draws nothing');
document.hidden = true; drawsIn(1); document.hidden = false;
assert(drawsIn(4) > 0, 'back on the tab it is drawn again');
assert.equal(drawsIn(60), 0);
run('innerWidth += 100; resizeIfChanged();'); // the event's own resize, before any frame sees the new size
assert(drawsIn(4) > 0, 'a resize blanks the canvas: it is drawn again');
assert.equal(drawsIn(60), 0, 'and rests again');
run('resize();'); // a turn re-measures even at the same size
assert(drawsIn(4) > 0, 'a resize to the same size is drawn again too');
assert.equal(drawsIn(60), 0);
run('G.resuming = 1e9;');
assert(drawsIn(10) >= 5, 'the 3, 2, 1 draws');
console.log('a paused run rests, and draws again when it must ok');
