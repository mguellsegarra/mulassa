// How a run went (analytics' run_end detail, docs/ops/analytics.md): each game's builder, and the limits they all keep (the
// server's validator drops the whole detail past them, the tracker past 1500 chars).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runDetail } from '../../src/game/run-detail.js';
import { makeDanceChart } from '../../src/game/chart.js';
import { createRun as popRun } from '../../src/jocs/games/pop/run.js';
import { popTally, popDetail } from '../../src/jocs/games/pop/report.js';
import { createRun as laneRun } from '../../src/jocs/games/lane/run.js';
import { laneDetail } from '../../src/jocs/games/lane/report.js';
import { CHUNKS, LANES } from '../../src/jocs/games/lane/rules.js';
import { createGame } from '../../src/jocs/games/memory/game.js';
import { memoryDetail } from '../../src/jocs/games/memory/report.js';
import { alchemyDetail, createAlchemyReport } from '../../src/jocs/games/alquimia/report.js';
import { rulesFor } from '../../src/jocs/games/alquimia/rules.js';

const sizes = {};
function keeps(game, d) { // the contract
  const json = JSON.stringify(d);
  assert(Object.keys(d).length <= 20 && json.length <= 1500, `${game}: ${Object.keys(d).length} keys, ${json.length} chars`);
  for (const [k, v] of Object.entries(d)) {
    assert(k.length <= 24, k);
    if (Array.isArray(v)) assert(v.length <= 64 && v.every(Number.isFinite), `${game}.${k}`);
    else assert(Number.isFinite(v) || typeof v === 'boolean' || (typeof v === 'string' && v.length <= 64), `${game}.${k} = ${v}`);
  }
  sizes[game] = Math.max(sizes[game] ?? 0, json.length);
  return d;
}

