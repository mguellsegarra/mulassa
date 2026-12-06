// Bakes every animation of each view into one atlas per view (sprites/diable_<view>.png) and one json for all:
// cell size, the feet's point in a cell, where each clip starts, and per frame the carretilla's mouth (sparks and the
// fireball are drawn by the game from there, see fx.js).
// SCALE: 1 cell px per sheet px puts the body (horns to soles, ~455 sheet px) at ~455 px: crisp at devicePixelRatio 3
// up to ~150 CSS px tall (a game that only needs 40-120 CSS px can bake at .8 and save a third).
import { VIEWS, GROUND, drawDiable } from './rig.js';
import { ANIMS, ANIM_ORDER, poseAt, walkSpeed } from './anim.js';

export const SCALE = 1, SS = 2;                       // SS: drawn at 2x, then halved (smoother edges)
const TOP = -150, BOTTOM = GROUND + 10, HALF_W = 170;   // the cell, in sheet px around the view's centre column
export const CELL = [Math.round(2 * HALF_W * SCALE), Math.round((BOTTOM - TOP) * SCALE)];
export const FEET = [Math.round(HALF_W * SCALE), Math.round((GROUND - TOP) * SCALE)];

export function layout() {
  const start = {}; let n = 0;
  for (const a of ANIM_ORDER) { start[a] = n; n += ANIMS[a].n; }
  const cols = Math.ceil(Math.sqrt(n * CELL[1] / CELL[0]));
  return { start, frames: n, cols, rows: Math.ceil(n / cols) };
}

export function bake(rig) {
  const L = layout(), atlases = {}, tip = {}, soles = {};
  const tmp = document.createElement('canvas'); tmp.width = CELL[0] * SS; tmp.height = CELL[1] * SS;
  const tg = tmp.getContext('2d');
  for (const v of VIEWS) {
    const atlas = document.createElement('canvas'); atlas.width = CELL[0] * L.cols; atlas.height = CELL[1] * L.rows;
    const ag = atlas.getContext('2d'); ag.imageSmoothingEnabled = true; ag.imageSmoothingQuality = 'high';
    tip[v] = []; soles[v] = [];
    for (const a of ANIM_ORDER) for (let k = 0; k < ANIMS[a].n; k++) {
      const i = L.start[a] + k;
      tg.clearRect(0, 0, tmp.width, tmp.height);
      const r = drawDiable(tg, rig, v, poseAt(a, k), SCALE * SS, FEET[0] * SS, FEET[1] * SS);
      ag.drawImage(tmp, (i % L.cols) * CELL[0], Math.floor(i / L.cols) * CELL[1], CELL[0], CELL[1]);
      tip[v].push(r.tip.map(t => +(t / SS).toFixed(1)));
      soles[v].push(r.soles.map(p => p.map(t => +(t / SS).toFixed(1))));
    }
    atlases[v] = atlas;
  }
  const json = {
    source: 'tools/dev/diable-sprites: cut-out of the approved sheet, animated in code (src/anim.js), baked by src/bake.js',
    scale: SCALE, cell: CELL, feet: FEET, cols: L.cols, rows: L.rows, frames: L.frames,
    views: Object.fromEntries(VIEWS.map(v => [v, `diable_${v}.png`])),
    anims: Object.fromEntries(ANIM_ORDER.map(a => [a, { start: L.start[a], n: ANIMS[a].n, fps: ANIMS[a].fps, loop: !!ANIMS[a].loop,
      hold: ANIMS[a].hold ?? null, fire: ANIMS[a].fire ?? null }])),
    // cell px per second to move her during walk so the stance foot stays on the ground (0: she walks into or out of the screen)
    walkSpeed: Object.fromEntries(VIEWS.map(v => [v, +(walkSpeed(rig.views[v].swing) * SCALE).toFixed(1)])),
    tip, soles,
  };
  return { atlases, json };
}
