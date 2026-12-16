// The list scrolls independently of the step heading and main button. Song changes steer their own scroll.
import { createSongFlip } from './song-flip.js';
import { num } from './sheet-kit.js';
import { tr } from '../i18n/messages.js';

export function createHomeScroll(win, bodyEl, scrollWrap, moreBtn) {
  const moreSpan = moreBtn.querySelector('span');
  const flip = createSongFlip(win, bodyEl, { onFrame: updateFades, onSettled: updateScrollHints });
  const current = () => bodyEl.querySelector('.hs-song.on, .hs-fig-row.on, .hs-lvl.on');

  // Each fade is as deep as what is left to scroll on its side: it grows and goes with the list instead of popping
  function updateFades() {
    const above = bodyEl.scrollTop, below = bodyEl.scrollHeight - bodyEl.clientHeight - above;
    // On a short screen the selected card may just fit. Keep both its title and its last score legible.
    const r = current()?.getBoundingClientRect(), box = bodyEl.getBoundingClientRect();
    const zoom = flip.zoomOf(box);
    const top = r && r.top >= box.top - 1 ? (r.top - box.top) / zoom : 22;
    const bottom = r && r.bottom <= box.bottom + 1 ? (box.bottom - r.bottom) / zoom : 28;
    for (const [side, left] of [['top', Math.min(above, 22, top)], ['bot', Math.min(below, 28, bottom)]]) {
      scrollWrap.toggleAttribute(`data-fade-${side}`, left > 1);
      scrollWrap.style.setProperty(`--hs-fade-${side}`, `${Math.max(0, left)}px`);
    }
    return below;
  }

  function updateScrollHints() {
    if (flip.running) return; // the moving rows would miscount
    // Compare with the whole slot including the body's two 6px focus gutters. Reserve it throughout the scroll,
    // even at the bottom, so hiding the button never shifts a card or changes the scroll range.
    const overflow = bodyEl.scrollHeight > scrollWrap.clientHeight + 12 + 8;
    scrollWrap.toggleAttribute('data-overflow', overflow);
    const below = updateFades();
    if (!overflow || !(below > 8)) { moreBtn.hidden = true; return; }
    const bRect = bodyEl.getBoundingClientRect(), fold = bRect.bottom + 18 * flip.zoomOf(bRect);
    let hiddenBelow = 0;
    for (const child of bodyEl.children) {
      const r = child.getBoundingClientRect();
      // a row cut off at the fold counts; the open card does not, its board is not «more» to scroll to
      if (r.height > 0 && !child.classList.contains('on') && r.bottom > fold) hiddenBelow++;
    }
    if (hiddenBelow > 0) {
      const label = tr('ui.select.moreRows', { count: hiddenBelow, n: num(hiddenBelow) });
      if (moreSpan.textContent !== label) moreSpan.textContent = label;
      moreBtn.hidden = false;
    } else {
      moreBtn.hidden = true;
    }
  }

  bodyEl.addEventListener('scroll', updateScrollHints, { passive: true });
  moreBtn.addEventListener('click', () => {
    flip.release();
    const height = bodyEl.clientHeight, step = Math.max(140, Math.round(height * 0.55));
    // Safari can paint a smooth scroll past the last row while taps land at the clamped position.
    const top = Math.min(bodyEl.scrollTop + step, bodyEl.scrollHeight - height);
    bodyEl.scrollTo({ top, behavior: win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 'auto' : 'smooth' });
  });

  function revealCurrent() {
    if (flip.running) return;
    const row = current();
    if (!row) return;
    const box = bodyEl.getBoundingClientRect(), r = row.getBoundingClientRect();
    const zoom = flip.zoomOf(box), pad = Math.max(0, Math.min(28 * zoom, (box.height - r.height) / 2));
    // Back from difficulty must leave the same titles in reach as opening the song.
    if (row.dataset?.songId && r.height <= box.height) {
      const top = flip.finalScroll(row, (r.top - box.top) / zoom, zoom);
      if (Math.abs(bodyEl.scrollTop - top) < 0.5) return;
      bodyEl.scrollTop = top;
    } else if (r.top < box.top + pad || r.height > box.height) bodyEl.scrollTop += (r.top - box.top - pad) / zoom;
    else if (r.bottom > box.bottom - pad) bodyEl.scrollTop += (r.bottom - box.bottom + pad) / zoom;
    else return;
    updateScrollHints();
  }

  return { flip, updateScrollHints, revealCurrent };
}
