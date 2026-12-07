// Pure rules for the slabs lying over the board's pixels (level.slabs, each { kind, c, r, w, h, size, hp }): they block the
// belt's lanes without being a target, and give up their cells when their `hp` runs out. Pixel ice (`kind: 'ice'`) loses one for
// every pixel burnt anywhere on the board; wood (`'wood'`) loses one for every hammer that reaches the front of its queue.
// Inferred from the data (ice: the research leaves "which destruction types count" open; on the banded levels each ice's `hp`
// is the number of pixels outside it and the bands before it, so the count is global and a big pixel counts once).

export const makeSlabs = (level) => (level.slabs ?? []).map((s) => ({ kind: s.kind, hp: s.hp }));

// Recomputes `board.slabbed`: [r][c] = 1 + the index of the slab lying on the cell, 0 for none.
export function paintSlabs(board) {
  for (const row of board.slabbed) row.fill(0);
  board.slabs.forEach((s, i) => {
    if (s.hp <= 0) return;
    const { c, r, w, h } = board.fixed.slabs[i];
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) board.slabbed[y][x] = i + 1;
  });
}

// A pixel (or a big pixel) has just gone: every ice takes one. Returns [{ slab, hp }] for those that did (hp 0: it melted).
export function chill(board) {
  const hit = [];
  board.slabs.forEach((s, i) => { if (s.kind === 'ice' && s.hp > 0) { s.hp--; hit.push({ slab: i, hp: s.hp }); } });
  if (hit.some((h) => h.hp === 0)) paintSlabs(board);
  return hit;
}

// A hammer strikes the first wood still standing. Returns { slab, hp } (hp 0: it broke), or null when none stands.
export function smash(board) {
  const i = board.slabs.findIndex((s) => s.kind === 'wood' && s.hp > 0);
  if (i < 0) return null;
  if (--board.slabs[i].hp === 0) paintSlabs(board);
  return { slab: i, hp: board.slabs[i].hp };
}
