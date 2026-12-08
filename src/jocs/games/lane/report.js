// Lane's gaming analytics (plassa/analytics.js): the page's open and each run, quits included.
import { analytics } from '#plassa/analytics.js';
import { sessionToken } from '../../../services/supabase-client.js';
import { TICKS_PER_S } from './run.js';
import { LANES, CHUNKS } from './rules.js';

export const laneReady = (gl, low) => analytics.start({ page: 'lane',
  context: () => ({ token: sessionToken(), gl, quality: low ? 'low' : 'high' }) });
export const laneStarted = runner => analytics.runStart({ game: 'lane', p: { runner } });
// How the run went (docs/ops/analytics.md). culprit: what she hit (none on a quit or the time cap); shown: the figure the
// player saw on it; epics: how many of each were shown (road.js).
export function laneDetail(run, culprit, shown, epics) {
  const { game, log } = run;
  return {
    ...(culprit && { lane: culprit.lane, wide: culprit.wide, me: run.lane, slide: Math.abs(run.x - LANES[run.lane]) > .3 }),
    ...(shown && shown !== culprit.kind && { shown }),
    ...(log.length && { since: Math.round((run.ticks - log[log.length - 2]) / TICKS_PER_S * 1000) }),
    spd: Math.round(game.speed * 10) / 10, moves: log.length / 2, ph: game.phrase, bumps: game.bumps,
    seen: CHUNKS.reduce((mask, c, i) => (game.seen[c.id] ? mask | 1 << i : mask), 0), ep: [...epics],
  };
}
// one run_end per run: a second call (home after the end sheet) adds nothing
export const laneEnded = (result, run, runner, record, road, culprit) => analytics.runEnd({ result, score: run.metres,
  ms: run.ticks / TICKS_PER_S * 1000, p: { runner, record },
  d: laneDetail(run, culprit, culprit && road.get(culprit)?.kind, road.epicsShown) });
