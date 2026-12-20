// Classificació and the Saló de la fama share the board picker. A song without a fixed dancer uses its own cover.
import { FIGURES, hasBoard, portraitArt, portraitPalette } from '../game/figures.js';
import { songById } from '../game/figure-song.js';
import { MEDLEY_BOARD_ID } from '../game/score-scale.js';
import { NOTE_ASSETS } from './song-covers.js';
import { pixelSvg, svgImg } from './select-strip.js';
import { SELECTOR_PORTRAITS } from './selector-portraits.js';

const medley = songById(MEDLEY_BOARD_ID);
export const PICKER_FIGURES = [...FIGURES.filter(hasBoard), {
  id: medley.id, name: 'Medley', fullName: medley.title, note: NOTE_ASSETS[medley.motif], article: 'masc',
}];
export const figurePortrait = f => f.note
  ? `<svg viewBox="0 0 74 74" aria-hidden="true"><image href="${f.note}" width="74" height="74"/></svg>`
  : pixelSvg(portraitArt(f), portraitPalette(f), '#2a1a10');
// «Drac» big, «de Valls» small under it (other towns' Dracs will come): one designed second line, never a wrap
function nameInto(doc, into, f) {
  const rest = f.fullName?.startsWith(f.name) ? f.fullName.slice(f.name.length).trim() : '';
  into.textContent = f.name;
  if (!rest) return;
  const t = doc.createElement('span'); t.className = 'fig-t'; t.textContent = rest;
  into.append(doc.createTextNode ? doc.createTextNode(' ') : ' ', t);
}

// ids: { button, pic, name, picker, list, main } of the sheet `menu`; prefix: the options' ids (`${prefix}${figure.id}`)
export function setupFigurePicker({ doc, menu, ids, prefix, focusIn, onPick }) {
  const get = id => doc.getElementById(id), button = get(ids.button), picker = get(ids.picker), main = get(ids.main);
  let current = null;
  const options = PICKER_FIGURES.map(f => {
    const b = doc.createElement('button');
    b.className = 'btn btn-secondary board-option'; b.type = 'button'; b.id = `${prefix}${f.id}`; b.dataset.figure = f.id;
    const pic = doc.createElement('span'); pic.className = 'board-pic';
    pic.innerHTML = f.note ? `<img src="${f.note}" alt="">` : svgImg(SELECTOR_PORTRAITS[f.id] ?? figurePortrait(f));
    const name = doc.createElement('span'); name.className = 'board-option-name'; nameInto(doc, name, f);
    b.append(pic, name);
    b.addEventListener('click', () => { onPick(f.id); show(false); });
    get(ids.list).appendChild(b);
    return b;
  });
  function show(on) {
    if (on === !picker.hidden) return;
    picker.hidden = !on; main.hidden = on;
    button.setAttribute('aria-expanded', String(on));
    if (menu.open) focusIn(menu, on ? `${prefix}${current}` : ids.button);
  }
  button.addEventListener('click', () => show(picker.hidden));
  menu.addEventListener('cancel', e => { if (!picker.hidden) { e.preventDefault(); show(false); } });
  return {
    show,
    get open() { return !picker.hidden; },
    // the button and the cream option say this figure
    paint(id) {
      const f = PICKER_FIGURES.find(x => x.id === id) ?? PICKER_FIGURES[0];
      if (current === f.id) return;
      current = f.id;
      for (const b of options) b.setAttribute('aria-pressed', String(b.dataset.figure === f.id));
      get(ids.pic).innerHTML = figurePortrait(f); nameInto(doc, get(ids.name), f);
    },
  };
}
