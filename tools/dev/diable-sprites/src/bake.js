// Bakes every animation of each view into one atlas per view (sprites/diable_<view>.webp) and one json for all:
// cell size, the feet's point in a cell, where each clip starts, and per frame the carretilla's mouth and both soles
// (sparks and the fireball are drawn by the game from the mouth, see fx.js).
import { CHAR } from './chars.js';
// `C` is the character (chars.js): its rig and clips, its scale (~364 px horns to soles in the atlas: crisp at
// devicePixelRatio 3 up to 120 CSS px tall) and its scratch area. The cell is the union of every frame's bounds
// (the maça held high included), plus a margin.

const SS = 2;                                              // drawn at 2x, then halved (smoother edges)

const frames = (anim) => anim.ANIM_ORDER.flatMap(a => Array.from({ length: anim.ANIMS[a].n }, (_, k) => [a, k]));
function layout(anim, cell) {
  const start = {}; let n = 0;
  for (const a of anim.ANIM_ORDER) { start[a] = n; n += anim.ANIMS[a].n; }
  const cols = Math.ceil(Math.sqrt(n * cell[1] / cell[0]));
  return { start, frames: n, cols, rows: Math.ceil(n / cols) };
}

// The suit mask: the game tints only the suit, so every piece is also drawn as a mask (white = suit cloth, black = the rest).
// The same drawDiable draws it, so mask and colour always agree.
function maskImg(img, suit) {
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = suit ? suit(p[i], p[i + 1], p[i + 2]) : 0;
  g.putImageData(d, 0, 0);
  return c;
}
function maskRig(rig, suitMask) {
  const views = {};
  for (const [v, V] of Object.entries(rig.views)) {
    views[v] = { ...V, pieces: Object.fromEntries(Object.entries(V.pieces).map(([n, p]) => [n, { ...p, img: maskImg(p.img, suitMask(n)) }])) };
  }
  return { views, maca: rig.maca && { ...rig.maca, img: maskImg(rig.maca.img, null) } };   // a maça kept apart from the views
}

