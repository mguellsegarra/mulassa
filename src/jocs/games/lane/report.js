// Lane's gaming analytics (plassa/analytics.js): the page's open and each run, quits included.
import { analytics } from '#plassa/analytics.js';
import { store } from '#plassa/storage.js';
import { savedName } from '../../../services/leaderboard-identity.js';
import { TICKS_PER_S } from './run.js';

export const laneReady = (gl, low) => analytics.start({ page: 'lane',
  context: () => ({ pid: savedName(store).publicId, gl, quality: low ? 'low' : 'high' }) });
export const laneStarted = runner => analytics.runStart({ game: 'lane', p: { runner } });
// one run_end per run: a second call (home after the end sheet) adds nothing
export const laneEnded = (result, run, runner, record) => analytics.runEnd({ result, score: run.metres,
  ms: run.ticks / TICKS_PER_S * 1000, p: { runner, record } });
