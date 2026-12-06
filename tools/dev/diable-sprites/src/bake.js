// Bakes every animation of each view into one atlas per view (sprites/diable_<view>.webp) and one json for all:
// cell size, the feet's point in a cell, where each clip starts, and per frame the carretilla's mouth and both soles
// (sparks and the fireball are drawn by the game from the mouth, see fx.js).
// SCALE .8 cell px per sheet px puts the body (horns to soles, ~455 sheet px) at ~364 px: crisp at devicePixelRatio 3 up
// to 120 CSS px tall. The cell is the union of every frame's bounds (the maça held high included), plus a margin.
import { VIEWS, GROUND, drawDiable } from './rig.js';
import { ANIMS, ANIM_ORDER, poseAt, walkSpeed } from './anim.js';

export const SCALE = .8, SS = 2, BODY = 455;              // SS: drawn at 2x, then halved (smoother edges)
const SPAN = [-300, 300, -260, GROUND + 30];               // the scratch area round a view's centre column (x) and the floor (y)

const frames = () => ANIM_ORDER.flatMap(a => Array.from({ length: ANIMS[a].n }, (_, k) => [a, k]));
export function layout(cell) {
  const start = {}; let n = 0;
  for (const a of ANIM_ORDER) { start[a] = n; n += ANIMS[a].n; }
  const cols = Math.ceil(Math.sqrt(n * cell[1] / cell[0]));
  return { start, frames: n, cols, rows: Math.ceil(n / cols) };
}

export function bake(rig) {
  const k = SCALE * SS, W = Math.ceil((SPAN[1] - SPAN[0]) * k), H = Math.ceil((SPAN[3] - SPAN[2]) * k);
  const fx = -SPAN[0] * k, fy = (GROUND - SPAN[2]) * k;    // the feet in the scratch canvas
  const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
  const tg = tmp.getContext('2d', { willReadFrequently: true });
  // pass 1: the bounds of every frame of every view, relative to the feet
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const v of VIEWS) for (const [a, f] of frames()) {
    tg.clearRect(0, 0, W, H); drawDiable(tg, rig, v, poseAt(a, v, f), k, fx, fy);
    const d = tg.getImageData(0, 0, W, H).data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  const pad = 4 * SS;
  x0 -= pad; x1 += pad; y0 -= pad; y1 = Math.max(y1, fy) + pad;
  const cell = [Math.ceil((x1 - x0) / SS), Math.ceil((y1 - y0) / SS)];
  const feet = [+((fx - x0) / SS).toFixed(1), +((fy - y0) / SS).toFixed(1)];
  const L = layout(cell), atlases = {}, tip = {}, soles = {};
  // pass 2: each frame drawn with the feet at the cell's feet point, halved into the atlas
  for (const v of VIEWS) {
    const atlas = document.createElement('canvas'); atlas.width = cell[0] * L.cols; atlas.height = cell[1] * L.rows;
    const ag = atlas.getContext('2d'); ag.imageSmoothingEnabled = true; ag.imageSmoothingQuality = 'high';
    tip[v] = []; soles[v] = [];
    for (const [a, f] of frames()) {
      const i = L.start[a] + f;
      tg.clearRect(0, 0, W, H);
      const r = drawDiable(tg, rig, v, poseAt(a, v, f), k, fx, fy);
      ag.drawImage(tmp, x0, y0, cell[0] * SS, cell[1] * SS, (i % L.cols) * cell[0], Math.floor(i / L.cols) * cell[1], cell[0], cell[1]);
      const c = (p) => [+((p[0] - x0) / SS).toFixed(1), +((p[1] - y0) / SS).toFixed(1)];
      tip[v].push(c(r.tip)); soles[v].push(r.soles.map(c));
    }
    atlases[v] = atlas;
  }
  const json = {
    source: 'tools/dev/diable-sprites: cut-out of the approved sheet, animated in code (src/anim.js), baked by src/bake.js',
    scale: SCALE, body: +(BODY * SCALE).toFixed(1), cell, feet, cols: L.cols, rows: L.rows, frames: L.frames,
    views: Object.fromEntries(VIEWS.map(v => [v, `diable_${v}.webp`])),
    anims: Object.fromEntries(ANIM_ORDER.map(a => [a, { start: L.start[a], n: ANIMS[a].n, fps: ANIMS[a].fps, loop: !!ANIMS[a].loop,
      hold: ANIMS[a].hold ?? null, fire: ANIMS[a].fire ?? null }])),
    // cell px per second to move her during walk so a planted foot stays on the floor (0: she walks into or out of the screen)
    walkSpeed: Object.fromEntries(VIEWS.map(v => [v, +(walkSpeed(v) * SCALE).toFixed(1)])),
    tip, soles,
  };
  return { atlases, json };
}
