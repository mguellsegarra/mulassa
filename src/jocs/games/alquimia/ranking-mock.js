// Dev only, a dev server with no Supabase: mock board for Mulassa Alchemy with realistic element counts (up to 211),
// Valls counts, active play times (including an untimed 1.6 row, ranked after every timed row), and multi-device merge.
import { rankingMock } from '../../ranking/mock.js';
import { BASE, VALLS } from './recipes.js';

const PRESET = [
  { score: 211, valls: 42, hints: 0, play_ms: 6 * 3600e3 + 45 * 60e3 },
  { score: 211, valls: 42, hints: 4, play_ms: 4 * 3600e3 + 12 * 60e3 },
  { score: 194, valls: 31, hints: 2, play_ms: 3 * 3600e3 + 20 * 60e3 },
  { score: 176, valls: 19, hints: 5, play_ms: 2 * 3600e3 + 50 * 60e3 },
  { score: 169, valls: 8, hints: 1, play_ms: 2 * 3600e3 + 15 * 60e3 },
  { score: 169, valls: 12, hints: null, play_ms: null }, // untimed 1.6 player: ranks after every timed player (the server skips its pacing check)
  { score: 142, valls: 9, hints: 0, play_ms: 1 * 3600e3 + 38 * 60e3 },
  { score: 118, valls: 4, hints: 3, play_ms: 54 * 60e3 },
  { score: 87, valls: 2, hints: 0, play_ms: 31 * 60e3 },
  { score: 45, valls: 0, hints: 0, play_ms: 14 * 60e3 },
];

const compare = (a, b) => ((a.play_ms == null) - (b.play_ms == null))
  || (b.score - a.score)
  || ((a.hints == null) - (b.hints == null))
  || ((a.hints ?? 0) - (b.hints ?? 0))
  || ((a.play_ms ?? 0) - (b.play_ms ?? 0));
const sameRank = (a, b) => a.score === b.score && (a.hints ?? null) === (b.hints ?? null) && (a.play_ms ?? null) === (b.play_ms ?? null);

const devices = new Map();
const known = new Set(BASE);

export const { me, board, player, publish, keep, pending, forget } = rankingMock({
  scoreOf: run => (run.steps?.length ?? 0) + BASE.length,
  compare,
  sameRank,
  seedMineCols: score => ({
    valls: Math.min(42, Math.max(0, Math.round(score * 0.12))),
    hints: Math.max(0, Math.floor(score / 40)),
    play_ms: Math.round(score * 52e3),
    started_at: new Date(Date.now() - 3 * 86400e3).toISOString().slice(0, 10),
  }),
  seedRows: (N, names, badges) => Array.from({ length: N }, (_, i) => {
    const p = i < PRESET.length ? PRESET[i] : {
      score: Math.max(5, 211 - Math.floor((i * 200) / Math.max(N, 1))),
      valls: Math.min(42, Math.max(0, 42 - Math.floor((i * 42) / Math.max(N, 1)))),
      hints: i % 7,
      play_ms: (12 + i * 7) * 60e3,
    };
    return {
      alias: i < names.length ? names[i] : `${names[i % names.length]}${i}`,
      score: p.score,
      valls: p.valls,
      hints: p.hints,
      play_ms: p.play_ms,
      started_at: new Date(Date.now() - ((i % 14) + 1) * 86400e3).toISOString().slice(0, 10),
      is_self: false,
      released: false,
      verified: i % 3 !== 1,
      badge_id: badges[i % badges.length],
      public_id: `mock-${i}`,
    };
  }),
  mergeMine: (prev, run) => {
    for (const [, , r] of run.steps ?? []) known.add(r);
    const elements = known.size;
    const valls = [...known].filter(id => VALLS.has(id)).length;
    const oldDev = devices.get(run.deviceId);
    const timed = (oldDev ? oldDev.timed : true) && run.timed !== false;
    const playMs = timed ? Math.max(oldDev?.playMs ?? 0, run.playMs ?? 0) : null;
    const hints = Math.max(oldDev?.hints ?? 0, run.hints ?? 0);
    devices.set(run.deviceId, { timed, playMs, hints });
    const anyUntimed = [...devices.values()].some(d => !d.timed);
    const totalMs = anyUntimed ? null : [...devices.values()].reduce((s, d) => s + (d.playMs ?? 0), 0);
    const totalHints = anyUntimed ? null : [...devices.values()].reduce((s, d) => s + (d.hints ?? 0), 0);
    const improved = prev.score == null || elements > prev.score;
    return {
      score: improved ? elements : prev.score,
      improved,
      cols: {
        valls: improved ? valls : prev.cols.valls,
        hints: improved ? totalHints : prev.cols.hints,
        play_ms: improved ? totalMs : prev.cols.play_ms,
        found: [...known],
      },
    };
  },
  named: async () => (await import('./settings.js')).mockNamed(),
});
