import { orbHtml } from './icons.js';
import { t } from './i18n.js';
import { coach } from './coach.js';
import { LESSON } from './lesson.js';

// Pay for the first glow and glove under the cover too. Never leave an observer or shelf running on the menu.
export async function rehearseShelf(layer, found, lesson, spent) {
  const hand = lesson && coach(layer);
  try {
    updateShelf(layer.querySelector('.alq-grid'), found, [], lesson === 'mix' ? [LESSON[0]] : [], spent);
    hand?.point(lesson, { locked: false, picked: 0 });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  } finally {
    hand?.stop();
    layer.remove();
  }
}

const EMPTY = new Set();

// Keep existing buttons, including focus and decoded art. Only reorder when the collection or exhausted set changes.
export function updateShelf(grid, found, picked = [], pulse = [], spent = EMPTY) {
  const buttons = new Map();
  let sep = null;
  for (const el of grid.children) {
    if (el.dataset.id) buttons.set(el.dataset.id, el);
    else if (el.classList.contains('alq-spent-sep')) sep = el;
  }
  const showSpent = spent.size > 0 && spent.size < found.length;
  const keep = new Set(found);
  for (const [id, b] of buttons) if (!keep.has(id)) { b.remove(); buttons.delete(id); }
  const names = new Map(found.map(id => [id, t(`item.${id}`)]));
  const sorted = [...found].sort((a, b) => (showSpent ? +spent.has(a) - +spent.has(b) : 0) || names.get(a).localeCompare(names.get(b), 'ca'));
  const desired = [];
  let addedSep = false;
  for (const id of sorted) {
    const isSpent = showSpent && spent.has(id);
    if (isSpent && !addedSep) {
      if (!sep) {
        sep = document.createElement('div');
        sep.className = 'alq-spent-sep';
        sep.setAttribute('role', 'separator');
      }
      sep.textContent = t('spentSep');
      desired.push(sep);
      addedSep = true;
    }
    let b = buttons.get(id);
    if (!b) {
      b = document.createElement('button');
      b.className = 'alq-item';
      b.dataset.id = id;
      b.innerHTML = `${orbHtml(id)}<b>${names.get(id)}</b>`;
      buttons.set(id, b);
    }
    b.classList.toggle('spent', isSpent);
    if (isSpent) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    desired.push(b);
  }
  if (!addedSep && sep) sep.remove();
  const focused = document.activeElement?.closest?.('[data-id]');
  desired.forEach((node, i) => {
    if (grid.children[i] !== node) grid.insertBefore(node, grid.children[i] ?? null);
  });
  if (focused && focused.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
  for (const b of grid.querySelectorAll('.on, .hint')) b.classList.remove('on', 'hint', 'twice');
  for (const id of picked) buttons.get(id)?.classList.add('on');
  for (const id of pulse) buttons.get(id)?.classList.add('hint');
  if (pulse.length === 2 && pulse[0] === pulse[1]) buttons.get(pulse[0])?.classList.add('twice');
}

// Scrolling the shelf. scrollIntoView can also shift the fixed page on iOS, so the shelf scrolls itself.
// Clamp to [0, max]: on iOS Safari, an unclamped smooth scrollBy past 0 can overshoot into rubber-band space above row 1.
export const centreIn = (grid, el, smooth = false) => {
  if (!el) return;
  const max = Math.max(0, grid.scrollHeight - grid.clientHeight);
  const top = Math.max(0, Math.min(max, grid.scrollTop + el.getBoundingClientRect().top - grid.getBoundingClientRect().top - (grid.clientHeight - el.offsetHeight) / 2));
  grid.scrollTo({ top, behavior: smooth ? 'smooth' : 'instant' });
};

// A hinted element out of sight is brought into the middle: the one still to tap. Once it shows, the shelf stays put.
export function revealHinted(grid, pair, picked, reduced) {
  const next = pair?.find((id, i) => picked[i] !== id), el = next && grid.querySelector(`[data-id="${next}"]`);
  if (!el) return;
  const g = grid.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (r.top < g.top || r.bottom > g.bottom) centreIn(grid, el, !reduced);
}
