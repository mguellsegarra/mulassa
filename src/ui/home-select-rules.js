// Pure availability, ordering and compatibility rules for the 3-step home selector.
import { FIGURES, MULASSA, playable } from '../game/figures.js';
import { traitsOf } from '../figures/index.js';
import { HIVERN_2027_AT, openSongs, songById, songAnalyticsId } from '../game/figure-song.js';
import { analytics } from '../services/analytics.js';

// Before Hivern 2027 the Campanar leads (Figura first); from 1 Jan 2027 00:00 the 4 new songs lead (Cançó first).
export const defaultStartBy = (now = Date.now()) => (now >= HIVERN_2027_AT ? 'songs' : 'figures');

// Release novelty figure first so the default Figura tab opens on it.
export const orderedLiveFigures = () => FIGURES.filter(playable)
  .sort((a, b) => Number(Boolean(traitsOf(b.id)?.novelty)) - Number(Boolean(traitsOf(a.id)?.novelty)));

export const openSongById = id => openSongs().find(s => s.id === id) ?? null;

export const openFreeSong = () => openSongs().find(s => !s.figureId) ?? null;

export const isSongLockedForFigure = (startBy, stepIndex, figure, entry) => (
  startBy === 'figures' && stepIndex === 2 && Boolean(entry.figureId) && entry.figureId !== figure.id
);

// When starting by song, an own-dance song locks to its figure; otherwise keep the last playable figure.
export function playableFigureForSong(live, entry, figure, lastPlayable) {
  const own = entry?.figureId ? live.find(f => f.id === entry.figureId) : null;
  return own ?? (playable(figure) ? figure : lastPlayable) ?? live[0] ?? MULASSA;
}

// When starting by figure, swap out any song belonging to a different figure.
export function compatibleSongForFigure(figure, currentSong) {
  if (!currentSong?.figureId || currentSong.figureId === figure.id) return currentSong;
  return songById(figure.id) ?? openFreeSong() ?? openSongs()[0] ?? currentSong;
}

// Replacement when the active song closes at a calendar boundary (e.g. Medley at midnight).
export function fallbackForClosedSong(startBy, figure) {
  return (startBy === 'figures' && openSongById(figure.id)) || openSongs()[0];
}

// Clamp step navigation and skip step 2 (figure) when a song owns its figure.
export function resolveNextStep(startBy, currentStep, nextIdx, songEntry) {
  let clamped = Math.max(1, Math.min(3, nextIdx));
  if (startBy === 'songs' && clamped === 2 && songEntry.figureId) {
    clamped = currentStep === 3 ? 1 : 3;
  }
  return clamped;
}

export const shouldKeepPreview = (startBy, fromView, nextStep) => (
  fromView === 'songs' && ((startBy === 'figures' && nextStep === 2) || (startBy === 'songs' && nextStep === 1))
);

export function recordHomePick(view, step, { songEntry, figure, level }) {
  if (view === 'songs') analytics.pick('song', songAnalyticsId(songEntry), step);
  else if (view === 'level') analytics.pick('difficulty', level, step);
  else if (!figure.invite) analytics.pick('figure', figure.id, step);
}

