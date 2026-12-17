// "Totes les figures" gallery modal for the 3-step home selector (Fable 1 gallery + town picker; the detail sits beside the list, on phones in a fixed-height strip under it).
import { tr } from '../i18n/messages.js';
import { FIGURES, INVITE, playable, heartCall, heartThanks } from '../game/figures.js';
import { escutImg, escutFallback } from './escuts.js';
import { escapeHtml } from './select-strip.js';
import { HS_TXT } from './home-select-render.js';
import { markPicked } from './home-select-shell.js';
import { allFiguresModalListHtml, modalDetailHtml, figureGroups, galleryInvite } from './home-select-gallery.js';

const MODAL_CLOSE_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const MODAL_CHEV_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

export function setupHomeSelectModal({
  doc = document, win = globalThis, initialFigure,
  keyboard = () => false, hearts, sfx = () => {}, onPick = () => {}, onWrite = () => {},
}) {
  const groups = figureGroups();
  const towns = escapeHtml(tr('html.selectTowns.aria'));
  const modalEl = doc.createElement('dialog');
  modalEl.id = 'hs-modal';
  modalEl.className = 'sheet';
  modalEl.tabIndex = -1;
  modalEl.hidden = true;
  modalEl.setAttribute('aria-labelledby', 'hs-m-title');
  modalEl.innerHTML = `<header class="hs-m-hd">
      <h2 id="hs-m-title">${HS_TXT.allFigsTitle}</h2>
      <div class="hs-m-hd-rt">
        <div class="hs-m-town-wrap">
          <button id="hs-m-town-btn" type="button" class="hs-m-town-btn" aria-haspopup="listbox" aria-expanded="false">
            <span id="hs-m-town-lbl">${towns}</span>${MODAL_CHEV_ICO}
          </button>
          <div id="hs-m-town-pop" class="hs-m-town-pop" role="listbox" aria-label="${towns}" hidden></div>
        </div>
        <button type="button" class="sheet-x hs-m-close" data-close-modal aria-label="${HS_TXT.close}">${MODAL_CLOSE_ICO}</button>
      </div>
    </header>
    <div class="hs-m-body">
      <div id="hs-m-list" class="hs-m-list" role="listbox" aria-label="${HS_TXT.allFigsTitle}"></div>
      <div id="hs-m-detail-wrap" class="hs-m-detail-wrap">
        <div id="hs-m-detail" class="hs-m-detail"></div>
      </div>
    </div>`;
  doc.body.append(modalEl);

  const modalListEl = doc.getElementById('hs-m-list');
  const modalDetailEl = doc.getElementById('hs-m-detail');
  const townBtn = doc.getElementById('hs-m-town-btn');
  const townLbl = doc.getElementById('hs-m-town-lbl');
  const townPop = doc.getElementById('hs-m-town-pop');

  let modalOpen = false;
  let modalFig = initialFigure;
  let townId = 'all';
  let townMenuOpen = false;
  let listTown = null; // the town the painted cards are of
  let openerEl = null;

  function setTownMenu(open) {
    townMenuOpen = Boolean(open);
    townPop.hidden = !townMenuOpen;
    townBtn.setAttribute('aria-expanded', String(townMenuOpen));
    if (townMenuOpen) {
      townPop.scrollTop = 0;
      if (keyboard()) townPop.querySelector('.on')?.focus();
    }
  }

  function paintTownMenu() {
    const total = groups.reduce((n, g) => n + g.figs.length, 0);
    const active = groups.find(g => g.town.id === townId);
    townLbl.innerHTML = active
      ? `${escutImg(active.town.id)}<span>${escapeHtml(active.town.name)}</span>`
      : `<span>${towns}</span>`;
    escutFallback(townBtn);

    if (townPop.childElementCount) {
      markPicked(townPop, 'data-town-opt', townId);
      return;
    }
    let html = `<button type="button" class="hs-m-topt${townId === 'all' ? ' on' : ''}" role="option" aria-selected="${townId === 'all'}" data-town-opt="all">`
      + `<span>${escapeHtml(tr('ui.select.allTowns'))}</span><small>${total}</small></button>`;
    for (const { town, figs } of groups) {
      const on = town.id === townId;
      html += `<button type="button" class="hs-m-topt${on ? ' on' : ''}" role="option" aria-selected="${on}" data-town-opt="${escapeHtml(town.id)}">`
        + `${escutImg(town.id)}<span>${escapeHtml(town.name)}</span><small>${figs.length}</small></button>`;
    }
    townPop.innerHTML = html;
    escutFallback(townPop);
  }

  function paintDetail() {
    modalDetailEl.innerHTML = modalDetailHtml(modalFig, hearts);
    escutFallback(modalDetailEl);
  }

  function paint() {
    if (!modalOpen) return;
    paintDetail();
    if (listTown === null) {
      modalListEl.innerHTML = allFiguresModalListHtml(groups, { selectedId: modalFig.id, hearts });
      escutFallback(modalListEl);
    } else {
      markPicked(modalListEl, 'data-modal-fig', modalFig.id);
      paintHearts();
    }
    if (listTown === townId) return;
    paintTownMenu();
    if (listTown !== null) {
      // Keep the rehearsed cards and their decoded portraits, including when returning from one town to all.
      // A class, not `hidden`: Safari re-checks every `:has(…[hidden]…)` rule on each `hidden` write (~70 cards: 515 ms on an iPhone 7)
      for (const grid of modalListEl.querySelectorAll('.hs-m-live-grid, .hs-m-pend-grid')) {
        let visible = 0;
        for (const row of grid.children) {
          if (!row.classList.toggle('hs-m-off', townId !== 'all' && row.dataset.figTown !== townId)) visible++;
        }
        grid.hidden = !visible;
        grid.toggleAttribute('data-single', visible === 1);
      }
      const prompt = modalListEl.querySelector('.hs-m-invite-bar > span');
      if (prompt) prompt.textContent = galleryInvite(groups.find(g => g.town.id === townId)?.town);
    }
    listTown = townId;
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
        if (span.textContent !== String(count)) span.textContent = String(count);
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
    if (span) span.textContent = loveBtn;
    const line = modalDetailEl.querySelector?.('.hs-love-line');
    if (line) line.innerHTML = n ? `<span class="hs-love-n">${n}</span> ${thanks.sub}` : call.title;
  }

  function open(initialFig, opener = doc.activeElement) {
    openerEl = opener ?? doc.activeElement;
    modalFig = initialFig || modalFig;
    townId = 'all';
    setTownMenu(false);
    modalOpen = true;
    modalEl.hidden = false;
    paint(); // before it shows: showModal() lays the page out, and the old cards would be too
    if (modalEl.showModal && !modalEl.open) modalEl.showModal();
    modalListEl.scrollTop = 0;
    const active = modalListEl.querySelector?.('.hs-m-card.on');
    if (active) {
      const bottom = active.getBoundingClientRect().bottom - modalListEl.getBoundingClientRect().bottom;
      if (bottom > 0) modalListEl.scrollTop = bottom + 12;
    }
    const target = keyboard() ? (active ?? modalEl.querySelector?.('[data-close-modal]')) : modalEl;
    target?.focus?.({ preventScroll: true });
  }

  // painted once under the page cover (home-select-rehearsal.js): show(), not showModal(), whose top layer would cover it
  function rehearse(on) {
    if (on === modalEl.inert) return;
    modalEl.inert = on; modalEl.hidden = !on;
    if (on) { modalOpen = true; paint(); modalOpen = false; modalEl.show?.(); } else modalEl.close?.();
  }

  function close(restoreFocus = true) {
    if (!modalOpen) return;
    modalOpen = false;
    setTownMenu(false);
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
  function dismiss() {
    if (!modalOpen) return; // (Android's Back while it is rehearsed)
    sfx('menu');
    if (!townMenuOpen) { close(); return; }
    setTownMenu(false);
    townBtn.focus({ preventScroll: true });
  }
  modalEl.addEventListener('cancel', e => { e.preventDefault?.(); dismiss(); });
  modalEl.addEventListener('close', () => { if (modalOpen) close(); });
  modalEl.addEventListener('click', e => {
    if (onBackdrop(e) || e.target.closest?.('[data-close-modal]')) { sfx('menu'); close(); return; }
    if (e.target.closest?.('#hs-m-town-btn')) {
      sfx('menu');
      setTownMenu(!townMenuOpen);
      return;
    }
    const topt = e.target.closest?.('[data-town-opt]');
    if (topt) {
      sfx('menu');
      townId = topt.dataset.townOpt;
      setTownMenu(false);
      const firstInTown = townId === 'all' ? modalFig : groups.find(g => g.town.id === townId)?.figs[0];
      if (firstInTown) modalFig = firstInTown;
      paint();
      modalListEl.scrollTop = 0;
      townBtn.focus({ preventScroll: true });
      return;
    }
    if (townMenuOpen && !e.target.closest?.('#hs-m-town-pop')) setTownMenu(false);

    const pickBtn = e.target.closest?.('[data-pick-modal-fig]');
    if (pickBtn) {
      const f = FIGURES.find(x => x.id === pickBtn.dataset.pickModalFig);
      if (f && playable(f)) { sfx('menu'); close(false); onPick(f); }
      return;
    }
    if (handlePendingClick(e)) return;
    const card = e.target.closest?.('[data-modal-fig]');
    if (card) {
      const next = card.dataset.modalFig === INVITE.id ? INVITE : FIGURES.find(f => f.id === card.dataset.modalFig);
      if (next) {
        sfx('menu');
        modalFig = next;
        markPicked(modalListEl, 'data-modal-fig', modalFig.id); // not paint(): the list stays put
        paintDetail();
      }
    }
  });

  return { open, close, dismiss, rehearse, paint, paintHearts, get isOpen() { return modalOpen; } };
}
