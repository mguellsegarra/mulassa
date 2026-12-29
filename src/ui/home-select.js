// 3-step song-first home selector (1. Cançó -> 2. Figura -> 3. Dificultat) over the live 3D plaça.
// Implements the same API contract as setupSelect so camera framing, sheets, idle reel and free play work unchanged.
import { FIGURES, MULASSA, playable, rememberedLevel, rememberLevel, INVITE } from '../game/figures.js';
import { songById } from '../game/figure-song.js';
import { DIFFS } from '../game/chart.js';
import { analytics } from '../services/analytics.js';
import { Q } from '../core/env.js';
import { mountHomeSelectShell, viewAt } from './home-select-shell.js';
import { setupHomeSelectModal } from './home-select-modal.js';
import { createSongPreview } from './home-select-preview.js';
import { bindHomeSelectClicks } from './home-select-clicks.js';
import { bindHomeSelectKeys } from './home-select-keys.js';
import { createHomeRehearsal } from './home-select-rehearsal.js';
import { createSongStandings } from './home-select-standings.js';
import {
  defaultStartBy, orderedLiveFigures, openSongById, openFreeSong, isSongLockedForFigure,
  playableFigureForSong, compatibleSongForFigure, fallbackForClosedSong,
  resolveNextStep, shouldKeepPreview, recordHomePick,
} from './home-select-rules.js';

