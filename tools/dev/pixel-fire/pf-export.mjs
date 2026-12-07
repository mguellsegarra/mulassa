// Dev only: turns the reference puzzle's decoded level files into Pixel Fire levels, to check our engine against
// the reference. The output (pf-levels/) is committed on the owner's call but never shipped (vite.config.js): those
// drawings and queues are not ours, so our own levels replace them before any release.
// node tools/dev/pixel-fire/pf-export.mjs <raw level dir> <materials.json>
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { firePalette } from './fire-palette.mjs';

const [raw, materialsFile] = process.argv.slice(2);
if (!raw || !materialsFile) { console.error('usage: pf-export.mjs <raw dir> <materials.json>'); process.exit(1); }
const out = new URL('./pf-levels/', import.meta.url);
mkdirSync(out, { recursive: true });
const materials = JSON.parse(readFileSync(materialsFile, 'utf8')).materials;
const KEYS = '0123456789abcdefghijklmnopqrstuvwxyz'; // one cell character per material id 0..33

// Every field that turns on a mechanic the engine does not have yet.
const QUEUE_FEATURES = ['ChainedShooters', 'BullTotems', 'MusicToyMallets', 'SlotCages', 'AstronautShooters', 'ConveyorDoors', 'LoopShooters'];
const listOf = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v).find(Array.isArray) || [] : []);

