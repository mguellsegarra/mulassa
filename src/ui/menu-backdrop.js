// Portrait phones: the menus (the song-first home, its steps and the sheets over it) sit on a still painting instead of
// the live plaça, and the 3D stops drawing under it. The splash, play, «Mira el ball» and free play keep the 3D.
// The canvas keeps its last frame while the painting fades in; leaving, the 3D draws again under it as it fades out.
// The layer is [hidden] whenever it is not on show: an invisible full-screen layer is still composited every frame on
// Safari (docs/agents/graphics.md). It is unhidden a frame before it fades in, so the fade has a start to run from,
// and it shows once during the selector's rehearsal under the page cover (select-warm.js), its first paint paid there.
import { G } from '../game/state.js';
import { COARSE, isTablet } from '../core/env.js';
import { selectRehearsing } from './select-warm.js';

const BACKDROP_FADE_MS = 300; // the CSS fade (.25 s) and a frame
let backdropShown = false, backdropOffAt = -Infinity;
// Every frame; returns whether the 3D may skip drawing (the painting covers it)
export function menuBackdrop(freePlay, now, doc = document) {
  const phone = COARSE.matches && !isTablet();
  const on = G.state === 'select' && !freePlay && phone;
  const el = doc.getElementById('menu-bg');
  if (!el) return false;
  if (on || phone && G.state === 'splash' && selectRehearsing()) {
    if (el.hidden) { el.hidden = false; return false; } // (the 3D draws one more frame under the unhidden, transparent layer)
    if (!backdropShown) doc.body.toggleAttribute('data-menu-bg', backdropShown = true);
    return on;
  }
  if (backdropShown) { doc.body.toggleAttribute('data-menu-bg', backdropShown = false); backdropOffAt = G.state === 'splash' ? -Infinity : now; }
  if (!el.hidden && now - backdropOffAt > BACKDROP_FADE_MS) el.hidden = true;
  return false;
}
