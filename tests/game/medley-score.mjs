// Real input and judge, with just the audio clock controlled. A frame never decides the value of a Medley note.
import assert from 'node:assert/strict';
import { run } from '../render/game-context.mjs';
import { judgments, walk } from '../../src/dev/final-test.js';
import { makeDanceChart } from '../../src/game/chart.js';
import { referenceScore } from '../../tools/data/reference-score.mjs';
import medley from '../../src/song-medley-nadalenc.json' with { type: 'json' };
import mulassa from '../../src/song-mulassa.json' with { type: 'json' };
import drac from '../../src/song-drac.json' with { type: 'json' };
import bou from '../../src/song-bou.json' with { type: 'json' };

run(`
  var atInput = 0;
  chip = { suspend() {}, resume() {}, t0: 0, ctx: { currentTime: 0, suspend() {}, resume() {} },
    stop() {}, menu() {}, blip() {}, noiseHit() {}, sfx() {}, now: () => atInput, start: () => Promise.resolve(false) };
  setOffsetMs(0);
  setFigureSong('bou-tradicional-valls');
  setActiveSong('medley-nadalenc');
  var runInfo;
  analytics.runStart = fields => { runInfo = fields; };
  function playMedley(level, hz, phase, offset) {
    atInput = 0;
    startGame(level);
    const taps = [];
    for (const n of G.chart) {
      if (n.balloon) {
        for (let i = 1; i <= n.need; i++) taps.push([n.t + i * (n.end - n.t) / (n.need + 1), 'P']);
      } else {
        taps.push([n.t + offset, n.big ? 'P' : n.input, !!n.end]);
        if (n.end) taps.push([n.end + 0.01, 'up']);
      }
    }
    let i = 0;
    for (let frame = 0; frame < (song.end + 0.2) * hz; frame++) {
      const t = (frame + phase) / hz;
      while (i < taps.length && taps[i][0] <= t) {
        const [at, dir, held] = taps[i++];
        atInput = at;
        if (dir === 'up') { down.keys.clear(); settleHold(at); }
        else {
          if (held) down.keys.add(dir === 'L' ? 'KeyD' : 'KeyK');
          press(dir);
        }
      }
      atInput = t;
      clock += 1 / hz;
      tickGame(t, t, 0, 1 / hz);
    }
    return [G.score, G.counts.perfect, G.counts.good, G.counts.miss];
  }
  function watchMedley(level, hz) {
    atInput = 0;
    startGame(level);
    G.watch = true;
    for (let frame = 0; frame <= Math.ceil(song.end * hz); frame++) {
      atInput = frame / hz;
      clock += 1 / hz;
      tickGame(atInput, atInput, 0, 1 / hz);
    }
    return G.score;
  }
`);
for (let d = 0; d < 3; d++) {
  const events = judgments(makeDanceChart(medley, d));
  const perfect = walk(events, events.map(() => 'perfect'), d, medley.finale);
  for (const hz of [30, 60, 90, 120]) for (const phase of [0, 0.25, 0.5, 0.875]) {
    const actual = run(`playMedley(${d}, ${hz}, ${phase}, 0.005)`);
    assert.deepEqual([...actual], [perfect.score, events.length, 0, 0], `level ${d} at ${hz} Hz, phase ${phase}`);
    assert.equal(run('runInfo.p.song'), 'medley-nadalenc');
    assert.equal(run('runInfo.level'), `bou-tradicional-valls/medley-nadalenc-v1/${d}`);
  }
  for (const offset of [-0.03, 0, 0.03]) {
    assert.deepEqual([...run(`playMedley(${d}, 60, 0, ${offset})`)], [perfect.score, events.length, 0, 0], 'perfect either side of the finale and balloon');
  }
  for (const hz of [2, 30, 60, 120]) {
    assert.equal(run(`watchMedley(${d}, ${hz})`), referenceScore(medley, d), `level ${d} autoplay at ${hz} Hz`);
  }
}

// No frame between the last two judgements. The first takes accuracy to 70%, only the next doubles.
run(`
  startGame(0);
  G.counts = { perfect: 6, good: 0, miss: 3 }; G.guapo = quality(G.counts);
  var firstCoda = { phrase: 0, t: song.finale, input: 'L' }, nextCoda = { ...firstCoda, t: song.finale + 1 };
  judge(firstCoda, 'perfect'); judge(nextCoda, 'perfect');
`);
assert.deepEqual([...run('[firstCoda.pts, nextCoda.pts]')], [302, 608]);

// The time the key is released, even if the last painted frame predates the half-way point.
run(`
  function dropMedley(frac) {
    startGame(2);
    const n = G.chart.find(n => n.end && !n.balloon);
    G.next = G.chart.indexOf(n); atInput = n.t;
    down.keys.add(n.input === 'L' ? 'KeyD' : 'KeyK'); press(n.input);
    settleHold(n.t + (n.end - n.t) * (frac - 0.04));
    down.keys.clear(); settleHold(n.t + (n.end - n.t) * frac);
    return n.tail;
  }
`);
assert.equal(run('dropMedley(0.49)'), 'miss');
assert.equal(run('dropMedley(0.51)'), 'good');

// A frame can run before the browser delivers the second key. Its timestamp still decides the 80 ms pair window.
run(`
  function medleyPair(second, frame) {
    atInput = 0;
    startGame(2);
    const n = G.chart.find(n => n.big);
    G.next = G.chart.indexOf(n);
    atInput = n.t;
    press('L');
    if (frame) tickGame(n.t + frame, n.t + frame, 0, 1 / 60);
    atInput = n.t + second;
    press('R');
    tickGame(n.t + .14, n.t + .14, 0, 1 / 60);
    return [G.score, G.counts.perfect, G.counts.miss];
  }
`);
for (const frame of [0, .082, .095]) {
  assert.deepEqual([...run(`medleyPair(.079, ${frame})`)], [604, 1, 0], 'the partner arrived in time');
  assert.deepEqual([...run(`medleyPair(.081, ${frame})`)], [0, 0, 1], 'no extra playing time for the partner');
}
// The three online songs also follow chart time without changing their score versions.
for (const [id, data] of [['mulassa-valls', mulassa], ['drac-valls', drac], ['bou-tradicional-valls', bou]]) {
  run(`setFigureSong('${id}');`);
  for (let d = 0; d < 3; d++) {
    const expected = referenceScore(data, d);
    for (const hz of [30, 120]) {
      assert.equal(run(`watchMedley(${d}, ${hz})`), expected, `${id} level ${d} autoplay at ${hz} Hz`);
    }
  }
}
console.log('Medley scoring ok');
