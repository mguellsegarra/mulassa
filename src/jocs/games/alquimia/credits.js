// Entities represented in Alchemy's Valls elements, reusing the project's marks (as Memory and Lane do).
// Phones show a compact «Crèdits» button opening #credits-menu; landscape/desktop shows the pills inline.
import { escutImg, escutSvg, escutFallback } from '../../../ui/escuts.js';
import { UAF_FLAME } from '../../../ui/uaf-logo.js';
import { PESSIGOLLA_MARK } from '../../../ui/pessigolla-logo.js';
import { TURBA_MARK, CALCOT_MARK } from '../../../ui/bou-valls-logos.js';
import { COLLA_VELLA, COLLA_JOVES } from '../../../ui/badge-art.js';

const ENTITIES = [
  [escutImg('valls'), 'Ajuntament de Valls'], // i18n-ok: proper names
  [UAF_FLAME, 'Unió Anelles de la Flama'], // i18n-ok: proper names
  [PESSIGOLLA_MARK, 'La Pessigolla'], // i18n-ok: proper names
  [TURBA_MARK, 'La Turba'], // i18n-ok: proper names
  [CALCOT_MARK, 'El Calçot'], // i18n-ok: proper names
  ['', 'Associació Cultural l’Espardenya'], // i18n-ok: proper names
  [COLLA_VELLA, 'Colla Vella dels Xiquets de Valls'], // i18n-ok: proper names
  [COLLA_JOVES, 'Colla Joves Xiquets de Valls'], // i18n-ok: proper names
  ['', 'Associació Cultural Verge de la Candela'], // i18n-ok: proper names
];

export function setupCredits() {
  const $ = id => document.getElementById(id);
  const row = $('credits-row'), marks = $('credits-marks'), block = $('home-credits');
  if (!row || !block) return { close: () => false };
  row.innerHTML = ENTITIES.map(([mark, name]) => `<span class="alq-entity">${mark}<span>${name}</span></span>`).join('');
  escutFallback(row);
  if (marks) marks.innerHTML = escutSvg('valls') + UAF_FLAME + PESSIGOLLA_MARK + TURBA_MARK + CALCOT_MARK + COLLA_VELLA + COLLA_JOVES;
  const home = block.parentNode, menu = $('credits-menu'), slot = $('credits-slot');
  const openBtn = $('credits-open'), closeBtn = $('credits-close');
  const close = () => {
    if (!menu || menu.hidden) return false;
    home.append(block);
    menu.hidden = true;
    openBtn?.focus({ preventScroll: true, focusVisible: false });
    return true;
  };
  if (openBtn && menu && slot) {
    openBtn.onclick = () => {
      slot.append(block);
      menu.hidden = false;
      closeBtn?.focus({ focusVisible: false });
    };
  }
  if (closeBtn) closeBtn.onclick = close;
  return { close };
}