const errors = { early: 1, late: 2, move: 6, silent: 3, both: 4, hold: 5 };
const note = (t, phrase, over) => ({ t, phrase, input: 'L', big: false, end: 0, hit: null, count: 0, dt: NaN, ...over });
{ // Tap: judgements per phrase up to where the run stopped, per note type, signed error, combo breaks
  const chart = [
    note(1, 0, { hit: 'perfect', dt: .01 }), note(2, 0, { input: 'R', hit: 'good', dt: -.1 }),
    note(3, 1, { big: true, input: 'B', hit: 'miss' }), // silent
    note(4, 1, { end: 5, hit: 'perfect', tail: 'miss', dt: .03 }), // a hold: head and tail
    note(6, 2, { balloon: true, end: 7, input: 'P', hit: 'good', count: 9 }),
    note(8, 3, { hit: 'miss', dt: .2 }), note(9, 3, { input: 'R' }), note(10, 4),
  ];
  const d = keeps('tap', runDetail({ chart, next: 6, errors, gotDouble: true, energyMin: .417 }, -12.4, 23.7));
  assert.deepEqual(d, { pb: 8, at: 3, pj: [2, 3, 1, 1], pm: [0, 2, 0, 1], tn: [2, 1, 1, 2, 1], tm: [1, 0, 1, 1, 0],
    er: [1, 2, 3, 4, 5, 6], br: 3, fm: 1, x2: true, off: -12, lat: 24, dt: [0, 1, 0, 0, 1, 1, 0, 0, 1], emin: 42, dm: 10 });
  const edge = ms => runDetail({ chart: [note(0, 0, { hit: 'good', dt: ms / 1000 })], next: 1, errors, energyMin: 1 }, 0, 0).dt.indexOf(1);
  assert.deepEqual([-121, -120, -45, -16, -15, 0, 15, 16, 120, 121].map(edge), [0, 1, 3, 3, 4, 4, 4, 5, 7, 8]);
  const none = runDetail({ chart: [note(0, 0)], next: 0, errors, energyMin: 1 }, 0, 0);
  assert.deepEqual([none.at, none.pj, none.fm, none.x2, 'dm' in none], [0, [0], -1, false, false], 'left before the first note');
  assert.equal(runDetail({ chart: [], next: 0, errors, energyMin: 1 }, 0, 0), undefined);
  const long = runDetail({ chart: Array.from({ length: 150 }, (_, i) => note(i, i, { hit: 'miss' })), next: 150, errors, energyMin: 0 }, 0, 0);
  assert.deepEqual([long.pb, long.pj.length, long.pj[0], long.at], [24, 50, 3, 49], 'over 64 phrases: wider bins');
}
for (const id of ['mulassa', 'drac', 'bou']) { // the real charts, every note judged and missed
  const song = JSON.parse(readFileSync(new URL(`../../src/song-${id}.json`, import.meta.url)));
  for (const diff of [0, 1, 2]) {
    const chart = makeDanceChart(song, diff).map((n, i) => ({ ...n, hit: i % 3 ? 'perfect' : 'miss', dt: .02, ...(n.end && !n.balloon && { tail: 'miss' }) }));
    const d = keeps('tap', runDetail({ chart, next: chart.length, errors, gotDouble: true, energyMin: 0 }, -150, 120));
    assert.equal(d.pj.reduce((a, b) => a + (b || 0), 0), d.tn.reduce((a, b) => a + b, 0));
  }
}
{ // Pop: what ended it and what it was just before, the board then, and the player's counters
  const run = popRun({ cols: 4, rows: 6, seed: 7, level: 1 });
  run.until(20 * 120);
  const tally = popTally(), cell = { kind: 'drac', prev: 'mula', age: .2345 };
  tally.gd[2] = 2; tally.close = 3;
  const d = keeps('pop', popDetail(run.game, tally, cell));
  assert.deepEqual([d.prev, d.age, d.cols, d.slow, d.gd, d.close, d.cmax, d.prog], ['mula', 235, 4, false, [0, 0, 2], 3, 0, run.game.progress]);
  assert.equal(d.out, run.game.cells.filter(c => c.kind === 'mula').length);
  tally.gd[0] = 9;
  assert.equal(d.gd[0], 0, 'a snapshot, not the live counters');
  assert(!('prev' in popDetail(run.game, popTally())), 'a quit has no culprit');
}
{ // Lane: the obstacle, her lane and slide, her last move, and the road met
  const run = laneRun({ seed: 11 });
  run.until(120); run.move(1); run.until(126); // mid-slide
  const d = keeps('lane', laneDetail(run, { kind: 'jaia', lane: 2, wide: false }, 'alcaldessa', [1, 0]));
  assert.deepEqual([d.lane, d.wide, d.me, d.slide, d.shown, d.since, d.moves, d.ep], [2, false, 2, true, 'alcaldessa', 50, 1, [1, 0]]);
  run.until(600);
  assert.equal(laneDetail(run, { kind: 'jaia', lane: 0, wide: false }, 'jaia', [0, 0]).slide, Math.abs(run.x - LANES[2]) > .3);
  assert(!('shown' in laneDetail(run, { kind: 'jaia', lane: 0 }, 'jaia', [0, 0])), 'shown only when she saw another');
  const quit = laneDetail(laneRun({ seed: 1 }), undefined, undefined, [0, 0]);
  assert(!('lane' in quit) && !('since' in quit));
  const seen = laneDetail({ ...run, log: [], game: { ...run.game, seen: Object.fromEntries(CHUNKS.map(c => [c.id, true])) } }, null, null, [0, 0]).seen;
  assert.equal(seen, 2 ** CHUNKS.length - 1);
}
{ // Memory: flips, cards ever seen, and the misses that did not need to happen
  const g = createGame(['a', 'b', 'c'], () => .999); // a b c a b c
  const miss = (i, j) => { g.flip(i); g.flip(j); g.hide(); return g.known; };
  assert.equal(miss(0, 1), 0, 'nothing shown yet');
  assert.equal(miss(2, 4), 0, 'a new card, its twin never shown');
  assert.equal(miss(5, 1), 1, 'the second one had been turned');
  assert.equal(miss(3, 5), 2, 'the first one\'s twin had been turned');
  g.flip(0); g.flip(3);
  assert.deepEqual(keeps('memory', memoryDetail(g)), { found: 1, flips: 10, seen: 6, known: 2 });
}
{ // Alchemy: a stretch's combinations by outcome, the elements found (Valls first), one run_end per stretch
  const log = [], tracker = { start: o => log.push(['start', o.page, 'token' in o.context()]), runStart: f => log.push(['begin', f.game]),
    runEnd: f => log.push(['end', f]) };
  const doc = {}, win = {}, report = createAlchemyReport(tracker);
  report.ready({ document: { visibilityState: 'hidden', addEventListener: (n, f) => { doc[n] = f; } }, addEventListener: (n, f) => { win[n] = f; } });
  assert.deepEqual(log.splice(0), [['start', 'alchemy', true]]);
  report.mixed('vapor', true, 5, false); report.hinted(); report.bookOpened(); report.wiped(4); report.end();
  assert.deepEqual(log, [], 'nothing outside a stretch');
  report.begin(4); report.begin(9);
  report.mixed('vapor', true, 5, false); report.mixed(null, false, 5, false); report.mixed('vapor', false, 5, false);
  report.mixed('drac', true, 6, true);
  doc.visibilitychange(); win.pagehide(); report.end();
  assert.deepEqual(log.splice(0), [['begin', 'alchemy'], ['end', { result: 'leave', score: 2, p: { record: true },
    d: { prog: 6, acts: 4, hits: 2, fails: 1, repeats: 1, valls: 1, got: 'drac,vapor' } }]]);
  report.begin(6); report.hinted(); report.hinted(); report.bookOpened(); report.wiped(4); report.wiped(4); win.pagehide();
  assert.deepEqual([log[1][1].score, log[1][1].p.record, 'got' in log[1][1].d], [0, false, false], 'nothing found');
  assert.deepEqual(log[1][1].d, { prog: 4, acts: 0, hits: 0, fails: 0, repeats: 0, valls: 0, hints: 2, book: 1, wipe: 1 }, 'hints, book and wipe recorded; zero ones omitted on the first stretch');
  const { all, valls, general } = rulesFor();
  const d = keeps('alchemy', alchemyDetail({ fails: 99999, repeats: 99999, valls, other: general, total: all.length, hints: 999, book: 999, wipe: true }));
  const listed = Object.keys(d).filter(k => k.startsWith('got')).flatMap(k => d[k].split(','));
  assert(listed.length >= 40 && valls.every(id => listed.includes(id)) && listed.every(id => /^[a-z0-9]{1,32}$/.test(id) && all.includes(id)), `${listed.length} ids`);
  assert(all.every(id => /^[a-z0-9]{1,32}$/.test(id)), 'every element id passes the view\'s filter');
}
console.log(`run detail ok; largest compact JSON (chars): ${JSON.stringify(sizes)}`);
