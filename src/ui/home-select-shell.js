// DOM shell, step painting, focus and 3D stage band measurement for the 3-step home selector.
import { playable } from '../game/figures.js';
import { TAP_SONGS } from '../game/figure-song.js';
import { escutFallback } from './escuts.js';
import {
  HS_TXT, bestOfSong, songRowHtml, allFiguresBtnHtml,
  figureRowsHtml, levelCardsHtml, summaryBarHtml,
} from './home-select-render.js';

const SHELL_PLAY_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
const SHELL_BACK_ICO = '<svg class="stroke" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg>';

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
        <div id="hs-body" class="hs-body"></div>
      </div>
      <footer class="hs-foot">
        <button id="hs-sec" type="button" class="btn btn-secondary hs-sec"></button>
        <button id="hs-pri" type="button" class="btn btn-primary hs-pri"></button>
      </footer>
    </section>
    <aside id="hs-stage" class="hs-stage"></aside>
  </div>`;
  root.append(shell);

  const srcLogo = root.querySelector('.sel-logo:not(.sel-logo-line)');
  if (srcLogo) {
    const clone = srcLogo.cloneNode(true);
    clone.setAttribute('class', 'hs-logo-svg');
    clone.setAttribute('preserveAspectRatio', 'xMinYMin meet');
    doc.getElementById('hs-logo').append(clone);
  }
  escutFallback(shell);

  const $ = id => doc.getElementById(id);
  const topEl = $('hs-top'), titleEl = $('hs-title'), bodyEl = $('hs-body');
  const secBtn = $('hs-sec'), priBtn = $('hs-pri'), stageEl = $('hs-stage'), errEl = $('hs-error');

  function paintFooter(stepIndex, songEntry, figure) {
    if (stepIndex === 1) {
      secBtn.hidden = true;
      priBtn.disabled = false;
      priBtn.innerHTML = `<span>${songEntry.figureId ? HS_TXT.levelTitle : HS_TXT.figuresTitle}</span>`;
      return;
    }
    secBtn.hidden = false;
    secBtn.innerHTML = `${SHELL_BACK_ICO}<span class="lbl">${HS_TXT.back}</span>`;
    secBtn.setAttribute('aria-label', HS_TXT.back);
    secBtn.removeAttribute('aria-pressed');
    if (stepIndex === 2) {
      const ok = playable(figure);
      priBtn.disabled = !ok;
      priBtn.innerHTML = `<span>${ok ? HS_TXT.levelTitle : HS_TXT.unavailable}</span>`;
    } else {
      priBtn.disabled = false;
      priBtn.innerHTML = `${SHELL_PLAY_ICO}<span>${HS_TXT.play}</span>`;
    }
  }

  function focusSelector(el) {
    if (!el || (!bodyEl.contains?.(el) && !topEl.contains?.(el))) return null;
    const esc = v => (globalThis.CSS?.escape ? CSS.escape(v) : String(v).replace(/"/g, '\\"'));
    for (const a of ['preview-song', 'watch-song', 'heart-id', 'song-id', 'fig-id', 'level', 'goto']) {
      const v = el.getAttribute?.(`data-${a}`);
      if (v != null) return `[data-${a}="${esc(v)}"]`;
    }
    for (const a of ['open-board', 'open-all-figs', 'open-howto']) {
      if (el.hasAttribute?.(`data-${a}`)) return `[data-${a}]`;
    }
    return null;
  }

  function paint({ stepIndex, view, songEntry, figure, level, live, recordsOf, isSongNew, standingOf, ranked, previewSongId, hearts }) {
    const keepFocus = focusSelector(doc.activeElement);
    root.setAttribute('data-step', view);
    root.removeAttribute('data-pending');
    topEl.hidden = stepIndex === 1;
    topEl.innerHTML = stepIndex === 1 ? '' : summaryBarHtml(songEntry, figure, stepIndex);
    titleEl.textContent = view === 'songs' ? HS_TXT.songsTitle : view === 'figures' ? HS_TXT.figuresTitle : HS_TXT.levelTitle;
    stageEl.innerHTML = '';

    if (view === 'songs') {
      bodyEl.className = 'hs-body hs-song-list';
      bodyEl.setAttribute('role', 'listbox');
      bodyEl.setAttribute('aria-label', HS_TXT.songsTitle);
      bodyEl.innerHTML = TAP_SONGS.map((entry, idx) => {
        const recs = recordsOf(entry, idx), { best } = bestOfSong(recs);
        return songRowHtml(entry, {
          selected: entry.id === songEntry.id, isNew: isSongNew(entry, idx),
          best, standing: standingOf(entry), ranked, playing: previewSongId === entry.id,
        });
      }).join('') + allFiguresBtnHtml();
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
      bodyEl.innerHTML = levelCardsHtml(recordsOf(songEntry, TAP_SONGS.indexOf(songEntry)), level);
    }
    paintFooter(stepIndex, songEntry, figure);
    if (keepFocus) (bodyEl.querySelector(keepFocus) ?? topEl.querySelector(keepFocus))?.focus?.({ preventScroll: true });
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
      if (span) span.textContent = count > 0 ? String(count) : '';
    }
  }

  function focusCurrent(view) {
    const sel = view === 'songs' ? bodyEl.querySelector('.hs-song.on')
      : view === 'figures' ? bodyEl.querySelector('.hs-fig-row.on')
      : bodyEl.querySelector('.hs-lvl.on');
    sel?.focus({ preventScroll: true });
  }

  function measure() {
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

  return { topEl, bodyEl, secBtn, priBtn, paint, paintHearts, focusCurrent, measure, setError };
}
