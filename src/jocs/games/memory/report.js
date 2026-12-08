// Memory's gaming analytics (plassa/analytics.js): the page's open and each level, quits included. No identity: it has none.
import { analytics } from '#plassa/analytics.js';
import { LEVELS } from './figures.js';
import { doneCount } from './levels.js';

export const levelLabel = run => (run.free ? `free-${run.free}` : LEVELS[run.i].id);
export const memoryReady = gl => analytics.start({ page: 'memory', context: () => ({ gl }) });
// once the cards are down: leaving during a deal is no run
export const memoryStarted = run => analytics.runStart({ game: 'memory', level: levelLabel(run),
  p: { from: run.from, ...(!run.free && { n: run.i + 1, again: run.i < doneCount() }) } });
// how the level went (docs/ops/analytics.md)
export const memoryDetail = game => ({ found: game.pairs, flips: game.cards.reduce((n, c) => n + c.seen, 0),
  seen: game.cards.reduce((n, c) => n + (c.seen > 0), 0), known: game.known });
export const memoryEnded = (result, game) => analytics.runEnd({ result, score: game.moves, p: { pairs: game.total }, d: memoryDetail(game) });
// left with cards turned: a quit; nothing turned: no run at all
export function memoryLeft(game) {
  if (game?.moves) memoryEnded('quit', game);
  else analytics.runStart(null);
}
