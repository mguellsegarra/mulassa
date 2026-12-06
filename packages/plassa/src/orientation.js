// Phones play upright and tablets sideways, as in the Mulassa game: the other way round a cover asks to turn (the web can't
// lock orientation on iOS or outside fullscreen, so the cover is the lock; the app locks it). Mouse devices may have any window shape.
// A game whose page has <body class="tablet-free"> (Alchemy) lets a tablet stand either way.
import { nativeLock, nativeUnlock } from './native.js';

export const wrongOrient = ({ coarse, shortSide, w, h, tabletFree = false }) => coarse && (shortSide >= 600 ? !tabletFree && h > w : w > h);

export function setupOrientation(onWrong) {
  const coarse = matchMedia('(pointer: coarse)'), tabletFree = document.body.classList.contains('tablet-free');
  const check = () => {
    const tablet = coarse.matches && Math.min(screen.width, screen.height) >= 600;
    const wrong = wrongOrient({ coarse: coarse.matches, shortSide: Math.min(screen.width, screen.height), w: innerWidth, h: innerHeight, tabletFree });
    document.body.classList.toggle('tablet', tablet);
    document.body.classList.toggle('wrong-orient', wrong);
    if (wrong) onWrong();
  };
  addEventListener('resize', check);
  addEventListener('orientationchange', check);
  matchMedia('(orientation: portrait)').addEventListener('change', check); // iOS: resize can come with the old size
  const tablet = coarse.matches && Math.min(screen.width, screen.height) >= 600;
  if (tablet && tabletFree) nativeUnlock(); // another game's page may have locked it sideways
  else nativeLock(tablet ? 'landscape' : 'portrait');
  check();
}
