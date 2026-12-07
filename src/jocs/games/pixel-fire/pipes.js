// Pure rules for pixel pipes (a powder store, polvorí): each holds a queue of batches ({ color, count }) of new pixels and
// puts one into the hole a burnt pixel leaves, until its stock runs out. Inferred: the research only says it "puts new
// pixels into gaps as existing pixels are destroyed"; here the gap is the very cell that was burnt, the pipe is the nearest
// one (by distance to its middle) that still has stock, and it hands out its batches in order. Every colour's shots in the
// reference already include the pipes' stock, so the count of shots per colour does not change.

export const makePipes = (level) => (level.pipes ?? []).map((p) => ({
  cx: p.cells.reduce((a, [c]) => a + c, 0) / p.cells.length, cy: p.cells.reduce((a, [, r]) => a + r, 0) / p.cells.length,
  queue: p.queue.map((q) => ({ ...q })),
}));

export const stockOf = (pipes) => pipes.reduce((n, p) => n + p.queue.reduce((m, q) => m + q.count, 0), 0);

// The pipes answer the cells just burnt: returns [{ c, r, color, pipe }] for the pixels they put back (the board's cells and
// `left` are updated here).
export function refill(board, burnt) {
  const out = [];
  for (const [c, r] of burnt) {
    let best = -1;
    board.pipes.forEach((p, i) => {
      if (p.queue.length && (best < 0 || Math.abs(p.cx - c) + Math.abs(p.cy - r) < Math.abs(board.pipes[best].cx - c) + Math.abs(board.pipes[best].cy - r))) best = i;
    });
    if (best < 0) break;
    const q = board.pipes[best].queue[0], color = q.color;
    if (--q.count === 0) board.pipes[best].queue.shift();
    board.cells[r][c] = color; board.left++;
    out.push({ c, r, color, pipe: best });
  }
  return out;
}
