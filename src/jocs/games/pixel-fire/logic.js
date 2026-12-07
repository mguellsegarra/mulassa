// Pure rules for Mulassa Fire Devils (from the Correfoc Flow prototype): the board, what a diable sees from the belt, the queues.
import { makeBodies, paintCover, hitBody } from './bodies.js';
import { makePipes, stockOf } from './pipes.js';
import { makeSlabs, paintSlabs } from './slabs.js';

// `bodies` (from a level): gates and snakes, see bodies.js; `pipes`: pixel pipes, see pipes.js. `work` is the shots every target still needs (one per solo block, a big
// pixel's hits, a body's hits): each shot takes one off, whatever it hits, so it measures progress where `left` stalls.
// `fixed` is what never changes and must not be cloned with the rest (sim.js's clone).
// `surprise` (from a level) becomes `hidden`: cells whose colour is not shown yet; see unveil.
// `keys` (from a level): each key's cells, a pocket of empty cells inside the drawing; see openKeys.
// `slabs` (from a level): ice and wood lying over pixels, see slabs.js.
// `eggBoxes` (from a level, only for how they look): the boxes' cells; their eggs are `big` entries with an `egg` box index.
// `big` (from a level): pixels that span w × h cells ({ c, r, w, h, hp }, r the top row) and take `hp` hits; their cells all
// hold the colour in `cells`, so lanes and `left` (the cells still standing) see them like any block. hp 0 = burnt.
export function createBoard(art, level = {}) {
  const H = art.length, W = art[0].length;
  const cells = art.map((row) => [...row].map((ch) => (ch === '.' ? null : ch)));
  const board = {
    W, H, cells, left: cells.flat().filter(Boolean).length, big: (level.big ?? []).map((b) => ({ ...b })), keys: (level.keys ?? []).map((cells) => ({ cells, open: false })),
    hidden: (level.surprise ?? []).map(([c, r]) => [c, r]), bodies: makeBodies(level), pipes: makePipes(level),
    cover: cells.map((row) => row.map(() => 0)), slabs: makeSlabs(level), slabbed: cells.map((row) => row.map(() => 0)),
    fixed: { slabs: level.slabs ?? [], steps: (level.bodies ?? []).map((b) => b.steps), pipes: (level.pipes ?? []).map((p) => p.cells), boxes: level.eggBoxes ?? [] },
  };
  board.work = board.left + board.big.reduce((n, b) => n + b.hp - b.w * b.h, 0) + board.bodies.reduce((n, b) => n + b.hp, 0) + stockOf(board.pipes);
  paintCover(board);
  paintSlabs(board);
  unveil(board); // the pixels already in the open show their colour from the start
  return board;
}

// Whether anything of this colour is left to shoot: a block, a gate or snake of that colour, or a pipe still to put one out.
export const hasTarget = (board, color) => board.cells.some((row) => row.includes(color)) || board.bodies.some((b) => b.hp > 0 && b.color === color)
  || board.pipes.some((p) => p.queue.some((q) => q.color === color));

// What a shot at [c, r] would hit, as a colour: a body's own, else the block's (null: nothing there).
export const targetColor = (board, [c, r]) => (board.cover[r][c] ? board.bodies[board.cover[r][c] - 1].color : board.slabbed[r][c] ? null : board.cells[r][c]);

// The big pixel standing on a cell, if any.
export const bigAt = (board, c, r) => board.big.findIndex((b) => b.hp > 0 && c >= b.c && c < b.c + b.w && r >= b.r && r < b.r + b.h);

// One shot lands on the block at [c, r]. Returns what to draw: { pop: [[c, r]...] } for blocks gone, { big, hp, pop? } for a big
// pixel (pop when that hit finished it), { body, hp, n } for a gate or snake (n: steps still covered).
export function burn(board, [c, r]) {
  board.work--;
  if (board.cover[r][c]) return hitBody(board, board.cover[r][c] - 1);
  const i = bigAt(board, c, r), b = board.big[i], pop = [];
  if (b && --b.hp > 0) return { big: i, hp: b.hp };
  if (b) for (let y = b.r; y < b.r + b.h; y++) for (let x = b.c; x < b.c + b.w; x++) pop.push([x, y]);
  else pop.push([c, r]);
  for (const [x, y] of pop) { board.cells[y][x] = null; board.left--; }
  return b ? { big: i, hp: 0, pop } : { pop };
}

