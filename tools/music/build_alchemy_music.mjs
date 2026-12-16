// Mulassa Alchemy's music: «Polca d'Ours» (A minor, 64 beats) then «Polca de la cervesa» (G major, 136 beats) from
// src/jocs/songs/, with 4-beat breathing transitions (Am→D7 and G→Em), played by Lane's live player on Memory's exact
// felt-keys band (games/lane/music.js, band.js) with no drums and bass at 45 %, at a calm 76 BPM. Rendered offline
// (tools/music/render_lane_run.mjs), second turn cut out so tails ring into the start, plus 1 s past the loop end.
// Writes src/jocs/games/alquimia/music.mp3 and its loop points, music.json. Needs the dev server (it serves the modules).
//   node tools/music/build_alchemy_music.mjs [--base=http://127.0.0.1:5190]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';

const base = process.argv.find(a => a.startsWith('--base='))?.slice(7) ?? 'http://127.0.0.1:5190';
const BPM = 76, RATE = 44100, LEAD = 0.03, RMS_DB = -23, BEATS = 208; // RMS: Memory's
const root = new URL('../../', import.meta.url).pathname;
const turn = BEATS * 60 / BPM, seconds = Math.ceil(LEAD + 2 * turn + 2);

mkdirSync(`${root}tmp/songs`, { recursive: true });
writeFileSync(`${root}tmp/songs/alchemy-pair.js`, `import { OURS } from '/src/jocs/songs/ours.js';
import { CERVESA } from '/src/jocs/songs/cervesa.js';
import { chordIn } from '/src/jocs/songs/chords.js';

// Part 1: Polca d'Ours (beats 0..64, A minor, original melody, counter & harmony).
const oursMel = OURS.melody.filter(([b]) => b < 64);
const oursCounter = OURS.counter.filter(([b]) => b < 64);

// Part 2: Polca de la cervesa (beats 68..204, G major, original melody, counter & harmony).
// Breath 1 (64..68): Am (2 beats) -> D7 (2 beats), so Cervesa's D-C# pickup at 67.5 lands over D7.
// Breath 2 (204..208): G (2 beats) -> Em (2 beats), settling back into Ours's Am at beat 0.
function mapCervesa(notes) {
  const out = [];
  for (const [b, l, m] of notes) {
    let nb = null;
    if (b >= 7.5 && b < 40) nb = b - 8 + 68;        // pickup + Verse A1-A2 -> 67.5..100
    else if (b >= 72 && b < 176) nb = b - 72 + 100; // Bridge B2 + Interlude + Chorus -> 100..204
    if (nb !== null) out.push([nb, l, m]);
  }
  return out;
}

const TRANS_AND_CERVESA_HARM = [
  [64, 66, 'Am'], [66, 68, 'D7'],
  // Original Cervesa harmony (with D7 entering at beat 14 on the held F#, matching beat 30)
  [68, 74, 'G'], [74, 84, 'D7'], [84, 90, 'G'], [90, 98, 'D7'], [98, 100, 'G'],
  [100, 108, 'C'], [108, 116, 'G'], [116, 128, 'D7'], [128, 132, 'G'],
  [132, 134, 'Em'], [134, 136, 'G'], [136, 138, 'Em'], [138, 140, 'G'],
  [140, 144, 'G'], [144, 152, 'E7'], [152, 156, 'Am'], [156, 160, 'C'],
  [160, 168, 'D7'], [168, 176, 'G'], [176, 184, 'E7'], [184, 188, 'C'],
  [188, 192, 'D7'], [192, 196, 'G'], [196, 198, 'A7'], [198, 200, 'D7'], [200, 204, 'G'],
  [204, 206, 'G'], [206, 208, 'Em'],
];
const cervHarmAt = chordIn(TRANS_AND_CERVESA_HARM, 'G');

export default {
  id: 'alchemy-pair',
  held: true,
  bpm: [${BPM}, ${BPM}],
  phrases: [0, 16, 32, 48, 68, 84, 100, 116, 132, 140, 156, 172, 188],
  form: { pickup: 0, loopStart: 0, loopEnd: ${BEATS}, skipFrom: Infinity, skipTo: Infinity },
  chordAt: b => (b < 64 ? OURS.chordAt(b) : cervHarmAt(b)),
  melody: [...oursMel, ...mapCervesa(CERVESA.melody)],
  counter: [...oursCounter, ...mapCervesa(CERVESA.counter)],
};
`);

execFileSync('node', [
  `${root}tools/music/render_lane_run.mjs`,
  `--base=${base}`,
  '--songfile=/tmp/songs/alchemy-pair.js',
  '--out=alchemy',
  '--band=lane',
  `--bpm=${BPM}`,
  '--speed=20',
  '--level=3',
  '--bass=.45',
  '--nodrums',
  `--seconds=${seconds}`,
], { stdio: 'inherit' });

const pcm = new Float32Array(execFileSync('ffmpeg', [
  '-v', 'error', '-i', `${root}tmp/audio/lane/alchemy-alchemy-pair.mp3`,
  '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-',
], { maxBuffer: 1 << 29 }).buffer.slice(0));

const from = Math.round((LEAD + turn) * RATE);
const loop = Math.round(turn * RATE);
const cut = pcm.slice(from, from + loop + RATE); // second turn + 1 s past loop end (as Memory's)
const rms = Math.sqrt(cut.subarray(0, loop).reduce((s, x) => s + x * x, 0) / loop);
const gain = 10 ** (RMS_DB / 20) / rms;
const raw = `${root}tmp/audio/lane/alchemy-loop.f32`;
writeFileSync(raw, Buffer.from(cut.map(x => Math.max(-1, Math.min(1, x * gain))).buffer));
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', raw,
  '-c:a', 'libmp3lame', '-b:a', '80k', `${root}src/jocs/games/alquimia/music.mp3`]);
rmSync(raw, { force: true });
writeFileSync(`${root}src/jocs/games/alquimia/music.json`, JSON.stringify({ start: 0, end: +(loop / RATE).toFixed(4) }));
console.log(`alchemy music: ${(loop / RATE).toFixed(2)} s loop, gain ${(20 * Math.log10(gain)).toFixed(1)} dB,`,
  `${(readFileSync(`${root}src/jocs/games/alquimia/music.mp3`).length / 1024).toFixed(0)} KB`);