export function setupHomeSelect({
  doc = document, win = globalThis, store, keyboard = () => false, busy = () => false,
  firstFigure = null, demo = false, getError = () => null, standing = () => Promise.resolve(null),
  ranked = false, onBoard = () => {}, sfx = () => {}, onPlay, onSelect = () => {}, onSong = () => {},
  onWatch = () => {}, onWalk = () => {}, onHowto = () => {}, onWrite = () => {}, onSound = () => {}, hearts, onPanel = () => {},
}) {
  const DEMO = demo && Boolean((import.meta.env ?? {}).DEV);
  const root = doc.getElementById('select');
  root.setAttribute('data-home-v2', '');
  const live = orderedLiveFigures();

  const ui = mountHomeSelectShell(doc, win, root);
  const { bodyEl } = ui;

  const qStep = Q.get('step');
  let winterFlipped = defaultStartBy() === 'songs';
  let startBy = qStep === 'songs' ? 'songs' : qStep === 'figures' ? 'figures' : defaultStartBy();
  let stepIndex = qStep === 'level' ? 3 : 1;
  let figure = live.find(f => f.id === firstFigure) ?? live[0] ?? MULASSA;
  let songEntry = (firstFigure && openSongById(firstFigure)) || fallbackForClosedSong(startBy, figure);
  let lastPlayable = figure;
  let level = rememberedLevel(store, songEntry.id);
  let shown = false, rehearsing = false;

  const viewOf = () => viewAt(startBy, stepIndex);
  const isSongLocked = entry => isSongLockedForFigure(startBy, stepIndex, figure, entry);
  const boards = createSongStandings({
    store, demo: DEMO, ranked, standing,
    update(entry, rows) {
      if (!shown || viewOf() !== 'songs' || songEntry.id !== entry.id) return;
      if (!ui.paintBoard(entry, rows, recordsOf(entry), ranked)) paint();
    },
  });
  const { recordsOf, standingOf, loadStanding } = boards;

  const preview = createSongPreview({
    doc, win,
    isActive: () => shown && viewOf() === 'songs',
    onSwitchSong(target) {
      if (target.id !== songEntry.id && !isSongLocked(target)) {
        switchSong(target);
        if (startBy === 'songs') ensurePlayableFigure(songEntry);
      }
    },
    onChange: () => paint(),
    onProgress: (elapsed, duration) => ui.setPreviewProgress(elapsed, duration),
    onSound,
  });

  const modal = setupHomeSelectModal({
    doc, win, initialFigure: figure, keyboard, hearts, sfx, onWrite,
    onPick(f) {
      figure = lastPlayable = f;
      onSelect(figure);
      if (stepIndex === 1) {
        const own = songById(f.id);
        if (own) { preview.stop(false); switchSong(own); }
        else if (startBy === 'figures') ensureCompatibleSongForFigure();
      }
      paintStep(false);
      if (keyboard()) ui.focusCurrent(viewOf());
    },
  });

  const where = { at: () => [startBy, stepIndex], go(by, step) { startBy = by; stepIndex = step; } };
  const rehearsed = createHomeRehearsal(modal, { ...where, paint: () => sel.refresh() });

  const recordPick = (view, step) => { if (shown && !rehearsing) recordHomePick(view, step, { songEntry, figure, level }); };

  function switchSong(next) {
    songEntry = next;
    level = rememberedLevel(store, songEntry.id);
    onSong(songEntry);
    loadStanding(songEntry);
  }

  function dropClosedSong() {
    if (openSongById(songEntry.id)) return;
    preview.stop(false);
    switchSong(fallbackForClosedSong(startBy, figure));
    if (startBy === 'songs') ensurePlayableFigure(songEntry);
  }
  function ensurePlayableFigure(entry) {
    const target = playableFigureForSong(live, entry, figure, lastPlayable);
    if (!target || (target === figure && playable(figure))) return;
    figure = lastPlayable = target;
    onSelect(figure);
  }
  function ensureCompatibleSongForFigure() {
    const next = compatibleSongForFigure(figure, songEntry);
    if (next && next !== songEntry) switchSong(next);
  }

  function pickSong(id, advance = false) {
    const next = openSongById(id);
    if (!next || isSongLocked(next)) return;
    const changed = next.id !== songEntry.id;
    if (changed) {
      preview.stop(false);
      sfx('menu');
      switchSong(next);
    }
    if (startBy === 'songs') ensurePlayableFigure(songEntry);
    if (changed) { paint(); measure(); return; }
    paint();
    if (advance) goStep(startBy === 'figures' ? 3 : (songEntry.figureId ? 3 : 2));
  }

  function pickFigure(id, advance = false) {
    const next = id === INVITE.id ? INVITE : FIGURES.find(f => f.id === id);
    if (!next) return;
    if (next !== figure) {
      sfx('menu');
      figure = next;
      if (playable(figure)) {
        lastPlayable = figure;
        onSelect(figure);
        if (startBy === 'figures') ensureCompatibleSongForFigure();
      }
      paint(); measure();
      return;
    }
    if (advance && playable(figure)) goStep(startBy === 'figures' ? 2 : 3);
  }

  function pickLevel(l) {
    l = Math.max(0, Math.min(DIFFS.length - 1, l));
    if (l !== level) { level = l; rememberLevel(store, songEntry.id, l); sfx('menu'); paint(); }
  }

  function setStartBy(mode) {
    if (mode !== 'songs' && mode !== 'figures') return;
    if (mode === startBy && stepIndex === 1) return;
    preview.stop(false);
    sfx('menu');
    startBy = mode;
    stepIndex = 1;
    if (startBy === 'songs') { ensurePlayableFigure(songEntry); loadStanding(songEntry); }
    paintStep();
  }

  function goStep(nextIdx) {
    const clamped = resolveNextStep(startBy, stepIndex, nextIdx, songEntry);
    if (startBy === 'figures' && clamped === 2) ensureCompatibleSongForFigure();
    if (clamped === 3 && startBy === 'songs') ensurePlayableFigure(songEntry);
    if (clamped === 3 && !playable(figure)) return;
    if (viewOf() === 'songs' && !shouldKeepPreview(startBy, viewOf(), clamped)) preview.stop(false);
    sfx('menu');
    // Confirm the step we left, including the fixed figure skipped by an own-dance song.
    for (let i = stepIndex; i < clamped; i++) recordPick(viewAt(startBy, i), 'chosen');
    stepIndex = clamped;
    const v = viewOf();
    if (v === 'songs') {
      if (startBy === 'songs') ensurePlayableFigure(songEntry);
      else ensureCompatibleSongForFigure();
      loadStanding(songEntry);
    }
    if (stepIndex === 3) level = rememberedLevel(store, songEntry.id);
    paintStep();
    if (keyboard()) ui.focusCurrent(v);
  }

  function paintStep(resetScroll = true) {
    paint();
    if (resetScroll) bodyEl.scrollTop = 0; // reset with the new list's layout, avoiding a forced layout on Play
    measure();
    ui.revealCurrent();
  }

  function paint() {
    recordPick(viewOf(), 'viewed');
    // The song card already shows its compulsory figure. It will skip the figure step.
    if (startBy === 'songs' && stepIndex === 1 && songEntry.figureId === figure.id) recordPick('figures', 'viewed');
    const prog = preview.duration > 0 ? preview.elapsed / preview.duration : 0;
    ui.paint({
      stepIndex, view: viewOf(), startBy, songEntry, figure, level, live,
      recordsOf, standingOf, ranked,
      previewSongId: preview.songId, previewProgress: prog, hearts, isSongLocked,
    });
    onPanel();
  }

  function measure() {
    if (!shown) return;
    api.band = ui.measure();
  }

  // what the click and keyboard wiring (home-select-clicks.js, home-select-keys.js) reads and does
  const sel = {
    get shown() { return shown && !rehearsing; }, get stepIndex() { return stepIndex; }, get startBy() { return startBy; },
    get figure() { return figure; }, get song() { return songEntry; }, get level() { return level; },
    live, view: viewOf, isSongLocked, goStep, pickSong, pickFigure, pickLevel, setStartBy, fallbackSong: openFreeSong,
    useSong(target, withOwner = false) {
      const owner = withOwner && target.figureId ? live.find(f => f.id === target.figureId) : null;
      if (owner) {
        figure = lastPlayable = owner;
        onSelect(figure);
        recordPick('figures', 'viewed');
        recordPick('figures', 'chosen');
      }
      preview.stop(false);
      switchSong(target);
    },
    watch(target, walk) {
      preview.stop(false); songEntry = target; onSong(songEntry); ensurePlayableFigure(songEntry);
      (walk ? onWalk : onWatch)();
    },
    openBoard() { if (!busy()) onBoard(songEntry); },
    play() {
      recordPick('level', 'chosen');
      preview.stop(); rememberLevel(store, songEntry.id, level); sfx('menu'); onPlay(level, figure, songEntry);
    },
    refresh() { paint(); measure(); },
  };
  bindHomeSelectClicks({ ui, sel, modal, preview, hearts, busy, sfx, onHowto });
  bindHomeSelectKeys({ win, doc, root, ui, sel, modal, busy, sfx });
  win.addEventListener('resize', () => { if (shown) measure(); });

  const api = {
    band: null,
    measure,
    onSelect,
    get figure() { return figure; },
    get song() { return songEntry; },
    get pending() { return false; },
    get sheetOpen() { return modal.isOpen || ui.compatOpen; },
    stopPreview() { preview.stop(); },
    visible(on, rehearsal = false) {
      ui.setError(getError() ?? '');
      if (on === shown && rehearsal === rehearsing) { if (rehearsal) rehearsed.frame(); return; }
      rehearsed.end();
      // left for a run, a demo or the results: back on the first step of the chosen tab, the picks kept; not after the splash's rehearsal (?step=level)
      if (!on && shown && !rehearsing) stepIndex = 1;
      shown = on; rehearsing = rehearsal;
      root.hidden = !on; root.inert = !on || rehearsal;
      root.toggleAttribute('data-shown', on);
      doc.body.toggleAttribute('data-home-shown', on); // the corner sheets' zoom, without a :has() over [hidden]
      if (!on) { modal.close(); ui.closeCompat(); preview.stop(false); if (root.contains(doc.activeElement)) doc.activeElement.blur(); return; }
      if (!winterFlipped && defaultStartBy() === 'songs') { winterFlipped = true; startBy = 'songs'; stepIndex = 1; }
      dropClosedSong();
      if (viewOf() === 'songs' && startBy === 'songs') ensurePlayableFigure(songEntry);
      if (rehearsal) { rehearsed.frame(); return; }
      analytics.visit();
      paintStep(stepIndex === 1);
      onSong(songEntry);
      if (playable(figure)) onSelect(figure);
      if (viewOf() === 'songs') loadStanding(songEntry);
      if (keyboard()) ui.focusCurrent(viewOf());
    },
    toLevels() { if (playable(figure)) goStep(3); },
    show(id) {
      const entry = openSongById(id);
      if (!shown || !entry) return;
      preview.stop(false);
      switchSong(entry);
      ensurePlayableFigure(entry);
      stepIndex = startBy === 'figures' && !entry.figureId ? 2 : 1;
      paintStep(false);
      if (keyboard()) ui.focusCurrent(viewOf());
    },
    refocus() { if (shown && keyboard()) ui.focusCurrent(viewOf()); },
    reread() { boards.clear(); if (shown && viewOf() === 'songs') loadStanding(songEntry); },
    // a song opened, closed or started ranking (midnight): switch to the new default tab, drop closed picks and reload boards
    rollover() {
      boards.clear();
      if (!shown || rehearsing) return; // a run in progress keeps its song; visible() flips to songs and swaps a closed one on return
      if (!winterFlipped && defaultStartBy() === 'songs' && stepIndex === 1) { winterFlipped = true; startBy = 'songs'; }
      dropClosedSong();
      if (viewOf() === 'songs') { ensurePlayableFigure(songEntry); loadStanding(songEntry); }
      paint(); measure();
    },
    paintHearts() {
      if (shown && viewOf() === 'figures') ui.paintHearts(hearts);
      if (modal.isOpen) modal.paintHearts();
    },
  };
  return api;
}
