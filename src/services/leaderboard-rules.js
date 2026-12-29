import { checkAlias } from './alias-rules.js';
import { CURRENT_SCORE_VERSION, SHORT_SCORE_VERSION, DRAC_SCORE_VERSION, BOU_SCORE_VERSION, MEDLEY_BOARD_ID, MEDLEY_SCORE_VERSION, SONG_BOARDS } from '../game/score-scale.js';
import { strippedRun } from '../core/flags.js';
import { PLAYABLE_IDS } from '../figures/index.js';
// Charts retain their own raw counts and validation; the server combines their comparable points.
export const LEADERBOARD_VERSION = CURRENT_SCORE_VERSION;
export const EXPECTED_JUDGMENTS = Object.freeze([108, 133, 240]);
// The most a human can score per level, +5% (tools/data/score-ceiling.mjs: a perfect run, balloons at the game's 50 taps/s cap).
// The server refuses more (versions.max_score, 202611080002_balloon_tap_cap_50.sql); tests/game/score-ceiling.mjs keeps both in
// step with the chart and the scoring.
export const MAX_SCORES = Object.freeze([139000, 155000, 225000]);
// extras_max: the most holds and balloons pay whatever the judgments say (tools/data/score-ceiling.mjs, same +5%).
export const EXTRAS_MAX = Object.freeze([80000, 81000, 84000]);
const rules = (judgments, ceilings, extras, figureId) => Object.freeze({ judgments: Object.freeze(judgments), ceilings: Object.freeze(ceilings), extras: Object.freeze(extras), figureId });
// The server calls the board key figure_id. For a free-choice song it is the song id.
export const VERSION_RULES = Object.freeze({
  'mulassa-v1': rules([150, 181, 318], [147000, 163000, 250000], [63000, 60000, 65000], 'mulassa-valls'),
  [SHORT_SCORE_VERSION]: rules([108, 133, 240], [109000, 122000, 193000], [50000, 48000, 51000], 'mulassa-valls'),
  [LEADERBOARD_VERSION]: rules(EXPECTED_JUDGMENTS, MAX_SCORES, EXTRAS_MAX, 'mulassa-valls'),
  [DRAC_SCORE_VERSION]: rules([106, 200, 277], [225000, 267000, 302000], [171000, 165000, 157000], 'drac-valls'),
  [BOU_SCORE_VERSION]: rules([155, 227, 356], [205000, 248000, 323000], [122000, 126000, 130000], 'bou-tradicional-valls'),
  [MEDLEY_SCORE_VERSION]: rules([82, 133, 248], [115000, 149000, 210000], [67000, 68000, 63000], MEDLEY_BOARD_ID),
  'aligot-v1': rules([68, 124, 190], [107000, 143000, 178000], [67000, 67000, 62000], 'aligot'),
  'bequetero-v1': rules([63, 94, 155], [104000, 123000, 158000], [67000, 67000, 62000], 'bequetero'),
  'polca-ours-v1': rules([65, 115, 194], [102000, 133000, 188000], [63000, 58000, 60000], 'polca-ours'),
  'polca-cervesa-v1': rules([61, 93, 168], [98000, 122000, 163000], [63000, 68000, 63000], 'polca-cervesa'),
});
// Only these may be published from this client (the server also checks each one's ranking window). The two older Mulassa
// versions stay readable as history.
const PUBLISHABLE = [LEADERBOARD_VERSION, DRAC_SCORE_VERSION, BOU_SCORE_VERSION, ...Object.keys(SONG_BOARDS)];
export const FIGURE_VERSIONS = Object.freeze(Object.fromEntries(PUBLISHABLE.map(v => [VERSION_RULES[v].figureId, v])));

function matchesRunFigure(version, id) {
  if (id == null) return true; // the immutable submission needs only the version
  if (SONG_BOARDS[version]) return typeof id === 'string' && id !== SONG_BOARDS[version] && PLAYABLE_IDS.includes(id);
  return id === VERSION_RULES[version].figureId;
}

// the server's rules (202609280009_alias_hardening.sql) mirrored by src/services/alias-rules.js: one check for both
export function normalizeAlias(value) {
  if (typeof value !== 'string') return null;
  const r = checkAlias(value, { extras: true });
  return r.ok ? r.alias : null;
}

export function validResult(result) {
  if (!result || !Object.hasOwn(VERSION_RULES, result.version) || !matchesRunFigure(result.version, result.figureId)
    || !Number.isInteger(result.difficulty) || result.difficulty < 0 || result.difficulty > 2) return false;
  const contract = VERSION_RULES[result.version];
  const c = result.counts;
  return c && ['perfect', 'good', 'miss'].every(k => Number.isSafeInteger(c[k]) && c[k] >= 0)
    && c.perfect + c.good + c.miss === contract.judgments[result.difficulty]
    && Number.isSafeInteger(result.score) && result.score >= 0 && result.score <= contract.ceilings[result.difficulty]
    && Number.isSafeInteger(result.maxCombo) && result.maxCombo >= 0 && result.maxCombo <= c.perfect + c.good;
}

export function snapshotResult(game, { reason, query, debugUsed = false }) {
  const version = game.figureVersion ?? LEADERBOARD_VERSION;
  if (!PUBLISHABLE.includes(version) || !matchesRunFigure(version, game.figureId)) return null;
  if (game.runRanked === false) return null; // an «Assaig»: the song's board was not open when the run started
  if (reason !== 'end' || game.practice || debugUsed || ['autoplay', 'from', 'view', 'canco'].some(k => query.has(k)) || strippedRun(query)) return null; // ?perf alone is public: a real run
  const result = { version, difficulty: game.diff,
    counts: Object.freeze({ perfect: game.counts.perfect, good: game.counts.good, miss: game.counts.miss }),
    score: game.score, maxCombo: game.maxCombo };
  return validResult(result) ? Object.freeze(result) : null;
}
