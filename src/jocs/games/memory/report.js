// Memory's gaming analytics (plassa/analytics.js): the page's open and each level, quits included. No identity: it has none.
import { analytics } from '#plassa/analytics.js';
import { LEVELS } from './figures.js';

export const levelLabel = run => (run.free ? `free-${run.free}` : LEVELS[run.i].id);
export const memoryReady = gl => analytics.start({ page: 'memory', context: () => ({ gl }) });
// once the cards are down: leaving during a deal is no run
export const memoryStarted = run => analytics.runStart({ game: 'memory', level: levelLabel(run),
  p: { from: run.from, ...(!run.free && { n: run.i + 1 }) } });
export const memoryEnded = (result, game) => analytics.runEnd({ result, score: game.moves, p: { pairs: game.total } });
// left with cards turned: a quit; nothing turned: no run at all
export function memoryLeft(game) {
  if (game?.moves) memoryEnded('quit', game);
  else analytics.runStart(null);
}
