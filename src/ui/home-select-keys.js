// The home selector's keyboard: Escape closes or steps back, arrows move through songs, figures and levels, Enter plays on.
import { openSongs } from '../game/figure-song.js';
import { DIFFS } from '../game/chart.js';

export function bindHomeSelectKeys({ win, doc, root, ui, sel, modal, busy, sfx }) {
  win.addEventListener('keydown', e => {
    if (!sel.shown || e.altKey || e.ctrlKey || e.metaKey) return;
    if (modal.isOpen) {
      if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) modal.dismiss(); }
      return;
    }
    if (ui.compatOpen) {
      if (e.key === 'Escape') { e.preventDefault(); sfx('menu'); ui.closeCompat(); }
      return;
    }
    if (busy()) return;
    if ((e.key === 'Enter' || e.key === ' ') && root.contains(doc.activeElement) && doc.activeElement.matches?.('[data-locked-song]')) {
      e.preventDefault();
      if (!e.repeat) doc.activeElement.click();
      return;
    }
    if (e.key === 'Escape' && sel.stepIndex > 1) { e.preventDefault(); sel.goStep(sel.stepIndex - 1); return; }
    const v = sel.view();
    if (v === 'songs' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const allowed = openSongs().filter(s => !sel.isSongLocked(s));
      const idx = Math.max(0, allowed.indexOf(sel.song));
      const next = allowed[(idx + (e.key === 'ArrowDown' ? 1 : -1) + allowed.length) % allowed.length];
      if (next) { sel.pickSong(next.id, false); ui.focusCurrent(v); }
    } else if (v === 'figures' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const idx = Math.max(0, sel.live.indexOf(sel.figure));
      const next = sel.live[(idx + (e.key === 'ArrowDown' ? 1 : -1) + sel.live.length) % sel.live.length];
      if (next) { sel.pickFigure(next.id, false); ui.focusCurrent(v); }
    } else if (v === 'level' && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      sel.pickLevel((sel.level + (e.key === 'ArrowDown' ? 1 : -1) + DIFFS.length) % DIFFS.length); ui.focusCurrent(v);
    } else if (e.key === 'Enter' && root.contains(doc.activeElement)) {
      if (e.repeat) { e.preventDefault(); return; }
      if (doc.activeElement.matches?.('[data-song-id],[data-fig-id],[data-level]')) { e.preventDefault(); ui.priBtn.click(); }
    } else if (e.key === ' ' && root.contains(doc.activeElement) && doc.activeElement.matches?.('[data-song-id],[data-fig-id]')) {
      e.preventDefault();
      if (!e.repeat) doc.activeElement.click();
    }
  });
}
