// Dev only: turns the reference puzzle's decoded level files into Pixel Fire levels, to check our engine against
// the reference. The output (pf-levels/) is gitignored and never shipped: those drawings and queues are not ours.
// node tools/dev/pixel-fire/pf-export.mjs <raw level dir> <materials.json>
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';

const [raw, materialsFile] = process.argv.slice(2);
if (!raw || !materialsFile) { console.error('usage: pf-export.mjs <raw dir> <materials.json>'); process.exit(1); }
const out = new URL('./pf-levels/', import.meta.url);
mkdirSync(out, { recursive: true });
const materials = JSON.parse(readFileSync(materialsFile, 'utf8')).materials;
const KEYS = '0123456789abcdefghijklmnopqrstuvwxyz'; // one cell character per material id 0..33

// Every field that turns on a mechanic the engine does not have yet.
const QUEUE_FEATURES = ['Locks', 'ShooterPipes', 'Hammers', 'ShooterIceBlocks', 'ChainedShooters', 'BullTotems', 'MusicToyMallets', 'SlotCages', 'AstronautShooters', 'ConveyorDoors', 'LoopShooters'];
const listOf = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v).find(Array.isArray) || [] : []);

export function convert(n, d) {
  const p = d.PixelImageData, W = p.width, H = p.height;
  const missing = QUEUE_FEATURES.filter((k) => listOf(d[k]).length);
  for (const [k, v] of Object.entries(p)) if (!['width', 'height', 'physicalWidth', 'physicalHeight', 'pixels', 'pixelHealths'].includes(k) && listOf(v).length) missing.push(k);
  if (p.pixels.some((px) => px.areaX > 1 || px.areaY > 1)) missing.push('BigPixels');
  const rows = Array.from({ length: H }, () => Array(W).fill('.'));
  for (const px of p.pixels) rows[H - 1 - px.y][px.x] = KEYS[px.material]; // the reference's y=0 is the bottom row
  const used = new Set(p.pixels.map((px) => px.material));
  for (const q of d.QueueGroup.shooterQueues) for (const s of q.shooters) used.add(s.material);
  const palette = Object.fromEntries([...used].map((m) => [KEYS[m], materials[m].block.srgb_hex.toLowerCase()]));
  const hooded = new Set(listOf(d.SurpriseShooters)), link = {};
  listOf(d.ConnectedShooters).forEach((g, k) => g.Shooters.forEach((id) => (link[id] = k)));
  const queues = d.QueueGroup.shooterQueues.map((q) => q.shooters.map((s) => ({
    color: KEYS[s.material], ammo: s.ammo, ...(hooded.has(s.id) && { hooded: true }), ...(s.id in link && { link: link[s.id] }),
  })));
  const inQueues = new Set(d.QueueGroup.shooterQueues.flatMap((q) => q.shooters.map((s) => s.id)));
  if (Object.keys(link).some((id) => !inQueues.has(+id))) missing.push('ConnectedOutsideQueues');
  return { id: `pf${n}`, name: `Pixel Flow ${n}`, difficulty: d.Difficulty, belt: d.ConveyorLimit, wait: d.SlotCount, palette, queues, art: rows.map((r) => r.join('')), missing };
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