// Surprise pixels stay hidden until exposed: a straight run of empty cells from the pixel to the board's edge, i.e. a diable could now
// fire at it. Inferred (the research only says the colour shows once exposed); it changes nothing a diable can shoot, only what the
// player sees. `pop` (cells just gone) narrows the check to their rows and columns. Returns the cells just shown, [c, r].
const NONE = [], clear = (b, c, r, dc, dr) => {
  for (c += dc, r += dr; c >= 0 && r >= 0 && c < b.W && r < b.H; c += dc, r += dr) if (b.cells[r][c] || b.cover[r][c] || b.slabbed[r][c]) return false;
  return true;
};
export function unveil(board, pop) {
  if (!board.hidden.length) return NONE;
  const shown = [];
  board.hidden = board.hidden.filter(([c, r]) => {
    if (pop && !pop.some(([x, y]) => x === c || y === r)) return true;
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => clear(board, c, r, dc, dr))) return true;
    shown.push([c, r]); return false;
  });
  return shown;
}

// The belt runs bottom (looking up), right (looking left), top (looking down), left (looking right).
// Returns the first voxel in that lane as [col, row], or null.
export function firstVoxel(board, side, lane) {
  const { W, H, cells, cover, slabbed } = board, solid = (c, r) => cells[r][c] || cover[r][c] || slabbed[r][c];
  if (side === 'bottom') { for (let r = H - 1; r >= 0; r--) if (solid(lane, r)) return [lane, r]; }
  if (side === 'top') { for (let r = 0; r < H; r++) if (solid(lane, r)) return [lane, r]; }
  if (side === 'right') { for (let c = W - 1; c >= 0; c--) if (solid(c, lane)) return [c, lane]; }
  if (side === 'left') { for (let c = 0; c < W; c++) if (solid(c, lane)) return [c, lane]; }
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

// A level's queues: written by hand (`queues`, as the reference ships them) or, for a draft, dealt by buildQueues.
export const levelQueues = (board, level) => level.queues ?? buildQueues(board, level);

// Keys freed by the burning so far: a key opens once its pocket is no longer walled in, i.e. a path of empty cells leads from
// it to the board's edge. Inferred: the research only says "clear the pixels that block it", and on every lock level
// without other obstacles all keys start walled in by a ring of pixels, which this rule reproduces. Returns the new ones.
export function openKeys(board) {
  const { W, H, cells } = board, freed = [];
  board.keys.forEach((k, i) => {
    if (k.open) return;
    const seen = new Set(k.cells.map(([c, r]) => r * W + c)), todo = k.cells.slice();
    while (todo.length) {
      const [c, r] = todo.pop();
      for (const [x, y] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) {
        if (x < 0 || y < 0 || x >= W || y >= H) { k.open = true; freed.push(i); return; }
        if (cells[y][x] || board.cover[y][x] || board.slabbed[y][x] || seen.has(y * W + x)) continue;
        seen.add(y * W + x); todo.push([x, y]);
      }
    }
  });
  return freed;
}

// The reference gives each colour exactly as many shots as it has blocks (a big pixel counts its hits); returns the colours that do not match.
export function ammoMismatch(board, queues) {
  const diff = {};
  board.cells.forEach((row, r) => row.forEach((c, x) => c && (bigAt(board, x, r) < 0) && (diff[c] = (diff[c] || 0) + 1)));
  board.big.forEach((b) => b.hp > 0 && (diff[board.cells[b.r][b.c]] = (diff[board.cells[b.r][b.c]] || 0) + b.hp));
  queues.flat().forEach((d) => !d.hammer && (diff[d.color] = (diff[d.color] || 0) - d.ammo));
  return Object.fromEntries(Object.entries(diff).filter(([, n]) => n));
}

// Linked diables (a `link` id) go onto the belt together. Inferred from the reference's data, where the members of a link
// often stand one behind the other in the same queue: they can go once each of them is at the head of its queue or right
// behind another member, or all of them are waiting. Returns the group to send, or null when it cannot go yet.
export function linkedGroup(a, cols, waiting) {
  if (a.link == null) return [a];
  const inCols = cols.map((col) => col.filter((b) => b.link === a.link)), inWait = waiting.filter((b) => b.link === a.link);
  if (waiting.includes(a)) return inCols.some((m) => m.length) ? null : inWait;
  if (inWait.length) return null;
  return inCols.every((m, q) => m.every((b, j) => cols[q][j] === b)) ? inCols.flat() : null;
}