export function bake(rig, C = CHAR) {
  const { VIEWS, GROUND, drawDiable } = C.rig, { ANIMS, ANIM_ORDER, poseAt, walkSpeed } = C.anim;
  const SCALE = C.scale, SPAN = C.span;
  const k = SCALE * SS, W = Math.ceil((SPAN[1] - SPAN[0]) * k), H = Math.ceil((SPAN[3] - SPAN[2]) * k);
  const fx = -SPAN[0] * k, fy = (GROUND - SPAN[2]) * k;    // the feet in the scratch canvas
  const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
  const tg = tmp.getContext('2d', { willReadFrequently: true });
  const mrig = maskRig(rig, C.suitMask), MS = 4;                        // the mask atlas is 1/MS of the colour atlas
  const mtmp = document.createElement('canvas'); mtmp.width = W; mtmp.height = H;
  const mg = mtmp.getContext('2d');
  // pass 1: the bounds of every frame of each view (its own cell, not the biggest view's), relative to the feet
  const pad = 4 * SS, cells = {};
  for (const v of VIEWS) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [a, f] of frames(C.anim)) {
      tg.clearRect(0, 0, W, H); drawDiable(tg, rig, v, poseAt(a, v, f), k, fx, fy);
      const d = tg.getImageData(0, 0, W, H).data;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (x0 <= 0 || y0 <= 0 || x1 >= W - 1) throw new Error(`${v}: a frame leaves the scratch area, widen the character's span`);
    x0 -= pad; x1 += pad; y0 -= pad; y1 = Math.max(y1, fy) + pad;
    const up = (n) => Math.ceil(n / SS / MS) * MS;           // whole mask pixels, and the game's half-size atlas stays whole too
    const cell = [up(x1 - x0), up(y1 - y0)];
    cells[v] = { x0, y0, cell, feet: [+((fx - x0) / SS).toFixed(1), +((fy - y0) / SS).toFixed(1)], ...layout(C.anim, cell) };
  }
  const atlases = {}, masks = {}, tip = {}, soles = {};
  // pass 2: each frame drawn with the feet at the cell's feet point, halved into the atlas (the mask quartered)
  for (const v of VIEWS) {
    const { x0, y0, cell, cols, rows, start } = cells[v];
    const atlas = document.createElement('canvas'); atlas.width = cell[0] * cols; atlas.height = cell[1] * rows;
    const ag = atlas.getContext('2d'); ag.imageSmoothingEnabled = true; ag.imageSmoothingQuality = 'high';
    const mask = document.createElement('canvas'); mask.width = atlas.width / MS; mask.height = atlas.height / MS;
    const mag = mask.getContext('2d'); mag.imageSmoothingEnabled = true; mag.imageSmoothingQuality = 'high';
    tip[v] = []; soles[v] = [];
    for (const [a, f] of frames(C.anim)) {
      const i = start[a] + f, P = poseAt(a, v, f);
      const dx = (i % cols) * cell[0], dy = Math.floor(i / cols) * cell[1];
      tg.clearRect(0, 0, W, H);
      const r = drawDiable(tg, rig, v, P, k, fx, fy);
      ag.drawImage(tmp, x0, y0, cell[0] * SS, cell[1] * SS, dx, dy, cell[0], cell[1]);
      mg.clearRect(0, 0, W, H); drawDiable(mg, mrig, v, P, k, fx, fy);
      mag.drawImage(mtmp, x0, y0, cell[0] * SS, cell[1] * SS, dx / MS, dy / MS, cell[0] / MS, cell[1] / MS);
      const c = (p) => [+((p[0] - x0) / SS).toFixed(1), +((p[1] - y0) / SS).toFixed(1)];
      tip[v].push(c(r.tip)); soles[v].push(r.soles.map(c));
    }
    // opaque: the mask is a plain value (un-premultiplied by the canvas), the colour atlas's alpha says where she is
    const id = mag.getImageData(0, 0, mask.width, mask.height);
    for (let q = 3; q < id.data.length; q += 4) id.data[q] = 255;
    mag.putImageData(id, 0, 0);
    atlases[v] = atlas; masks[v] = mask;
  }
  const json = {
    source: C.source,
    scale: SCALE, body: +(C.body * SCALE).toFixed(1), frames: cells.front.frames,
    // per view, its own cell: [w, h], the feet's point in it, and the atlas grid
    atlas: Object.fromEntries(VIEWS.map(v => [v, { cell: cells[v].cell, feet: cells[v].feet, cols: cells[v].cols, rows: cells[v].rows }])),
    views: Object.fromEntries(VIEWS.map(v => [v, `diable_${v}.webp`])),
    masks: Object.fromEntries(VIEWS.map(v => [v, `diable_${v}_m.webp`])),   // suit mask, 1/4 size, same grid (the game's half-size atlas: 1/2)
    anims: Object.fromEntries(ANIM_ORDER.map(a => [a, { start: cells.front.start[a], n: ANIMS[a].n, fps: ANIMS[a].fps, loop: !!ANIMS[a].loop,
      hold: ANIMS[a].hold ?? null, fire: ANIMS[a].fire ?? null,
      // a clip sampled denser than it was keyed: its keyed length in seconds and rate
      ...(ANIMS[a].keyFps && { dur: +ANIMS[a].dur.toFixed(4), keyFps: ANIMS[a].keyFps }),
      // a throw baked several times over, one per start in the stride: len frames each, a start every `every` trot frames
      ...(ANIMS[a].len && { len: ANIMS[a].len, every: ANIMS[a].every }),
      // the trot and its throw have their own ground speed, like walkSpeed below
      ...(ANIMS[a].gait && { walkSpeed: Object.fromEntries(VIEWS.map(v => [v, +(walkSpeed(v, ANIMS[a].gait) * SCALE).toFixed(1)])) }) }])),
    // cell px per second to move her during walk so a planted foot stays on the floor (0: she walks into or out of the screen)
    walkSpeed: Object.fromEntries(VIEWS.map(v => [v, +(walkSpeed(v) * SCALE).toFixed(1)])),
    tip, soles,
  };
  return { atlases, masks, json };
}
