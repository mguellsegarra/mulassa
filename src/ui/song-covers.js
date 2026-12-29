// Kawaii mascot note covers per song motif for the home selector (WebP assets with SVG fallback).

export const NOTE_ASSETS = Object.freeze({
  mulassa: '/song-notes/mulassa.webp',
  drac: '/song-notes/drac.webp',
  bou: '/song-notes/bou.webp',
  nadal: '/song-notes/nadal.webp',
  aligot: '/song-notes/aligot.webp',
  bequetero: '/song-notes/bequetero.webp',
  'polca-ours': '/song-notes/polca-ours.webp',
  'polca-cervesa': '/song-notes/polca-cervesa.webp',
});

// the drawn note in the song's accent, for a song with no mascot art yet
const noteFallback = (entry, attrs = '') => {
  const fill = entry?.accent || '#ffcf4f';
  return `<svg${attrs} viewBox="0 0 120 120" aria-hidden="true">`
    + `<circle cx="60" cy="60" r="46" fill="${fill}" opacity=".18"/>`
    + `<g stroke="#2a151c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" fill="${fill}">`
    + '<path d="M56 77V12Q56 5 63 9C78 25 107 16 101 48Q94 39 71 36V42Q103 47 95 71Q86 59 71 59V81Q72 105 40 107C7 110 9 74 40 71Q50 70 56 77Z"/>'
    + '</g></svg>';
};
// an image URL for the song's cover: its mascot art, else the drawn note as a data URL (board pickers, the Saló's masks)
export const noteSrc = entry => NOTE_ASSETS[entry?.motif]
  ?? `data:image/svg+xml,${encodeURIComponent(noteFallback(entry, ' xmlns="http://www.w3.org/2000/svg"')).replace(/'/g, '%27')}`;

export function songNoteSvg(entry) {
  const src = NOTE_ASSETS[entry?.motif];
  if (src) {
    return `<img class="hs-note-svg" src="${src}" alt="" width="74" height="74" decoding="async" draggable="false">`;
  }
  return noteFallback(entry, ' class="hs-note-svg"');
}
