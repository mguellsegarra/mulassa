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
