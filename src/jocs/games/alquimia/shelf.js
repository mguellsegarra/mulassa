import { orbHtml } from './icons.js';
import { t } from './i18n.js';
import { coach } from './coach.js';
import { LESSON } from './lesson.js';

// Pay for the first glow and glove under the cover too. Never leave an observer or shelf running on the menu.
export async function rehearseShelf(layer, found, lesson) {
  const hand = lesson && coach(layer);
  try {
    updateShelf(layer.querySelector('.alq-grid'), found, [], lesson === 'mix' ? [LESSON[0]] : []);
    hand?.point(lesson, { locked: false, picked: 0 });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  } finally {
    hand?.stop();
    layer.remove();
  }
}

// Keep existing buttons, including focus and decoded art. Only sort when the collection changes.
export function updateShelf(grid, found, picked = [], pulse = []) {
  const buttons = new Map(Array.from(grid.children, b => [b.dataset.id, b]));
  if (buttons.size !== found.length || found.some(id => !buttons.has(id))) {
    const keep = new Set(found);
    for (const [id, b] of buttons) if (!keep.has(id)) b.remove();
    const names = new Map(found.map(id => [id, t(`item.${id}`)]));
    const sorted = [...found].sort((a, b) => names.get(a).localeCompare(names.get(b), 'ca'));
    sorted.forEach((id, i) => {
      if (buttons.has(id)) return;
      const b = document.createElement('button');
      b.className = 'alq-item';
      b.dataset.id = id;
      b.innerHTML = `${orbHtml(id)}<b>${names.get(id)}</b>`;
      grid.insertBefore(b, grid.children[i] ?? null);
      buttons.set(id, b);
    });
  }
  for (const b of grid.querySelectorAll('.on, .hint')) b.classList.remove('on', 'hint', 'twice');
  for (const id of picked) buttons.get(id)?.classList.add('on');
  for (const id of pulse) buttons.get(id)?.classList.add('hint');
  if (pulse.length === 2 && pulse[0] === pulse[1]) buttons.get(pulse[0])?.classList.add('twice');
}

// Scrolling the shelf. scrollIntoView can also shift the fixed page on iOS, so the shelf scrolls itself.
export const centreIn = (grid, el, smooth = false) => grid.scrollBy({
  top: el.getBoundingClientRect().top - grid.getBoundingClientRect().top - (grid.clientHeight - el.offsetHeight) / 2,
  behavior: smooth ? 'smooth' : 'instant',
});

// A hinted element out of sight is brought into the middle: the one still to tap. Once it shows, the shelf stays put.
export function revealHinted(grid, pair, picked, reduced) {
  const next = pair?.find((id, i) => picked[i] !== id), el = next && grid.querySelector(`[data-id="${next}"]`);
  if (!el) return;
  const g = grid.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (r.top < g.top || r.bottom > g.bottom) centreIn(grid, el, !reduced);
}
