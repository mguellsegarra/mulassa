// mulassa-v3 (the reference-led dance), drac-v1 and bou-v1 are score families of their own: raw points, never compared with
// older versions. mulassa-v1 (raw) and mulassa-v2-short (scaled) stay readable as history only.
// The v2 anchors come from the full and short charts: chronological perfect judgments, full holds, actual finale,
// 12 balloon taps/s (tools/data/reference-score.mjs). Security ceilings use a separate conservative bound.
// This is a proportional calibration, not an exact reconstruction of removed player inputs.
export const CURRENT_SCORE_VERSION = 'mulassa-v3';
export const SHORT_SCORE_VERSION = 'mulassa-v2-short';
export const DRAC_SCORE_VERSION = 'drac-v1';
export const BOU_SCORE_VERSION = 'bou-v1'; // records and online board share the unchanged chart
export const MEDLEY_SCORE_VERSION = 'medley-nadalenc-v1';
export const MEDLEY_BOARD_ID = 'medley-nadalenc';
export const LEGACY_SCORE_VERSION = 'mulassa-v1';
// A free-choice song has one board for its chart, whichever figure danced it: version → board id (the song's id).
export const SONG_BOARDS = Object.freeze({
  [MEDLEY_SCORE_VERSION]: MEDLEY_BOARD_ID, 'aligot-v1': 'aligot', 'bequetero-v1': 'bequetero',
  'polca-ours-v1': 'polca-ours', 'polca-cervesa-v1': 'polca-cervesa',
});
export const ONLINE_SCORE_VERSIONS = Object.freeze(new Set([
  LEGACY_SCORE_VERSION, SHORT_SCORE_VERSION, CURRENT_SCORE_VERSION, DRAC_SCORE_VERSION, BOU_SCORE_VERSION, ...Object.keys(SONG_BOARDS),
]));
export const boardIdForRun = (figureId, version) => SONG_BOARDS[version] ?? figureId;
export const FULL_SCORE_ANCHORS = Object.freeze([96572, 113940, 196572]);
export const SHORT_SCORE_ANCHORS = Object.freeze([69350, 83540, 149972]);

export function comparableScore(raw, difficulty, version = CURRENT_SCORE_VERSION) {
  if (version !== SHORT_SCORE_VERSION && ONLINE_SCORE_VERSIONS.has(version)) return raw;
  if (version !== SHORT_SCORE_VERSION || !Number.isInteger(difficulty) || difficulty < 0 || difficulty > 2)
    throw new RangeError('Unknown score version or difficulty');
  return Math.round(raw * FULL_SCORE_ANCHORS[difficulty] / SHORT_SCORE_ANCHORS[difficulty]);
}
