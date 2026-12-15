// "Totes les figures" modal for the 3-step home selector (list + detail + pending actions).
import { FIGURES, INVITE, playable, heartCall, heartThanks } from '../game/figures.js';
import { escutFallback } from './escuts.js';
import { HS_TXT, allFiguresModalListHtml, modalDetailHtml } from './home-select-render.js';

const MODAL_BACK_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg>';
const MODAL_CLOSE_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

export function setupHomeSelectModal({
  doc = document, win = globalThis, groups, initialFigure,
  keyboard = () => false, hearts, sfx = () => {}, onPick = () => {}, onWrite = () => {},
}) {
  const modalEl = doc.createElement('dialog');
  modalEl.id = 'hs-modal';
  modalEl.className = 'sheet';
  modalEl.tabIndex = -1;
  modalEl.hidden = true;
  modalEl.setAttribute('aria-labelledby', 'hs-m-title');
  modalEl.setAttribute('data-modal-view', 'list');
  modalEl.innerHTML = `<button type="button" class="sheet-x" data-close-modal aria-label="${HS_TXT.close}">${MODAL_CLOSE_ICO}</button>
    <header class="hs-m-hd">
      <button id="hs-m-back" type="button" class="sheet-x hs-m-back" data-modal-back aria-label="${HS_TXT.back}">${MODAL_BACK_ICO}</button>
      <h2 id="hs-m-title">${HS_TXT.allFigsTitle}</h2>
      <span class="hs-m-hd-pad" aria-hidden="true"></span>
    </header>
    <div class="hs-m-body">
      <div id="hs-m-list" class="hs-m-list" role="listbox" aria-label="${HS_TXT.allFigsTitle}"></div>
      <div id="hs-m-detail" class="hs-m-detail"></div>
    </div>`;
  doc.body.append(modalEl);

  const modalListEl = doc.getElementById('hs-m-list');
  const modalDetailEl = doc.getElementById('hs-m-detail');
  let modalOpen = false;
  let modalFig = initialFigure;
  let openerEl = null;

  function paint() {
    if (!modalOpen) return;
    const activeFig = doc.activeElement?.getAttribute?.('data-modal-fig');
    modalListEl.innerHTML = allFiguresModalListHtml(groups, { selectedId: modalFig.id, hearts });
    modalDetailEl.innerHTML = modalDetailHtml(modalFig, hearts);
    escutFallback(modalListEl);
    if (activeFig && keyboard() && modalListEl.querySelector) {
      const esc = globalThis.CSS?.escape ? CSS.escape(activeFig) : activeFig.replace(/"/g, '\\"');
      modalListEl.querySelector(`[data-modal-fig="${esc}"]`)?.focus?.({ preventScroll: true });
    }
  }

  function paintHearts() {
    if (!modalOpen || !hearts) return;
    for (const row of modalListEl.querySelectorAll?.('[data-modal-fig]') ?? []) {
      const id = row.dataset?.modalFig ?? row.getAttribute?.('data-modal-fig');
      const box = row.querySelector?.('.hs-m-heart');
      if (!id || !box) continue;
      const count = hearts.count(id) ?? 0, mine = hearts.mine(id) ?? false;
      box.classList?.toggle('mine', mine);
      box.classList?.toggle('has', count > 0);
      let span = box.querySelector?.('span');
      if (count > 0) {
        if (!span) { span = doc.createElement('span'); box.append(span); }
        span.textContent = String(count);
      } else {
        span?.remove?.();
      }
    }
    const btn = modalDetailEl.querySelector?.('[data-heart-id]');
    if (!btn || modalFig.invite) return;
    const on = hearts.mine(modalFig.id) ?? false, n = hearts.count(modalFig.id) ?? (on ? 1 : 0);
    const call = heartCall(modalFig), thanks = heartThanks(modalFig, n);
    const loveBtn = on ? thanks.title : call.sub;
    btn.setAttribute('aria-pressed', String(on));
    btn.classList?.toggle('hs-liked', on);
    if (!playable(modalFig)) {
      btn.classList?.toggle('btn-secondary', on);
      btn.classList?.toggle('btn-primary', !on);
    }
    const span = btn.querySelector?.('span');
    if (span) span.textContent = playable(modalFig) ? `${n > 0 ? `${n} · ` : ''}${loveBtn}` : loveBtn;
    const line = modalDetailEl.querySelector?.('.hs-love-line');
    if (line) {
      line.innerHTML = n ? `<span class="hs-love-n">${n}</span> ${thanks.sub}` : call.title;
    }
  }

  function open(initialFig, opener = doc.activeElement) {
    openerEl = opener ?? doc.activeElement;
    modalFig = initialFig || modalFig;
    modalOpen = true;
    modalEl.setAttribute('data-modal-view', 'list');
    modalEl.hidden = false;
    if (modalEl.showModal && !modalEl.open) modalEl.showModal();
    paint();
    modalListEl.scrollTop = 0;
    const target = keyboard()
      ? (modalListEl.querySelector?.('.hs-m-row.on') ?? modalEl.querySelector?.('[data-close-modal]'))
      : modalEl;
    target?.focus?.({ preventScroll: true });
  }

  function close(restoreFocus = true) {
    if (!modalOpen) return;
    modalOpen = false;
    if (modalEl.open && modalEl.close) modalEl.close();
    modalEl.hidden = true;
    const back = openerEl;
    openerEl = null;
    if (restoreFocus && keyboard() && back && back.isConnected !== false && !back.disabled && !back.closest?.('[hidden], [inert]')) {
      back.focus?.({ preventScroll: true });
    }
  }

  function handlePendingClick(e) {
    const heart = e.target.closest?.('[data-heart-id]');
    if (heart) {
      const f = FIGURES.find(x => x.id === heart.dataset.heartId);
      if (f && !f.invite) hearts?.tap(f, heart);
      return true;
    }
    if (e.target.closest?.('[data-pend-help]')) {
      close(false);
      onWrite({ kind: 'material', figure: { id: modalFig.id, name: modalFig.fullName || modalFig.name }, choose: true });
      return true;
    }
    if (e.target.closest?.('[data-pend-propose]')) {
      close(false);
      onWrite({ kind: 'entity', figure: null });
      return true;
    }
    return false;
  }

  const onBackdrop = e => {
    if (e.target !== modalEl) return false;
    const r = modalEl.getBoundingClientRect?.();
    if (!r || !r.width) return true;
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  modalEl.addEventListener('cancel', e => { e.preventDefault?.(); sfx('menu'); close(); });
  modalEl.addEventListener('close', () => { if (modalOpen) close(); });
  modalEl.addEventListener('click', e => {
    if (onBackdrop(e) || e.target.closest?.('[data-close-modal]')) { sfx('menu'); close(); return; }
    if (e.target.closest?.('[data-modal-back]')) { sfx('menu'); modalEl.setAttribute('data-modal-view', 'list'); return; }
    const pickBtn = e.target.closest?.('[data-pick-modal-fig]');
    if (pickBtn) {
      const f = FIGURES.find(x => x.id === pickBtn.dataset.pickModalFig);
      if (f && playable(f)) { sfx('menu'); close(false); onPick(f); }
      return;
    }
    if (handlePendingClick(e)) return;
    const row = e.target.closest?.('[data-modal-fig]');
    if (row) {
      const next = row.dataset.modalFig === INVITE.id ? INVITE : FIGURES.find(f => f.id === row.dataset.modalFig);
      if (next) {
        sfx('menu');
        modalFig = next;
        paint();
        if (win.innerWidth < 900) modalEl.setAttribute('data-modal-view', 'detail');
      }
    }
  });

  return { open, close, paint, paintHearts, get isOpen() { return modalOpen; } };
}
