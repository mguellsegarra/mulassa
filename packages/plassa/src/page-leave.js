// Leaving the page: hidden, the window losing focus (another app, Control Centre, the URL bar, devtools),
// pagehide (bfcache) or freeze. A run must pause then, sound or not (mulassa.cat's ui/pause-actions.js);
// page-audio.js stops the sound on the same events.
export const pageActive = () => !document.hidden && document.hasFocus();
// { desktop: false } (Pixel Fire): with no touch pointer a run never pauses by itself; a hidden tab stops rAF, so the board
// stands still on its own, and page-audio.js with the same option lets the music go on in the other tab.
export const touchPage = () => matchMedia('(any-pointer: coarse)').matches;
export function onPageLeave(fn, { desktop = true } = {}) {
  if (!desktop && !touchPage()) return;
  const check = () => { if (!pageActive()) fn(); };
  // WebKit/iOS Safari can leave document.hasFocus() true during window blur (Control Centre, overlays); blur does not bubble.
  const onBlur = e => { if (!e || !e.bubbles || e.target === globalThis) fn(); };
  document.addEventListener('visibilitychange', check);
  document.addEventListener('freeze', fn);
  addEventListener('blur', onBlur);
  addEventListener('pagehide', fn);
}
// Back on the page (shown, focused, out of bfcache): fn runs once the page is active again.
export function onPageReturn(fn) {
  const check = () => { if (pageActive()) fn(); };
  document.addEventListener('visibilitychange', check);
  addEventListener('focus', check);
  addEventListener('pageshow', check);
}
