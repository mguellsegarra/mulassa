// The generic dance engine (src/game/choreo/) with a test figure's vocabulary (the shape a figure keeps in its own folder)
// on the real songs and a few made-up ones that break the easy cases (a lead-in before the grid, no chart yet, a tempo
// jump mid-section, a half-beat pickup): the song's structure in beats and 8-beat phrases, a plan that is the same every
// time and ignores song.bpm, a dance that keeps clear of the colla and within the carriers' speed and turn rate at the
// song's own tempo, every section ending at home facing the front, whole clocks, 16-beat turns never squeezed, the
// figure's own moves on every song, and a pose that depends only on its beat (seeks).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BEAST_VOCAB } from '../../src/figures/common/dance-vocab.js';
import { timeAtBeat, smoothBeatAtTime } from '../../src/core/beat-grid.js';
import { songStructure } from '../../src/game/choreo/song-structure.js';
import { planChoreo, createChoreo, newChoreoPose } from '../../src/game/choreo/planner.js';
import { choreoKeyed, choreoSway, choreoSpoke, choreoTurn, choreoArc, choreoSpin, choreoMirror, choreoTurnOf } from '../../src/game/choreo/moves.js';

// A test figure: 4.8 m long, two carriers, the universal moves and four of its own (8 beats each, starting and ending home)
const Q = Math.PI / 2, own = (id, keys, hops, amp) => choreoKeyed(id, 8, keys, { hops, amp });
const OWN = {
  walk: own('walk', [[0, 0, 0, 0, 0], [3.5, 0, 1.1, 0, 0], [4, 0, 1.1, 0, 0.3], [7.5, 0, 0, 0, 0], [8, 0, 0, 0, 0]], [3.5], 1),
  quarter: own('quarter', [[0, 0, 0, 0, 0], [2.5, 0, 0, -Q, 0], [4, 0, 0, -Q, 0.6], [6.5, 0, 0, 0, 0], [8, 0, 0, 0, 0]], [], 1),
  half: own('half', [[0, 0, 0, 0, 0], [4, 0, 0, Math.PI, 0.4], [8, 0, 0, 0, 0]], [4], 0.8),
  bow: own('bow', [[0, 0, 0, 0, 0], [1.5, 0, 0, 0, 1], [3, 0, 0, 0, 1], [4, 0, 0, 0, 0], [8, 0, 0, 0, 0]], [], 0.6),
  sway: choreoSway(2, [3, 7]),
};
const one = move => [{ move, span: 1 }], SPOKE = { move: choreoSpoke(1.5, -Q, 0), span: 2, short: choreoSpoke(0.8, -Q, 0, 8) };
const VOCAB = Object.freeze({
  reach: { front: 2.3, back: 2.8, room: 4.5 }, speed: 1.6, turnRate: 2.6,
  wait: choreoSway(0.7),
  blocks: {
    1: [[SPOKE, SPOKE, SPOKE, SPOKE]],
    2: [[choreoTurn(1, 1), choreoTurn(1, -1)], [choreoArc(0.8, 1), choreoArc(0.8, -1)]].map(u => u.map(move => ({ move, span: 2 }))),
    3: [OWN.half, OWN.quarter, OWN.bow, OWN.sway, OWN.walk, choreoMirror(OWN.quarter), OWN.half, OWN.sway].map(one),
  },
  finale: beats => choreoSpin(Math.max(1, Math.round(beats / 8)), 1),
});

