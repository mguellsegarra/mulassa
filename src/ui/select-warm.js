// The selector's first paint, paid under the page cover: Chrome compiles a GPU program for every kind of paint a page has
// not drawn yet, and the selector's first show did it right under the splash's tap (mobile: two ~300 ms frames, ~125 programs,
// 821-887 ms lost; rehearsed here 268-319, the longest frame 101-117). While the cover is up the selector shows once as it
// will look, inert and telling nothing (select-ui.js visible's rehearsal), then hides; the cover lifts after it.
// A home with more screens than its first (home-select-rehearsal.js) shows them one after another.
const REHEARSAL_MS = 900, SCREEN_MS = 300, REHEARSAL_MAX = 2500, SCREEN_MAX = 900; // long enough for its two heavy frames; a device that never runs smooth is let go
let rehearsal = 0, rehearsalAt = 0, screens = 1, screen = 0; // rehearsal: 0 not yet, 1 on show, 2 done
export const rehearsalScreens = n => { screens = n; };
export const rehearsalScreen = () => screen;
export const selectRehearsing = () => rehearsal === 1;
// The first real opening, from the splash, comes whole with the plaça's first frame (data-cut: no fade in, select-sizes.css):
// its fade left the plaça bare for a moment (half a second on an iPhone in Low Power Mode), which the stalled first
// frame used to hide. Called every frame the selector is on show (controls.js), before it is shown; acts once.
let selectEntered = false;
export function selectEntry(doc = document, win = globalThis) {
  if (selectEntered) return;
  selectEntered = true;
  const root = doc.getElementById('select');
  root?.setAttribute('data-cut', '');
  win.requestAnimationFrame?.(() => win.requestAnimationFrame(() => root?.removeAttribute('data-cut')));
}
// Every frame while the cover is up and the fonts are in. wanted: the splash is what the cover lifts on (not a debug
// flow already elsewhere); smooth: the frames run smooth again. True once the cover may lift.
export function rehearseSelect(now, smooth, wanted) {
  if (rehearsal === 0 && wanted) { rehearsal = 1; rehearsalAt = now; }
  else if (rehearsal !== 1 || !wanted || now - rehearsalAt > (screen ? (smooth ? SCREEN_MS : SCREEN_MAX) : smooth ? REHEARSAL_MS : REHEARSAL_MAX)) {
    if (rehearsal === 1 && wanted && screen < screens - 1) { screen++; rehearsalAt = now; }
    else rehearsal = 2;
  }
  return rehearsal === 2;
}
