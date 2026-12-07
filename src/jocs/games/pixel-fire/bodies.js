// Pure rules for the board's long obstacles: a gate (a fence over the square) or a snake (a dragon's tail), each a body of
// the colour that has to be hit `max` times to push it back into its nest. Its cells are a path of steps leading out of the
// nest (`board.fixed.steps[i]`, each step a few cells across); it covers the first `n` of them and gives up the rest as it
// is hit, so what lies under it can be shot. Inferred from the data: a gate or snake with Length L and Count C covers
// ceil(L * hp / C) steps (never fewer than its width while it lives), and a body is a target of its own in front of anything
// it covers, so the first body cell in a lane takes the shot, whatever the colour of the pixel under it.

export const makeBodies = (level) => (level.bodies ?? []).map((b) => ({ kind: b.kind, color: b.color, hp: b.hp, max: b.hp, w: b.steps[0].length, n: b.steps.length }));

// Recomputes `board.cover`: [r][c] = 1 + the index of the body covering the cell, 0 for none (a later body lies over an earlier).
export function paintCover(board) {
  for (const row of board.cover) row.fill(0);
  board.bodies.forEach((b, i) => board.fixed.steps[i].slice(0, b.n).forEach((step) => step.forEach(([c, r]) => (board.cover[r][c] = i + 1))));
}

// A shot lands on body i: one less to push, and the body draws back along its path.
export function hitBody(board, i) {
  const b = board.bodies[i], len = board.fixed.steps[i].length;
  b.hp--;
  b.n = b.hp > 0 ? Math.max(b.w, Math.ceil((len * b.hp) / b.max)) : 0;
  paintCover(board);
  return { body: i, hp: b.hp, n: b.n };
}
