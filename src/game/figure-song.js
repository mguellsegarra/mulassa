// Active generated arrangement. Live bindings keep every consumer on the same song without editing its data.
import mulassaSong from '../song-mulassa.json' with { type: 'json' };
import dracSong from '../song-drac.json' with { type: 'json' };
import bouSong from '../song-bou.json' with { type: 'json' };
import medleySong from '../song-medley-nadalenc.json' with { type: 'json' };
import { beatAtTime, timeAtBeat } from '../core/beat-grid.js';
import { FIGURES, MULASSA, DRAC, BOU, playable, recordKey, readFigureRecord, saveFigureRecord } from './figures.js';
import { MEDLEY_BOARD_ID, MEDLEY_SCORE_VERSION } from './score-scale.js';
import { setFigureTheme } from './figure-theme.js';
import { traitsOf } from '../figures/index.js';

const FIGURE_SONGS = { [MULASSA.id]: mulassaSong, [DRAC.id]: dracSong, [BOU.id]: bouSong };
// Production songs shown on the home selector, newest release first: the Medley, then the Bou, Drac and Mulassa balls.
export const TAP_SONGS = Object.freeze([
  { id: MEDLEY_BOARD_ID, title: 'Medley Nadalenc', composerKey: 'ui.select.traditional', year: null,
    data: medleySong, figureId: null, cover: null, version: MEDLEY_SCORE_VERSION, novelty: true,
    motif: 'nadal', hero: ['#233b72', '#141e38'], accent: '#bceaff' },
  { id: BOU.id, title: BOU.song, composer: BOU.composer, year: BOU.year,
    data: bouSong, figureId: BOU.id, cover: '/share/bou-tradicional-valls.jpg', version: BOU.version,
    motif: 'bou', hero: ['#8a5a12', '#3a2508'], accent: '#ffd390' },
  { id: DRAC.id, title: DRAC.song, composer: DRAC.composer, year: DRAC.year,
    data: dracSong, figureId: DRAC.id, cover: '/share/drac-valls.jpg', version: DRAC.version,
    motif: 'drac', hero: ['#4a2368', '#22102f'], accent: '#a4f07e' },
  { id: MULASSA.id, title: MULASSA.song, composer: MULASSA.composer, year: MULASSA.year,
    data: mulassaSong, figureId: MULASSA.id, cover: '/share/mulassa-valls.jpg', version: MULASSA.version,
    motif: 'mulassa', hero: ['#6e1e2b', '#3a1319'], accent: '#ffcf4f' },
]);
export const songById = id => TAP_SONGS.find(s => s.id === id) ?? null;
// Keep the short ids in the published analytics history. Independent songs have their own id.
export const songAnalyticsId = entry => entry.figureId ? traitsOf(entry.figureId).key : entry.id;
export const menuSong = mulassaSong; // the menu loop, whoever is selected
export const figureSong = id => FIGURE_SONGS[id]; // any figure's song, selected or not (free mode's radio)
export let selectedFigure = MULASSA;
export let selectedSong = songById(MULASSA.id);
export let song = mulassaSong;
export const isOwnSong = () => song === FIGURE_SONGS[selectedFigure.id]; // danced by its own figure, not the generic engine
export let BEATS = song.beats;
export let BEAT = (BEATS.at(-1) - BEATS[0]) / (BEATS.length - 1);
export let FINALE_T = song.finale;
// Stage framing and body clearance are figure traits, independent of choreography's travel envelope.
export const figureScale = () => traitsOf(selectedFigure.id).sceneScale;
export const figureReach = () => traitsOf(selectedFigure.id).sceneReach;
function applySongData(entry) {
  selectedSong = entry;
  song = entry.data;
  BEATS = song.beats;
  BEAT = (BEATS.at(-1) - BEATS[0]) / (BEATS.length - 1);
  FINALE_T = song.finale;
}
export function setActiveSong(value) {
  const entry = typeof value === 'string' ? songById(value) : value;
  if (!entry?.data) return false;
  applySongData(entry);
  return true;
}
export function setFigureSong(value, { keepSong = false } = {}) {
  const figure = FIGURES.find(f => f.id === (typeof value === 'string' ? value : value?.id));
  if (!figure || !playable(figure)) return false;
  selectedFigure = figure;
  setFigureTheme(traitsOf(figure.id).key); // buttons, words and colours follow the figure
  if (!keepSong) applySongData(songById(figure.id) ?? TAP_SONGS.find(s => !s.figureId) ?? TAP_SONGS[0]);
  return true;
}
export function songRecordKey(entry, level) {
  if (entry?.figureId) {
    const fig = FIGURES.find(f => f.id === entry.figureId);
    if (fig) return recordKey(fig, level);
  }
  return `record-song-${entry?.id ?? 'unknown'}-${level}`;
}
export function readSongRecord(store, entry, level) {
  if (entry?.figureId) {
    const fig = FIGURES.find(f => f.id === entry.figureId);
    if (fig) return readFigureRecord(store, fig, level);
  }
  try { return JSON.parse(store.get(songRecordKey(entry, level))) || null; } catch { return null; }
}
export function saveSongRecord(store, entry, level, quality, rawScore, combo) {
  if (entry?.figureId) {
    const fig = FIGURES.find(f => f.id === entry.figureId);
    if (fig) { saveFigureRecord(store, fig, level, quality, rawScore, combo); return; }
  }
  store.set(songRecordKey(entry, level), JSON.stringify({ quality, score: rawScore, combo }));
}
// Both songs change tempo phrase by phrase: every reading goes through the local beat grid (beyond its ends, the first /
// last beat's length carries on). BEAT is only the song's mean beat, never a clock.
export const beatAt = t => beatAtTime(BEATS, t);
export const songTimeAtBeat = beat => timeAtBeat(BEATS, beat);
// Count-in follows the local beat intervals, including the accelerations and final ritardandos.
export const countInAt = t => [3, 2, 1].map(k => songTimeAtBeat(beatAt(t) - k));
export const countInDuration = t => t - songTimeAtBeat(beatAt(t) - 3);

// HUD countdown phase: integers 0/1/2 land on the very same clicks as countInAt().
export function countInPhase(t, target) {
  const phase = 3 + beatAt(t) - beatAt(target);
  const whole = Math.round(phase) || 0;
  return Math.abs(phase - whole) < 1e-9 ? whole : phase;
}

// Every figure counts in the same way (timbal, 3 2 1, BALLA! on the song's first beat); its song's own intro plays after.
export const startCueAt = from => BEATS.find(b => b >= from) ?? from;
