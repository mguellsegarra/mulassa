// 3-step song-first home selector (1. Cançó -> 2. Figura -> 3. Dificultat) over the live 3D plaça.
// Implements the same API contract as setupSelect so camera framing, sheets, idle reel and free play work unchanged.
import { FIGURES, MULASSA, playable, rememberedLevel, rememberLevel, INVITE } from '../game/figures.js';
import { TAP_SONGS, songById, readSongRecord } from '../game/figure-song.js';
import { DIFFS } from '../game/chart.js';
import { ownerKey } from '../services/leaderboard-identity.js';
import { analytics } from '../services/analytics.js';
import { Q } from '../core/env.js';
import { figureGroups } from './home-select-render.js';
import { mountHomeSelectShell } from './home-select-shell.js';
import { setupHomeSelectModal } from './home-select-modal.js';
import { createSongPreview } from './home-select-preview.js';

const DEMO_RECS = [
  [{ score: 98120, quality: 96 }, { score: 132399, quality: 91 }, null],
  [null, null, null],
  [{ score: 74200, quality: 82 }, null, null],
  [null, null, null],
];

export function setupHomeSelect({
  doc = document, win = globalThis, store, keyboard = () => false, busy = () => false,
  firstFigure = null, demo = false, getError = () => null, standing = () => Promise.resolve(null),
  ranked = false, onBoard = () => {}, sfx = () => {}, onPlay, onSelect = () => {}, onSong = () => {},
  onWatch = () => {}, onWalk = () => {}, onHowto = () => {}, onWrite = () => {}, onSound = () => {}, hearts, onPanel = () => {},
}) {
  const DEMO = demo && Boolean((import.meta.env ?? {}).DEV);
  const root = doc.getElementById('select');
  root.setAttribute('data-home-v2', '');
  const groups = figureGroups();
  const live = FIGURES.filter(playable);

  const ui = mountHomeSelectShell(doc, win, root);
  const { topEl, bodyEl, secBtn, priBtn } = ui;

  const qStep = Q.get('step');
  let stepIndex = qStep === 'level' ? 3 : qStep === 'figures' ? 2 : 1;
  let figure = live.find(f => f.id === firstFigure) ?? live[0] ?? MULASSA;
  let songEntry = songById(figure.id) ?? TAP_SONGS[0];
  let lastPlayable = figure;
  let level = rememberedLevel(store, songEntry.id);
  let shown = false, rehearsing = false, standReq = 0;
  const seenStand = new Map();

  const viewOf = () => (stepIndex === 3 ? 'level' : stepIndex === 2 ? 'figures' : 'songs');
  const recordsOf = (entry, idx) => DIFFS.map((_, l) => (DEMO ? DEMO_RECS[idx]?.[l] : readSongRecord(store, entry, l)) || null);
  const isSongNew = (entry, idx) => Boolean(entry.novelty) && recordsOf(entry, idx).every(r => !r);
  const standKey = entry => `${entry.id}:${ownerKey(store)}`;
  const standingOf = entry => (seenStand.has(standKey(entry)) ? seenStand.get(standKey(entry)) : null);

  const preview = createSongPreview({
    isActive: () => shown && stepIndex === 1,
    onSwitchSong(target) {
      if (target.id !== songEntry.id) {
        switchSong(target);
        ensurePlayableFigure(songEntry);
      }
    },
    onChange: () => paint(),
    onSound,
  });

  const modal = setupHomeSelectModal({
    doc, win, groups, initialFigure: figure, keyboard, hearts, sfx, onWrite,
    onPick(f) {
      if (stepIndex === 1) {
        const own = songById(f.id);
        if (own) { preview.stop(false); switchSong(own); }
      }
      figure = lastPlayable = f;
      onSelect(figure);
      paint(); measure();
      if (keyboard()) ui.focusCurrent(viewOf());
    },
  });

  function loadStanding(entry) {
    if (!ranked || !entry.figureId) return;
    const key = standKey(entry), mine = ++standReq;
    const fail = () => {
      if (mine !== standReq) return;
      seenStand.set(key, false);
      if (shown && stepIndex === 1 && songEntry.id === entry.id) paint();
    };
    standing(entry.figureId).then(s => {
      if (mine !== standReq) return;
      if (!s) { fail(); return; }
      seenStand.set(key, s);
      if (shown && stepIndex === 1 && songEntry.id === entry.id) paint();
    }, fail);
  }

  function switchSong(next) {
    songEntry = next;
    level = rememberedLevel(store, songEntry.id);
    onSong(songEntry);
    loadStanding(songEntry);
  }

  function ensurePlayableFigure(entry) {
    const own = entry?.figureId ? live.find(f => f.id === entry.figureId) : null;
    const target = own ?? (playable(figure) ? figure : lastPlayable);
    if (target && (target !== figure || !playable(figure))) {
      figure = lastPlayable = target;
      onSelect(figure);
    }
  }

  function pickSong(id, advance = false) {
    const next = songById(id);
    if (!next) return;
    const changed = next.id !== songEntry.id;
    if (changed) {
      preview.stop();
      sfx('menu');
      switchSong(next);
    }
    ensurePlayableFigure(songEntry);
    if (changed) { paint(); measure(); return; }
    paint();
    if (advance) goStep(songEntry.figureId ? 3 : 2);
  }

  function pickFigure(id, advance = false) {
    const next = id === INVITE.id ? INVITE : FIGURES.find(f => f.id === id);
    if (!next) return;
    if (next !== figure) {
      sfx('menu');
      figure = next;
      if (playable(figure)) { lastPlayable = figure; onSelect(figure); }
      paint(); measure();
      return;
    }
    if (advance && playable(figure)) goStep(3);
  }

  function pickLevel(l) {
    l = Math.max(0, Math.min(DIFFS.length - 1, l));
    if (l !== level) { level = l; rememberLevel(store, songEntry.id, l); sfx('menu'); paint(); }
  }

  function goStep(nextIdx) {
    let clamped = Math.max(1, Math.min(3, nextIdx));
    if (clamped === 2 && songEntry.figureId) clamped = stepIndex === 3 ? 1 : 3;
    if (clamped === 3) ensurePlayableFigure(songEntry);
    if (clamped === 3 && !playable(figure)) return;
    if (stepIndex === 1 && clamped !== 1) preview.stop(false);
    sfx('menu');
    stepIndex = clamped;
    if (stepIndex === 1) { ensurePlayableFigure(songEntry); loadStanding(songEntry); }
    if (stepIndex === 3) level = rememberedLevel(store, songEntry.id);
    paint();
    bodyEl.scrollTop = 0;
    measure();
    if (keyboard()) ui.focusCurrent(viewOf());
    if (stepIndex === 2) analytics.pick('song', songEntry.id, 'chosen');
    if (stepIndex === 3) analytics.pick('figure', figure.id, 'chosen');
  }

  function paint() {
    ui.paint({
      stepIndex, view: viewOf(), songEntry, figure, level, live,
      recordsOf, isSongNew, standingOf, ranked, previewSongId: preview.songId, hearts,
    });
    onPanel();
  }

  function measure() {
    if (!shown) return;
    api.band = ui.measure();
  }

  topEl.addEventListener('click', e => {
    const b = e.target.closest?.('[data-goto]');
    if (b) goStep(b.dataset.goto === 'songs' ? 1 : 2);
  });
  bodyEl.addEventListener('click', e => {
    const prev = e.target.closest?.('[data-preview-song]');
    if (prev) { e.stopPropagation(); preview.toggle(songById(prev.dataset.previewSong)); return; }
    const watch = e.target.closest?.('[data-watch-song]');
    if (watch) {
      e.stopPropagation();
      const target = songById(watch.dataset.watchSong);
      if (target) { preview.stop(false); songEntry = target; onSong(songEntry); ensurePlayableFigure(songEntry); ('walk' in watch.dataset ? onWalk : onWatch)(); }
      return;
    }
    const allFigsBtn = e.target.closest?.('[data-open-all-figs]');
    if (allFigsBtn) { sfx('menu'); modal.open(figure, allFigsBtn); return; }
    if (e.target.closest?.('[data-open-howto]')) { sfx('menu'); onHowto(); return; }
    if (e.target.closest?.('[data-open-board]')) {
      const fig = FIGURES.find(f => f.id === songEntry.figureId) ?? lastPlayable;
      if (!busy()) onBoard(fig);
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
    if (songEl) { pickSong(songEl.dataset.songId, songEl.dataset.songId === songEntry.id); return; }
    const figEl = e.target.closest?.('[data-fig-id]');
    if (figEl) { pickFigure(figEl.dataset.figId, figEl.dataset.figId === figure.id); return; }
    const lvlEl = e.target.closest?.('[data-level]');
    if (lvlEl) pickLevel(Number(lvlEl.dataset.level));
  });
  secBtn.addEventListener('click', () => { if (stepIndex > 1) goStep(stepIndex - 1); });
  priBtn.addEventListener('click', () => {
    if (priBtn.disabled || busy()) return;
    if (stepIndex < 3) goStep(stepIndex + 1);
    else { preview.stop(); rememberLevel(store, songEntry.id, level); sfx('menu'); onPlay(level, figure, songEntry); }
  });

  win.addEventListener('keydown', e => {
    if (!shown || e.altKey || e.ctrlKey || e.metaKey) return;
    if (modal.isOpen) {
      if (e.key === 'Escape') { e.preventDefault(); sfx('menu'); modal.close(); }
      return;
    }
    if (busy()) return;
    if (e.key === 'Escape' && stepIndex > 1) { e.preventDefault(); goStep(stepIndex - 1); return; }
    if (stepIndex === 1 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const i = (TAP_SONGS.indexOf(songEntry) + (e.key === 'ArrowDown' ? 1 : -1) + TAP_SONGS.length) % TAP_SONGS.length;
      pickSong(TAP_SONGS[i].id, false); ui.focusCurrent(viewOf());
    } else if (stepIndex === 2 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const idx = Math.max(0, live.indexOf(figure));
      const next = live[(idx + (e.key === 'ArrowDown' ? 1 : -1) + live.length) % live.length];
      if (next) { pickFigure(next.id, false); ui.focusCurrent(viewOf()); }
    } else if (stepIndex === 3 && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      pickLevel((level + (e.key === 'ArrowDown' ? 1 : -1) + DIFFS.length) % DIFFS.length); ui.focusCurrent(viewOf());
    } else if (e.key === 'Enter' && root.contains(doc.activeElement)) {
      if (e.repeat) { e.preventDefault(); return; }
      if (doc.activeElement.matches?.('[data-song-id],[data-fig-id],[data-level]')) { e.preventDefault(); priBtn.click(); }
    } else if (e.key === ' ' && root.contains(doc.activeElement) && doc.activeElement.matches?.('[data-song-id],[data-fig-id]')) {
      e.preventDefault();
      if (!e.repeat) doc.activeElement.click();
    }
  });
  win.addEventListener('resize', () => { if (shown) measure(); });

  const api = {
    band: null,
    measure,
    onSelect,
    get figure() { return figure; },
    get song() { return songEntry; },
    get pending() { return false; },
    get sheetOpen() { return modal.isOpen; },
    stopPreview() { preview.stop(); },
    visible(on, rehearsal = false) {
      ui.setError(getError() ?? '');
      if (on === shown && rehearsal === rehearsing) return;
      shown = on; rehearsing = rehearsal;
      root.hidden = !on; root.inert = !on || rehearsal;
      root.toggleAttribute('data-shown', on);
      doc.body.toggleAttribute('data-home-shown', on); // the corner sheets' zoom, without a :has() over [hidden]
      if (!on) { modal.close(); preview.stop(false); if (root.contains(doc.activeElement)) doc.activeElement.blur(); return; }
      if (stepIndex === 1) ensurePlayableFigure(songEntry);
      paint(); measure();
      if (rehearsal) return;
      onSong(songEntry);
      if (playable(figure)) onSelect(figure);
      if (stepIndex === 1) loadStanding(songEntry);
      analytics.visit();
      if (keyboard()) ui.focusCurrent(viewOf());
    },
    toLevels() { if (playable(figure)) goStep(3); },
    show(id) {
      const found = FIGURES.find(f => f.id === id);
      if (!shown || !found) return;
      preview.stop(false);
      const ownSong = songById(found.id);
      if (ownSong) switchSong(ownSong);
      figure = found;
      if (playable(figure)) { lastPlayable = figure; onSelect(figure); }
      stepIndex = ownSong?.figureId ? 1 : 2;
      paint(); measure();
      if (keyboard()) ui.focusCurrent(viewOf());
    },
    refocus() { if (shown && keyboard()) ui.focusCurrent(viewOf()); },
    reread() { seenStand.clear(); if (shown && stepIndex === 1) loadStanding(songEntry); },
    paintHearts() {
      if (shown && stepIndex === 2) ui.paintHearts(hearts);
      if (modal.isOpen) modal.paintHearts();
    },
  };
  return api;
}
