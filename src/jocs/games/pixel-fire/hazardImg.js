// Mulassa Pixel Fire — the mechanics' drawn art (public/jocs/pixel-fire/sprites/mecaniques, made by
// tools/dev/pixel-fire-props/mecaniques/to-webp.py): loads what a level needs before it is built, and keeps every texture
// made from it, so levels share them and nothing needs disposing.
import * as THREE from 'three';

const FILES = {
  hooded: ['cloud'], link: ['rope'], lock: ['padlock', 'key'], pipe: ['powder-black', 'powder-orange', 'powder-red', 'powder-yellow'],
  surprise: ['ash'], snake: ['tail-body', 'tail-tip', 'nest'], egg: ['crate'], mouth: ['ring', 'ring-lip'], ice: ['ice'],
  wood: ['plank', 'mallet'], frozen: ['frozen', 'badge'],
};
const loaded = new Map(), pending = new Map(), made = new Map();
const sharpen = (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// Resolves once the art of the mechanics `ids` (mechanics.js) and the font the counts are painted with are ready.
export function loadMechArt(ids) {
  const loader = new THREE.TextureLoader();
  const files = ids.flatMap((id) => FILES[id] ?? []).map((name) => {
    if (!pending.has(name)) {
      const url = new URL(`/jocs/pixel-fire/sprites/mecaniques/${name}.webp`, location.href).href;
      pending.set(name, loader.loadAsync(url).then((t) => loaded.set(name, sharpen(t))));
    }
    return pending.get(name);
  });
  return Promise.all([...files, document.fonts?.load("800 62px 'Baloo 2'")]);
}
export const mechTex = (name) => loaded.get(name);
export const mechImg = (name) => loaded.get(name).image;

// A texture painted once per `key` on a w × h canvas.
export function painted(key, w, h, paint) {
  if (!made.has(key)) {
    const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);
    paint(c.getContext('2d'), c.width, c.height);
    made.set(key, sharpen(new THREE.CanvasTexture(c)));
  }
  return made.get(key);
}

// A number or «?» centred on (cx, cy), in the diables' number style.
export function inkText(x, text, cx, cy, size) {
  x.font = `800 ${size}px 'Baloo 2', system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.lineWidth = size * 0.19; x.strokeStyle = '#1a1210'; x.strokeText(text, cx, cy);
  x.fillStyle = '#fff'; x.fillText(text, cx, cy);
}
