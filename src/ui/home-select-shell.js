// DOM shell, step painting, FLIP transitions, scroll fade, focus and 3D stage band measurement for the 3-step home selector.
import { tr } from '../i18n/messages.js';
import { playable } from '../game/figures.js';
import { openSongs } from '../game/figure-song.js';
import { escutFallback } from './escuts.js';
import { createHomeScroll } from './home-select-scroll.js';
import {
  HS_TXT, bestOfSong, songRowHtml, songBoardHtml, startSwitchHtml,
  figureRowsHtml, levelCardsHtml, summaryBarHtml, formatDur,
} from './home-select-render.js';

const SHELL_PLAY_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
const SHELL_BACK_ICO = '<svg class="stroke" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg>';
const CHEV_DOWN_ICO = '<svg class="stroke" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

// the list a step shows: the first choice (startBy: songs or figures), then the other, then the levels
export function viewAt(startBy, step) {
  if (step === 3) return 'level';
  return (startBy === 'figures') === (step === 1) ? 'figures' : 'songs';
}

// Another row chosen in a list already painted: only its mark moves (writing the whole list again restyles and repaints every row). False: no such row.
export function markPicked(listEl, attr, id) {
  const rows = [...listEl.querySelectorAll?.(`[${attr}]`) ?? []], picked = rows.find(r => r.getAttribute(attr) === id);
  for (const r of picked ? rows : []) if (r.getAttribute('aria-selected') !== String(r === picked)) {
    r.classList.toggle('on', r === picked);
    r.setAttribute('aria-selected', String(r === picked));
  }
  return picked ?? null;
}

