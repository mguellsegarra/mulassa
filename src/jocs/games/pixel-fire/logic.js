// Pure rules for Mulassa Fire Devils (from the Correfoc Flow prototype): the board, what a diable sees from the belt, the queues.

export function createBoard(art) {
  const H = art.length, W = art[0].length;
  const cells = art.map((row) => [...row].map((ch) => (ch === '.' ? null : ch)));
  return { W, H, cells, left: cells.flat().filter(Boolean).length };
}

// The belt runs bottom (looking up), right (looking left), top (looking down), left (looking right).
// Returns the first voxel in that lane as [col, row], or null.
export function firstVoxel(board, side, lane) {
  const { W, H, cells } = board;
  if (side === 'bottom') { for (let r = H - 1; r >= 0; r--) if (cells[r][lane]) return [lane, r]; }
  if (side === 'top') { for (let r = 0; r < H; r++) if (cells[r][lane]) return [lane, r]; }
  if (side === 'right') { for (let c = W - 1; c >= 0; c--) if (cells[lane][c]) return [c, lane]; }
  if (side === 'left') { for (let c = 0; c < W; c++) if (cells[lane][c]) return [c, lane]; }
  return null;
}

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// Every colour's voxels split into diables of `ammo` shots (the last one takes what is left),
// shuffled with the level seed and dealt round-robin into the columns.
export function buildQueues(board, level) {
  const count = {};
  board.cells.flat().forEach((c) => c && (count[c] = (count[c] || 0) + 1));
  const diables = [];
  for (const [color, n] of Object.entries(count)) {
    for (let left = n; left > 0; left -= level.ammo) diables.push({ color, ammo: Math.min(level.ammo, left) });
  }
  const rand = rng(level.seed);
  for (let i = diables.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [diables[i], diables[j]] = [diables[j], diables[i]]; }
  const cols = Array.from({ length: level.cols }, () => []);
  diables.forEach((d, i) => cols[i % level.cols].push(d));
  return cols;
}