const load = k => JSON.parse(readFileSync(new URL(`../../src/song-${k}.json`, import.meta.url)));
const REAL = Object.fromEntries(['mulassa', 'drac', 'bou', 'medley-nadalenc'].map(k => [k, load(k)]));
const TAU = 2 * Math.PI, square = a => Math.abs(a - Math.round(a / TAU) * TAU) < 1e-6; // facing the front
// A made-up song: a beat grid from a tempo per beat (bpm(b)), a note on every beat from `from`, finale and end as beats
function made({ beats = 120, bpm = () => 120, lead = 0, from = 8, notes = true, finale, end, ...rest }) {
  const B = [lead];
  for (let b = 0; b < beats; b++) B.push(B[b] + 60 / bpm(b));
  return { beats: B, notes: notes ? B.slice(from, end).map(t => [t, 'don', 0, 0, 0]) : [], finale: B[finale], end: B[end], ...rest };
}
const MADE = {
  // a 0.4 s lead-in before the grid's first beat, the first section at 0 s
  lead: { beats: Array.from({ length: 60 }, (_, i) => 0.4 + i * 0.5), notes: [[2.4, 'don', 0, 1, 0]], sections: [[0, 'A'], [12.4, 'B']], finale: 24.4, end: 28.4 },
  // a traditional song with no chart yet: its grid and sections only
  chartless: made({ beats: 140, notes: false, sections: [[0, 'A'], [36, 'B'], [52, 'A']], finale: 120, end: 136 }),
  // 152 BPM with beats 24-32 at 170, a clock section of 28 beats
  rise: made({ beats: 90, bpm: b => (b >= 24 && b < 32 ? 170 : 152), arrangement: [[0, 'intro'], [8, 'A1'], [36, 'B'], [68, 'C']], finale: 76, end: 84 }),
  // a 32-beat clock section, its first 16 beats at 120 BPM and the rest at 300
  jump: made({ beats: 100, bpm: b => (b >= 24 && b < 40 ? 300 : 120), arrangement: [[0, 'intro'], [8, 'A'], [40, 'B'], [72, 'A2']], finale: 88, end: 96 }),
  // a half-beat pickup, and two sections in a row of the same kind (A, A)
  half: made({ beats: 120, arrangement: [[0, 'intro'], [7.5, 'pickup'], [8, 'A'], [40, 'A'], [72, 'B']], finale: 104, end: 112 }),
  // slow (90 BPM): a 16-beat turn squeezed into one phrase would still fit the turn rate, so only the rule stops it
  slow: made({ beats: 120, bpm: () => 90, arrangement: [[0, 'intro'], [8, 'A'], [40, 'B'], [64, 'A2']], finale: 96, end: 104 }),
};
const SONGS = { ...REAL, ...MADE };

// Structure: the Mulassa's arrangement (beats), climbing intensity steps
{
  const st = songStructure(REAL.mulassa);
  assert.deepEqual([st.first, st.finale, st.end], [12, 208, 228], 'first note, finale and last hit as beats');
  assert.deepEqual(st.sections.filter(s => s.level).map(s => [s.label, s.start, s.len, s.level]),
    [['A1', 16, 64, 1], ['A2', 80, 64, 2], ['B', 144, 32, 3], ['C', 176, 32, 3]], 'A1 sober, the second A livelier, B and C comic');
  const lead = songStructure(MADE.lead);
  assert.deepEqual(lead.sections.map(s => s.start), [0, 24], 'a lead-in starts no section before the grid');
  assert(lead.sections.every(s => Number.isFinite(s.tempo) && s.level >= 1), 'and reads no tempo outside it');
  assert.deepEqual(songStructure(MADE.chartless).sections.map(s => s.level), [1, 2, 3], 'a chartless song climbs on its sections');
  assert.deepEqual(songStructure(MADE.half).sections.map(s => s.start), [0, 8, 40, 72], 'a half-beat pickup lands on a whole beat');
  for (const s of Object.values(SONGS)) {
    const { phrases, finale } = songStructure(s);
    for (let i = 1; i < phrases.length; i++) assert.equal(phrases[i].start, phrases[i - 1].start + phrases[i - 1].len, 'phrases tile the song');
    assert.equal(phrases.at(-1).start + phrases.at(-1).len, finale, '... up to the finale');
    assert(phrases.every(p => Number.isInteger(p.start) && p.len <= 11 && (p.start - p.section.start) % 8 === 0), 'whole-beat phrases of 8 from each section\'s start');
  }
}

// The plan is the same every time and never reads song.bpm (never hardcode the BPM)
for (const [k, s] of Object.entries(SONGS)) {
  const plan = planChoreo(s, VOCAB);
  assert.deepEqual(planChoreo(s, VOCAB).entries, plan.entries, `${k}: deterministic`);
  assert.deepEqual(planChoreo({ ...s, bpm: 999 }, VOCAB).entries, plan.entries, `${k}: song.bpm is not a clock`);
}

