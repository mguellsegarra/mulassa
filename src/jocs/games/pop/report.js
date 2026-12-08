// Mulassa Pop's gaming analytics (plassa/analytics.js): a run's end, quits included, and how it went (docs/ops/analytics.md).
import { analytics } from '#plassa/analytics.js';

// what the player did in a run; flow.js counts them in its rules' events
export const popTally = () => ({ cmax: 0, ch: 0, gd: [0, 0, 0], df: 0, burn: 0, close: 0 });

// game: the run's rules state as it ends; cell: what ended it (none on a quit or the time cap)
export const popDetail = (game, tally, cell) => ({
  prog: game.progress, hits: game.hits, out: game.cells.reduce((n, c) => n + (c.kind === 'mula'), 0),
  fuse: Math.round(game.fuse * 1000), slow: game.slow > 0, cols: game.cols,
  ...(cell && { prev: cell.prev, age: Math.round(cell.age * 1000) }), ...tally, gd: [...tally.gd],
});

export const popEnded = (result, run, record, d) => analytics.runEnd({ result, score: run.game.points, ms: run.time * 1000,
  p: { record, taps: run.log.length / 2 }, d });
