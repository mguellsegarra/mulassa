// Active generated arrangement. Live bindings keep every consumer on the same song without editing its data.
import mulassaSong from '../song-mulassa.json' with { type: 'json' };
import dracSong from '../song-drac.json' with { type: 'json' };
import bouSong from '../song-bou.json' with { type: 'json' };
import medleySong from '../song-medley-nadalenc.json' with { type: 'json' };
import aligotSong from '../song-aligot.json' with { type: 'json' };
import bequeteroSong from '../song-bequetero.json' with { type: 'json' };
import polcaOursSong from '../song-polca-ours.json' with { type: 'json' };
import polcaCervesaSong from '../song-polca-cervesa.json' with { type: 'json' };
import { beatAtTime, timeAtBeat } from '../core/beat-grid.js';
import { FIGURES, MULASSA, DRAC, BOU, playable, recordKey, readFigureRecord, saveFigureRecord } from './figures.js';
import { MEDLEY_BOARD_ID, MEDLEY_SCORE_VERSION, ONLINE_SCORE_VERSIONS } from './score-scale.js';
import { setFigureTheme } from './figure-theme.js';
import { traitsOf } from '../figures/index.js';

const FIGURE_SONGS = { [MULASSA.id]: mulassaSong, [DRAC.id]: dracSong, [BOU.id]: bouSong };
// Hivern 2027 starts at midnight, Catalan time: the Medley leaves, three songs arrive and the Aligot's board opens.
export const HIVERN_2027_AT = Date.parse('2027-01-01T00:00:00+01:00');
// Every production song, newest release first. availableFrom/Until gate the selector; rankedFrom/Until gate the online board
// (the server's versions.ranked_from/until). A song past its dates stays here: the Saló de la fama and old records still name it.
export const TAP_SONGS = Object.freeze([
  { id: 'bequetero', title: 'El Bequetero', composer: 'Gustavo Pascual Falcó', year: 1942, // i18n-ok: song title and composer are proper names
    data: bequeteroSong, figureId: null, cover: null, version: 'bequetero-v1', novelty: true,
    availableFrom: HIVERN_2027_AT, rankedFrom: HIVERN_2027_AT,
    motif: 'bequetero', hero: ['#7a3b12', '#341808'], accent: '#ffb46e' },
  { id: 'polca-ours', title: 'Polca d’Ours', composerKey: 'ui.select.traditional', year: null, // i18n-ok: song title is a proper name
    data: polcaOursSong, figureId: null, cover: null, version: 'polca-ours-v1', novelty: true,
    availableFrom: HIVERN_2027_AT, rankedFrom: HIVERN_2027_AT,
    motif: 'polca-ours', hero: ['#3d4f6b', '#1a2333'], accent: '#d6e6ff' },
  { id: 'polca-cervesa', title: 'Polca de la cervesa', composer: 'Jaromír Vejvoda', year: 1927, // i18n-ok: song title and composer are proper names
    data: polcaCervesaSong, figureId: null, cover: null, version: 'polca-cervesa-v1', novelty: true,
    availableFrom: HIVERN_2027_AT, rankedFrom: HIVERN_2027_AT,
    motif: 'polca-cervesa', hero: ['#8a6a12', '#3a2c08'], accent: '#ffe27a' },
  { id: 'aligot', title: 'Aligot', composer: 'Manel Saderra i Puigferrer', year: null,
    data: aligotSong, figureId: null, cover: null, version: 'aligot-v1', novelty: true, rankedFrom: HIVERN_2027_AT,
    motif: 'aligot', hero: ['#2f5d3a', '#142a1a'], accent: '#c8f08a' },
  { id: MEDLEY_BOARD_ID, title: 'Medley Nadalenc', composerKey: 'ui.select.traditional', year: null,
    data: medleySong, figureId: null, cover: null, version: MEDLEY_SCORE_VERSION,
    availableUntil: HIVERN_2027_AT, rankedUntil: HIVERN_2027_AT,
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
const withinWindow = (t, from, until) => (from == null || t >= from) && (until == null || t < until);
// the songs the selector offers at `now`
export const openSongs = (now = Date.now()) => TAP_SONGS.filter(s => withinWindow(now, s.availableFrom, s.availableUntil));
// a run of this song may go on the online board at `now` (an open song before its rankedFrom is an «Assaig»)
export const isRanked = (entry, now = Date.now()) => Boolean(entry && ONLINE_SCORE_VERSIONS.has(entry.version) && withinWindow(now, entry.rankedFrom, entry.rankedUntil));
// the next instant a song opens, closes or starts ranking; null when no date is left
export function nextSongBoundary(now = Date.now()) {
  const next = TAP_SONGS.flatMap(s => [s.availableFrom, s.availableUntil, s.rankedFrom, s.rankedUntil]).filter(t => t != null && t > now);
  return next.length ? Math.min(...next) : null;
}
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
  if (!keepSong) applySongData(songById(figure.id) ?? openSongs().find(s => !s.figureId) ?? TAP_SONGS[0]);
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