export function mountHomeSelectShell(doc, win, root) {
  const shell = doc.createElement('div');
  shell.id = 'home-select';
  shell.className = 'hs-shell';
  shell.innerHTML = `<div class="hs-wrap">
    <section class="hs-col" aria-live="polite">
      <div id="hs-logo" class="hs-logo" aria-hidden="true"></div>
      <p id="hs-error" class="hs-error" role="status" hidden></p>
      <div class="hs-mid">
        <div id="hs-top" class="hs-top" hidden></div>
        <div id="hs-step-hd" class="hs-step-hd"><h1 id="hs-title"></h1></div>
        <div id="hs-scroll-wrap" class="hs-scroll-wrap">
          <div id="hs-body" class="hs-body"></div>
          <button id="hs-more" type="button" class="hs-more-btn" hidden><span></span>${CHEV_DOWN_ICO}</button>
        </div>
      </div>
      <footer class="hs-foot">
        <button id="hs-sec" type="button" class="btn btn-secondary hs-sec"></button>
        <button id="hs-pri" type="button" class="btn btn-primary hs-pri"></button>
      </footer>
    </section>
    <aside id="hs-stage" class="hs-stage"></aside>
  </div>`;
  root.append(shell);

  const compatEl = Object.assign(doc.createElement('dialog'), { id: 'hs-compat-modal', className: 'sheet hs-compat' });
  doc.body.append(compatEl);

  const srcLogo = root.querySelector('.sel-logo.sel-logo-line') || root.querySelector('.sel-logo');
  if (srcLogo) {
    const clone = srcLogo.cloneNode(true);
    clone.setAttribute('class', 'hs-logo-svg');
    if (srcLogo.classList.contains('sel-logo-line')) clone.setAttribute('viewBox', '0 3.8 727 70.5');
    clone.setAttribute('preserveAspectRatio', 'xMinYMid meet');
    doc.getElementById('hs-logo').append(clone);
  }
  escutFallback(shell);

  const $ = id => doc.getElementById(id);
  const topEl = $('hs-top'), stepHdEl = $('hs-step-hd'), scrollWrap = $('hs-scroll-wrap');
  const bodyEl = $('hs-body');
  const secBtn = $('hs-sec'), priBtn = $('hs-pri'), stageEl = $('hs-stage'), errEl = $('hs-error');

  let lastSongKey = '', lastFigKey = '';
  const { flip, updateScrollHints, revealCurrent } = createHomeScroll(win, bodyEl, scrollWrap, $('hs-more'));

  function paintFooter(stepIndex, view, songEntry, figure, startBy) {
    if (stepIndex === 1) {
      secBtn.hidden = true;
      if (startBy === 'figures') {
        const ok = playable(figure);
        priBtn.disabled = !ok;
        priBtn.innerHTML = `<span>${ok ? HS_TXT.songsTitle : HS_TXT.unavailable}</span>`;
      } else {
        priBtn.disabled = false;
        priBtn.innerHTML = `<span>${songEntry.figureId ? HS_TXT.levelTitle : HS_TXT.figuresTitle}</span>`;
      }
      return;
    }
    secBtn.hidden = false;
    secBtn.innerHTML = `${SHELL_BACK_ICO}<span class="lbl">${HS_TXT.back}</span>`;
    secBtn.setAttribute('aria-label', HS_TXT.back);
    secBtn.removeAttribute('aria-pressed');
    if (stepIndex === 2) {
      const ok = view === 'figures' ? playable(figure) : Boolean(songEntry);
      priBtn.disabled = !ok;
      priBtn.innerHTML = `<span>${ok ? HS_TXT.levelTitle : HS_TXT.unavailable}</span>`;
    } else {
      priBtn.disabled = false;
      priBtn.innerHTML = `${SHELL_PLAY_ICO}<span>${HS_TXT.play}</span>`;
    }
  }

  function focusSelector(el) {
    if (!el || (!bodyEl.contains?.(el) && !topEl.contains?.(el) && !stepHdEl.contains?.(el))) return null;
    const esc = v => (globalThis.CSS?.escape ? CSS.escape(v) : String(v).replace(/"/g, '\\"'));
    for (const a of ['preview-song', 'watch-song', 'heart-id', 'song-id', 'locked-song', 'fig-id', 'level', 'goto', 'start-by']) {
      const v = el.getAttribute?.(`data-${a}`);
      if (v != null) return `[data-${a}="${esc(v)}"]`;
    }
    for (const a of ['open-board', 'open-all-figs', 'open-howto']) {
      if (el.hasAttribute?.(`data-${a}`)) return `[data-${a}]`;
    }
    return null;
  }

  function paint({
    stepIndex, view, startBy = 'songs', songEntry, figure, level, live,
    recordsOf, standingOf, ranked, previewSongId, previewProgress = 0, hearts, isSongLocked = () => false,
  }) {
    const figKey = view === 'figures' ? `${stepIndex}:${stepIndex === 1 ? '' : songEntry.id}` : '';
    const was = figKey && figKey === lastFigKey ? bodyEl.querySelector('.hs-fig-row.on') : null;
    const picked = was && markPicked(bodyEl, 'data-fig-id', figure.id);
    if (picked) {
      was.tabIndex = -1; picked.tabIndex = 0;
      paintHearts(hearts); paintFooter(stepIndex, view, songEntry, figure, startBy);
      return;
    }
    const keepFocus = focusSelector(doc.activeElement);
    const songKey = view === 'songs' ? `${stepIndex}:${songEntry.id}` : '';
    const before = songKey && lastSongKey && (flip.running || lastSongKey !== songKey) ? flip.capture() : null;
    if (!before) flip.stop();

    root.setAttribute('data-step', view);
    root.removeAttribute('data-pending');
    topEl.hidden = stepIndex === 1;
    topEl.innerHTML = stepIndex === 1 ? '' : summaryBarHtml(songEntry, figure, stepIndex, startBy);

    if (stepIndex === 1) {
      stepHdEl.innerHTML = startSwitchHtml(startBy);
    } else {
      const title = view === 'songs' ? HS_TXT.songsTitle : view === 'figures' ? HS_TXT.figuresTitle : HS_TXT.levelTitle;
      stepHdEl.innerHTML = `<h1 id="hs-title">${title}</h1>`;
    }
    stageEl.innerHTML = '';

    if (view === 'songs') {
      bodyEl.className = 'hs-body hs-song-list';
      bodyEl.setAttribute('role', 'listbox');
      bodyEl.setAttribute('aria-label', HS_TXT.songsTitle);
      const songs = openSongs();
      shell.style.setProperty('--hs-songs', songs.length); // the list's height (home-select.css); midnight may change it
      const ordered = songs.map(entry => ({ entry, locked: isSongLocked(entry) }));
      ordered.sort((a, b) => Number(a.locked) - Number(b.locked));
      bodyEl.innerHTML = ordered.map(({ entry, locked }) => {
        const recs = recordsOf(entry), { best } = bestOfSong(recs);
        return songRowHtml(entry, {
          selected: !locked && entry.id === songEntry.id, isNew: Boolean(entry.novelty) && recs.every(r => !r),
          best, records: recs, standing: standingOf(entry), ranked,
          playing: previewSongId === entry.id,
          previewProgress: previewSongId === entry.id ? previewProgress : 0,
          locked,
        });
      }).join('');
      escutFallback(bodyEl);
      if (before) flip.start(before, songKey);
    } else if (view === 'figures') {
      bodyEl.className = 'hs-body hs-fig-list';
      bodyEl.setAttribute('role', 'listbox');
      bodyEl.setAttribute('aria-label', HS_TXT.figuresTitle);
      bodyEl.innerHTML = figureRowsHtml(live, { selectedId: figure.id, hearts });
      escutFallback(bodyEl);
    } else {
      bodyEl.className = 'hs-body hs-lvls';
      bodyEl.setAttribute('role', 'group');
      bodyEl.setAttribute('aria-label', HS_TXT.levelTitle);
      bodyEl.innerHTML = levelCardsHtml(recordsOf(songEntry), level);
    }
    lastFigKey = figKey;
    lastSongKey = root.inert ? '' : songKey; // (the list rehearsed under the page cover is not one to animate from)
    paintFooter(stepIndex, view, songEntry, figure, startBy);
    if (keepFocus) (bodyEl.querySelector(keepFocus) ?? topEl.querySelector(keepFocus) ?? stepHdEl.querySelector(keepFocus))?.focus?.({ preventScroll: true });
    win.requestAnimationFrame?.(updateScrollHints);
  }

  // The open song's board alone: a whole repaint would cut the row animation and the playing cover. False: the song isn't open.
  function paintBoard(entry, standing, records, ranked) {
    const row = bodyEl.querySelector('.hs-song.on'), board = row?.dataset.songId === entry.id ? row.querySelector('.hs-board') : null;
    if (!board) return false;
    const keepFocus = board.contains(doc.activeElement) && focusSelector(doc.activeElement);
    board.outerHTML = songBoardHtml(entry, standing, records, { ranked });
    if (keepFocus) row.querySelector(keepFocus)?.focus({ preventScroll: true });
    return true;
  }

  function paintHearts(hearts) {
    if (!hearts) return;
    for (const btn of bodyEl.querySelectorAll('[data-heart-id]')) {
      const id = btn.dataset?.heartId ?? btn.getAttribute?.('data-heart-id');
      if (!id) continue;
      const count = hearts.count(id) ?? 0, mine = hearts.mine(id) ?? false;
      btn.classList?.toggle('mine', mine);
      btn.classList?.toggle('has', count > 0);
      btn.setAttribute('aria-pressed', String(mine));
      const span = btn.querySelector?.('span');
      const n = count > 0 ? String(count) : '';
      if (span && span.textContent !== n) span.textContent = n;
    }
  }

  function setPreviewProgress(elapsed, duration) {
    const btn = bodyEl.querySelector('.hs-listen-btn.playing');
    if (btn && duration > 0) {
      const p = Math.min(1, Math.max(0, elapsed / duration));
      btn.style.setProperty('--prog', p.toFixed(4));
      const time = btn.querySelector('.hs-listen-time'), t = formatDur(elapsed);
      if (time && time.textContent !== t) time.textContent = t;
    }
  }

  function openCompat(html) {
    compatEl.innerHTML = html;
    compatEl.showModal();
    compatEl.querySelector('.btn-primary, .sheet-x')?.focus?.({ preventScroll: true });
  }

  function closeCompat() {
    if (compatEl.open) compatEl.close();
  }

  function focusCurrent(view) {
    const sel = view === 'songs' ? bodyEl.querySelector('.hs-song.on')
      : view === 'figures' ? bodyEl.querySelector('.hs-fig-row.on')
      : bodyEl.querySelector('.hs-lvl.on');
    revealCurrent();
    sel?.focus({ preventScroll: true });
  }

  function measure() {
    updateScrollHints();
    const col = shell.querySelector('.hs-col')?.getBoundingClientRect();
    const wide = win.innerWidth >= 900 && win.innerHeight >= 600;
    if (wide && col) {
      const stageKids = [...stageEl.children].map(el => el.getBoundingClientRect()).filter(b => b.height > 0);
      const stageTop = stageKids.length ? Math.min(...stageKids.map(b => b.top)) : win.innerHeight - 28;
      const bottom = Math.max(280, stageTop - 16);
      return { top: 84, bottom, hardTop: 72, left: col.right + 24, right: win.innerWidth - 24 };
    }
    return { top: 64, bottom: win.innerHeight - 96, hardTop: 56, left: 0, right: win.innerWidth };
  }

  function setError(message) {
    if (errEl.textContent !== message) { errEl.textContent = message; errEl.hidden = !message; }
  }

  return {
    topEl, stepHdEl, bodyEl, secBtn, priBtn, compatEl,
    paint, paintBoard, paintHearts, setPreviewProgress, openCompat, closeCompat,
    get compatOpen() { return compatEl.open; },
    focusCurrent, revealCurrent, measure, setError,
  };
}
