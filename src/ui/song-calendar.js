// The songs' dates (figure-song.js: availableFrom/Until, rankedFrom/Until) turning while the page is open, as at midnight
// on 1 January 2027. onTurn() runs once each time one passes: a timer waits for the next, and the page coming back
// (a phone asleep through midnight runs its timers late, or a page restored from the back/forward cache) checks again.
import { nextSongBoundary } from '../game/figure-song.js';

const MAX_DELAY = 2 ** 31 - 1; // setTimeout's own ceiling (~24.8 days): a later date is waited for in steps

export function watchSongDates({ onTurn, win = globalThis, doc = document, now = () => Date.now() }) {
  let next = nextSongBoundary(now()), timer = 0;
  function check() {
    win.clearTimeout(timer);
    const t = now();
    if (next != null && t >= next) { next = nextSongBoundary(t); onTurn(); }
    if (next != null) timer = win.setTimeout(check, Math.min(next - t, MAX_DELAY) + 50);
  }
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) check(); });
  try { win.addEventListener('pageshow', check); } catch { /* an extension's proxy over window: the timer and visibility still check */ }
  check();
  return { check };
}
