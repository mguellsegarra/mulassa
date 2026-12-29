// The home selector's clicks: step header, start switch, song/figure/level rows, their buttons and the compatibility sheet.
import { FIGURES } from '../game/figures.js';
import { songById } from '../game/figure-song.js';
import { compatModalHtml } from './home-select-render.js';

export function bindHomeSelectClicks({ ui, sel, modal, preview, hearts, busy, sfx, onHowto }) {
  const { topEl, stepHdEl, bodyEl, secBtn, priBtn, compatEl } = ui;
  topEl.addEventListener('click', e => {
    const b = e.target.closest?.('[data-goto]');
    if (!b) return;
    const target = b.dataset.goto;
    if (target === 'songs') sel.goStep(sel.startBy === 'songs' ? 1 : 2);
    else sel.goStep(sel.startBy === 'figures' ? 1 : 2);
  });
  stepHdEl.addEventListener('click', e => {
    const sw = e.target.closest?.('[data-start-by]');
    if (sw) sel.setStartBy(sw.dataset.startBy);
  });
  compatEl.addEventListener('cancel', () => sfx('menu')); // a tap outside (backdrop.js), Android's back
  compatEl.addEventListener('click', e => {
    if (e.target.closest?.('[data-compat-close]')) {
      sfx('menu'); ui.closeCompat(); return;
    }
    const useSong = e.target.closest?.('[data-compat-use-song]');
    const altSong = e.target.closest?.('[data-compat-alt-song]');
    if (useSong || altSong) {
      const target = songById(useSong?.dataset.compatUseSong ?? altSong.dataset.compatAltSong);
      if (target) sel.useSong(target, Boolean(useSong));
      sfx('menu'); ui.closeCompat(); sel.refresh();
      ui.focusCurrent(sel.view()); // the locked row that opened the sheet can be gone
    }
  });
  bodyEl.addEventListener('click', e => {
    const lockedEl = e.target.closest?.('[data-locked-song]');
    if (lockedEl) {
      const target = songById(lockedEl.dataset.lockedSong);
      if (target) {
        sfx('menu');
        const owner = target.figureId ? FIGURES.find(f => f.id === target.figureId) ?? null : null;
        ui.openCompat(compatModalHtml(target, sel.figure, owner, sel.fallbackSong()));
      }
      return;
    }
    const prev = e.target.closest?.('[data-preview-song]');
    if (prev) { e.stopPropagation(); preview.toggle(songById(prev.dataset.previewSong)); return; }
    const watch = e.target.closest?.('[data-watch-song]');
    if (watch) {
      e.stopPropagation();
      const target = songById(watch.dataset.watchSong);
      if (target) sel.watch(target, 'walk' in watch.dataset);
      return;
    }
    const allFigsBtn = e.target.closest?.('[data-open-all-figs]');
    if (allFigsBtn) { sfx('menu'); modal.open(sel.figure, allFigsBtn); return; }
    if (e.target.closest?.('[data-open-howto]')) { sfx('menu'); onHowto(); return; }
    if (e.target.closest?.('[data-open-board]')) {
      sel.openBoard();
      return;
    }
    const heart = e.target.closest?.('[data-heart-id]');
    if (heart) {
      e.stopPropagation();
      const f = FIGURES.find(x => x.id === heart.dataset.heartId);
      if (f && !f.invite) hearts?.tap(f, heart);
      return;
    }
    if (e.target.closest?.('.hs-open')) return;
    const songEl = e.target.closest?.('[data-song-id]');
    if (songEl) { sel.pickSong(songEl.dataset.songId, false); return; }
    const figEl = e.target.closest?.('[data-fig-id]');
    if (figEl) { sel.pickFigure(figEl.dataset.figId, figEl.dataset.figId === sel.figure.id); return; }
    const lvlEl = e.target.closest?.('[data-level]');
    if (lvlEl) sel.pickLevel(Number(lvlEl.dataset.level));
  });

  secBtn.addEventListener('click', () => { if (sel.stepIndex > 1) sel.goStep(sel.stepIndex - 1); });
  priBtn.addEventListener('click', () => {
    if (priBtn.disabled || busy()) return;
    if (sel.stepIndex < 3) sel.goStep(sel.stepIndex + 1);
    else sel.play();
  });
}