export function convert(n, d) {
  const p = d.PixelImageData, W = p.width, H = p.height;
  const missing = QUEUE_FEATURES.filter((k) => listOf(d[k]).length);
  for (const [k, v] of Object.entries(p)) if (!['width', 'height', 'physicalWidth', 'physicalHeight', 'pixels', 'pixelHealths', 'keys', 'gates', 'pixelPipes', 'surprisePixels', 'snakes', 'eggBoxes', 'pixelIceBlocks', 'pixelWoodBlocks'].includes(k) && listOf(v).length) missing.push(k);
  const rows = Array.from({ length: H }, () => Array(W).fill('.'));
  // The reference's y=0 is the bottom row, and a pixel's (x, y) is the corner of its area with the smallest coordinates.
  for (const px of p.pixels) for (let i = 0; i < px.areaX; i++) for (let j = 0; j < px.areaY; j++) rows[H - 1 - (px.y + j)][px.x + i] = KEYS[px.material];
  // Big pixels: one block over areaX × areaY cells that takes `health` hits; with no health entry (levels 32, 54, 798) it takes one.
  const health = new Map((p.pixelHealths ?? []).map((h) => [`${h.x},${h.y}`, h.health]));
  const big = p.pixels.filter((px) => px.areaX > 1 || px.areaY > 1 || health.get(`${px.x},${px.y}`) > 1)
    .map((px) => ({ c: px.x, r: H - 1 - (px.y + px.areaY - 1), w: px.areaX, h: px.areaY, hp: health.get(`${px.x},${px.y}`) ?? 1 }));
  // Egg boxes: a box over a rectangle of cells holding a grid of eggs (`EggArea` across × up, listed across first, bottom row first:
  // inferred from the boxes that mirror each other), each a big pixel of its own colour that takes `Count` hits. An egg owns its share
  // of the box's cells (an odd side gives the later egg the extra cell). The box itself is only the look: it goes with its last egg.
  const eggBoxes = [];
  for (const [bi, box] of (p.eggBoxes?.EggBoxes ?? []).entries()) {
    const xs = box.GridPoints.map((g) => g.X), ys = box.GridPoints.map((g) => g.Y), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1, { X: ax, Y: ay } = box.EggArea;
    eggBoxes.push({ c: x0, r: H - 1 - (y0 + h - 1), w, h });
    box.Eggs.forEach((egg, i) => {
      const gx = i % ax, gy = Math.floor(i / ax), xa = x0 + Math.floor((gx * w) / ax), xb = x0 + Math.floor(((gx + 1) * w) / ax), ya = y0 + Math.floor((gy * h) / ay), yb = y0 + Math.floor(((gy + 1) * h) / ay);
      for (let x = xa; x < xb; x++) for (let y = ya; y < yb; y++) { if (rows[H - 1 - y][x] !== '.') missing.push('EggOverPixel'); rows[H - 1 - y][x] = KEYS[egg.Material]; }
      big.push({ c: xa, r: H - 1 - (yb - 1), w: xb - xa, h: yb - ya, hp: egg.Count, egg: bi });
    });
  }
  // Ice and wood lying over the drawing: a rectangle of cells (tiles of `BlockSize`) with `Health`; see slabs.js.
  const rect = (g) => { const xs = g.GridPoints.map((q) => q.X), ys = g.GridPoints.map((q) => q.Y), y1 = Math.max(...ys); return { c: Math.min(...xs), r: H - 1 - y1, w: Math.max(...xs) - Math.min(...xs) + 1, h: y1 - Math.min(...ys) + 1, size: g.BlockSize, hp: g.Health }; };
  const slabs = [...(p.pixelIceBlocks?.IceBlocks ?? []).map((g) => ({ kind: 'ice', ...rect(g) })), ...(p.pixelWoodBlocks?.WoodBlocks ?? []).map((g) => ({ kind: 'wood', ...rect(g) }))];
  const used = new Set([...p.pixels.map((px) => px.material), ...(p.eggBoxes?.EggBoxes ?? []).flatMap((b) => b.Eggs.map((e) => e.Material))]);
  for (const q of d.QueueGroup.shooterQueues) for (const s of q.shooters) used.add(s.material);
  const palette = Object.fromEntries([...used].map((m) => [KEYS[m], materials[m].block.srgb_hex.toLowerCase()]));
  // Locks: the locked shooters' ids and, on the board, each key's cells (a pocket of empty cells inside the drawing).
  const locked = new Set(listOf(d.Locks)), keys = (p.keys?.Keys ?? []).map((k) => k.GridPoints.map((g) => [g.X, H - 1 - g.Y]));
  // Gates: a bar `Length` steps long (the nest included) out of its 2×2 or 3×3 nest, in the direction 0 = -x, 1 = +y, 2 = +x,
  // 3 = -y (in the reference's y-up cells); each step is the bar's width in cells. `Count` hits of `Material` push it back.
  const gates = (p.gates?.Gates ?? []).map((g) => {
    const xs = g.GridPoints.map((q) => q.X), ys = g.GridPoints.map((q) => q.Y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const steps = Array.from({ length: g.Length }, (_, t) => {
      const [xa, xb, ya, yb] = [[x1 - t, x1 - t, y0, y1], [x0, x1, y0 + t, y0 + t], [x0 + t, x0 + t, y0, y1], [x0, x1, y1 - t, y1 - t]][g.Direction];
      const step = [];
      for (let x = xa; x <= xb; x++) for (let y = ya; y <= yb; y++) step.push([x, H - 1 - y]);
      return step;
    });
    return { kind: 'gate', color: KEYS[g.Material], hp: g.Count, steps };
  });
  // Snakes (a dragon's tail): an s×s head in its nest that travels along straight runs between the waypoints, each a footprint's
  // lowest corner; each step is the line of s cells at the front, the nest's own s lines first. `Count` hits of `Material` pull it back.
  const snakes = [];
  for (const sn of p.snakes?.Snakes ?? []) {
    const corner = (pts) => [Math.min(...pts.map((g) => g.X)), Math.min(...pts.map((g) => g.Y))], size = Math.sqrt(sn.MainGridPoints.length);
    // A waypoint that is not on the previous one's row or column (one level has a few one-cell diagonals) is reached by going along x first, then y: inferred.
    const raw = [corner(sn.MainGridPoints), ...sn.SnakeGridPoints.map((w) => corner(w.GridPoints))], path = raw.flatMap((q, i) => (i && q[0] !== raw[i - 1][0] && q[1] !== raw[i - 1][1] ? [[q[0], raw[i - 1][1]], q] : [q])), cut = ([x, y], dx, k) => Array.from({ length: size }, (_, j) => [x + (dx ? k : j), H - 1 - (y + (dx ? j : k))]);
    if (path.length < 2) { missing.push('SnakeShort'); continue; }
    const dirOf = (a, b) => [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], ahead = (q, [dx, dy]) => cut(q, dx, (dx || dy) > 0 ? size - 1 : 0);
    const [d0x, d0y] = dirOf(path[0], path[1]), steps = [];
    for (let k = 0; k < size; k++) steps.push(cut(path[0], d0x, (d0x || d0y) > 0 ? k : size - 1 - k));
    for (let i = 1; i < path.length; i++) {
      const d = dirOf(path[i - 1], path[i]), dist = Math.abs(path[i][0] - path[i - 1][0]) + Math.abs(path[i][1] - path[i - 1][1]);
      for (let m = 1; m <= dist; m++) steps.push(ahead([path[i - 1][0] + d[0] * m, path[i - 1][1] + d[1] * m], d));
    }
    snakes.push({ kind: 'snake', color: KEYS[sn.Material], hp: sn.Count, steps });
  }
  const bodies = [...gates, ...snakes];
  // Pixel pipes: the pipe's cells (an empty pocket in the drawing) and its batches of new pixels, in the order it hands them out.
  const pipes = (p.pixelPipes?.Pipes ?? []).map((q) => ({ cells: q.GridPoints.map((g) => [g.X, H - 1 - g.Y]), queue: q.Queue.map((b) => ({ color: KEYS[b.Material], count: b.Count })) }));
  // Surprise pixels: cells whose colour (already in `pixels`, the shots add up with them) shows only once they are exposed.
  const surprise = (p.surprisePixels?.Pixels ?? []).map((q) => [q.X, H - 1 - q.Y]);
  const hooded = new Set(listOf(d.SurpriseShooters)), link = {};
  listOf(d.ConnectedShooters).forEach((g, k) => g.Shooters.forEach((id) => (link[id] = k)));
  // Shooter pipes (a boca de l'infern): a placeholder in a queue (its own colour and ammo are dummies) that hands out its own
  // diables one by one from the same place, so they stand in the queue in its place, in the pipe's order, marked `pipe` (the
  // pipe's index) for the drawing to keep them in one slot. Inferred: the diables' ammo adds up to the drawing's blocks exactly, the placeholder's does not.
  const mouthOf = new Map(listOf(d.ShooterPipes).map((m, k) => [m.ShooterId, { k, shooters: m.Queue.shooters }]));
  // Hammers: carriers standing in a queue (their own colour and ammo are dummies) that strike a wood once they reach the front, so
  // they are queue entries of their own kind, drawn in the wood's colour under the key '#'; there are as many as the woods' health.
  const hammers = new Set(listOf(d.Hammers));
  if (hammers.size) palette['#'] = '#8a5a2b';
  // Frozen diables: they cannot go until `Health` other diables have run out of ammo; see sim.js's step.
  const frozen = new Map(listOf(d.ShooterIceBlocks).map((x) => [x.ShooterId, x.Health]));
  const shooter = (s, extra) => hammers.has(s.id) ? { color: '#', ammo: 1, hammer: true, ...extra } : ({ color: KEYS[s.material], ammo: s.ammo, ...(hooded.has(s.id) && { hooded: true }), ...(locked.has(s.id) && { locked: true }), ...(frozen.has(s.id) && { frozen: frozen.get(s.id) }), ...(s.id in link && { link: link[s.id] }), ...extra });
  const queues = d.QueueGroup.shooterQueues.map((q) => q.shooters.flatMap((s) => (mouthOf.has(s.id) ? mouthOf.get(s.id).shooters.map((m) => shooter(m, { pipe: mouthOf.get(s.id).k })) : [shooter(s)])));
  const inQueues = new Set(d.QueueGroup.shooterQueues.flatMap((q) => q.shooters.flatMap((s) => (mouthOf.has(s.id) ? mouthOf.get(s.id).shooters : [s]).map((m) => m.id))));
  if ([...locked].some((id) => !inQueues.has(id))) missing.push('LocksOutsideQueues');
  if (Object.keys(link).some((id) => !inQueues.has(+id))) missing.push('ConnectedOutsideQueues');
  return { id: `pf${n}`, name: `Pixel Flow ${n}`, difficulty: d.Difficulty, belt: d.ConveyorLimit, wait: d.SlotCount, palette: firePalette(palette), queues, art: rows.map((r) => r.join('')), ...(big.length && { big }), ...(keys.length && { keys }), ...(bodies.length && { bodies }), ...(pipes.length && { pipes }), ...(surprise.length && { surprise }), ...(eggBoxes.length && { eggBoxes }), ...(slabs.length && { slabs }), missing };
}

const index = [];
for (const f of readdirSync(raw).filter((f) => f.endsWith('.json'))) {
  const n = +f.replace('.json', ''), level = convert(n, JSON.parse(readFileSync(new URL(f, `file://${raw.replace(/\/?$/, '/')}`), 'utf8')));
  writeFileSync(new URL(`${n}.json`, out), JSON.stringify(level));
  index.push({ n, difficulty: level.difficulty, missing: level.missing });
}
index.sort((a, b) => a.n - b.n);
writeFileSync(new URL('index.json', out), JSON.stringify(index));
console.log(`${index.length} levels, ${index.filter((l) => !l.missing.length).length} playable with today's mechanics`);