// Room, speed and turn rate at the local tempo; no jump anywhere; every section, the finale's start and the end at home
// facing the front; 16-beat turns on 16 beats, each followed by its unturn; the figure's own moves in every song.
const STEP = 1 / 16, SLACK = 1.03, OWN_IDS = new Set(['half', 'quarter', 'bow', 'walk']);
for (const [k, s] of Object.entries(SONGS)) {
  const { pose, plan } = createChoreo(s, VOCAB), { front, back, room } = VOCAB.reach, B = s.beats;
  const p = newChoreoPose(), q = newChoreoPose();
  let far = 0, fast = 0, spin = 0;
  pose(-1, q);
  for (let b = -1 + STEP; b <= plan.end + 4; b += STEP) {
    pose(b, p);
    const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), dt = timeAtBeat(B, b) - timeAtBeat(B, b - STEP);
    far = Math.max(far, Math.hypot(p.x + front * sn, p.z + front * cs), Math.hypot(p.x - back * sn, p.z - back * cs));
    fast = Math.max(fast, Math.hypot(p.x - q.x, p.z - q.z) / dt); spin = Math.max(spin, Math.abs(p.yaw - q.yaw) / dt);
    Object.assign(q, p);
  }
  assert(far <= room + 1e-9, `${k}: nose and tail within ${room} m of the centre (${far.toFixed(2)})`);
  assert(fast <= VOCAB.speed * SLACK, `${k}: walks at most ${VOCAB.speed} m/s (${fast.toFixed(2)})`);
  assert(spin <= VOCAB.turnRate * SLACK, `${k}: turns at most ${VOCAB.turnRate} rad/s (${spin.toFixed(2)})`);
  const starts = new Set(plan.structure.sections.map(x => x.start).concat(plan.finale, plan.end));
  for (const e of plan.entries) if (starts.has(e.start)) assert(square(e.yaw0), `${k}: beat ${e.start} starts facing the front`);
  // The plan faces front exactly. The eased path anticipates the next step by millimetres and a small turn.
  for (const b of starts) if (b >= plan.first) {
    pose(b, p);
    assert(Math.hypot(p.x, p.z) < 0.005 && Math.abs(Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw))) < 2.5 * Math.PI / 180,
      `${k}: at home facing the front at beat ${b}`);
  }
  const E = plan.entries;
  for (let i = 0; i < E.length; i++) if (E[i].move.id === 'turn' || E[i].move.id === 'arc') {
    const [a, b] = [E[i], E[i + 1]];
    assert(a.len >= 16 && b?.len >= 16, `${k}: the ${a.move.id} at beat ${a.start} and its pair take 16 beats each`);
    assert(b.move.id === a.move.id && choreoTurnOf(b.move) === -choreoTurnOf(a.move), `${k}: the ${a.move.id} at beat ${a.start} is followed by its undoing`);
    i++;
  }
  assert(E.some(e => OWN_IDS.has(e.move.id)), `${k}: the figure's own moves are danced`);
}

// The real Christmas dance: seek across the joins and through the final bow at the music's local tempo.
{
  const s = REAL['medley-nadalenc'], { plan, pose } = createChoreo(s, BEAST_VOCAB);
  const at = b => pose(b, newChoreoPose());
  assert.equal(plan.finale, 166);
  for (const b of [...plan.structure.sections.map(x => x.start), plan.finale, plan.end]) {
    const left = at(b - 1e-5), right = at(b + 1e-5);
    for (const key of ['x', 'z', 'yaw', 'amp', 'level', 'hop', 'rear', 'bow'])
      assert(Math.abs(left[key] - right[key]) < 0.001, `jump in ${key} at beat ${b}`);
  }
  assert(at(12).rear > 0.95, 'front fully raised at the first stop');
  assert(at(plan.end + 2).bow > 0.95, 'bow after the final hit');
  assert(at(smoothBeatAtTime(s.beats, s.duration)).bow < 0.01, 'upright at results');
  s.beats.forEach((t, b) => assert.equal(smoothBeatAtTime(s.beats, t), b));
}

// Whole clocks: the Mulassa's A1 is one long clock; two A sections in a row a whole clock each; none danced in part
{
  const mula = planChoreo(REAL.mulassa, VOCAB).entries;
  assert.deepEqual(mula.filter(e => e.level === 1).map(e => [e.start, e.len]), [[16, 16], [32, 16], [48, 16], [64, 16]], 'the Mulassa\'s A1: one long clock');
  const twoA = planChoreo(MADE.half, VOCAB).entries.filter(e => e.start >= 8 && e.start < 72);
  assert.deepEqual(twoA.map(e => e.move.id), Array(8).fill('spoke'), 'two A sections in a row: a whole clock each, none carried across');
  const rise = planChoreo(MADE.rise, VOCAB).entries.filter(e => e.level === 1);
  assert(rise.every(e => e.move.id === 'sway') || rise.filter(e => e.move.id === 'spoke').length % 4 === 0, 'no clock danced in part');
}

// Seek: the pose at a beat is the same whatever was posed before
for (const s of [REAL.mulassa, REAL.drac]) {
  const { pose } = createChoreo(s, VOCAB), beats = Array.from({ length: 400 }, (_, i) => -2 + i * 0.6113);
  const along = beats.map(b => ({ ...pose(b, newChoreoPose()) }));
  const o = newChoreoPose();
  for (const i of beats.map((_, i) => (i * 157) % beats.length)) assert.deepEqual({ ...pose(beats[i], o) }, along[i], `seek to beat ${beats[i]}`);
}
console.log(`choreo ok: structure, determinism, room and speed on ${Object.keys(SONGS).length} songs, whole units, signatures, seek`);
