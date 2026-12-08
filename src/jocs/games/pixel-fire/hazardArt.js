// Mulassa Pixel Fire — the sprites of the mechanics' objects (the key, the smoke cloud, the padlock, the mallet, the frozen
// block) and the counts, on hazardImg.js's art.
import * as THREE from 'three';
import { mechTex, mechImg, painted, inkText } from './hazardImg.js';
// A sprite drawn over everything, w × h on screen. In a diable's group (`dy` set) the y numbers undo her 0.6 squash, and
// `dy` is how far above her feet its middle shows on the 45° screen, in her units.
function icon(map, w, h, order, dy) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false }));
  sprite.renderOrder = order;
  sprite.scale.set(w, dy == null ? h : h / 0.6, 1);
  if (dy != null) sprite.position.y = (dy * Math.SQRT2) / 0.6;
  return sprite;
}

// A golden key, as tall as the pocket `cells` board cells across it lies in.
export const keySprite = (cells) => icon(mechTex('key'), (0.96 * cells * 231) / 512, 0.96 * cells, 9);

// The smoke cloud a hidden diable stands inside until she reaches the head of her queue, with a «?» on it.
export const smokeBall = () => icon(painted('smoke', 256, 256, (x) => {
  x.drawImage(mechImg('cloud'), 0, 0, 256, 256);
  inkText(x, '?', 128, 138, 132);
}), 1.65, 1.65, 11, 0.68);

// The padlock that stands in a locked diable's place: draw(lift, flash), both 0..1, opens its shackle and whitens it.
export function padlock() {
  const canvas = document.createElement('canvas'); canvas.width = 224; canvas.height = 272;
  const x = canvas.getContext('2d'), map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const art = mechImg('padlock'), w = 167, h = 200, left = (224 - w) / 2, top = 56;
  // the drawing cut where the body starts: the shackle (which stretches up to open) goes under the body
  const part = (from, to, y, tall) => x.drawImage(art, 0, from * art.height, art.width, (to - from) * art.height, left, y, w, tall);
  const draw = (lift = 0, flash = 0) => {
    x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 224, 272);
    x.shadowColor = '#fff'; x.shadowBlur = 30 * flash;
    part(0, 0.42, top - 0.14 * h * lift, h * (0.42 + 0.14 * lift));
    part(0.355, 1, top + 0.355 * h, 0.645 * h);
    x.shadowBlur = 0;
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(255,255,255,${0.75 * flash})`; x.fillRect(0, 0, 224, 272);
    map.needsUpdate = true;
  };
  draw();
  return { sprite: icon(map, 1.575, 1.9, 11, 0.6), draw };
}

// A count drawn on a sprite, in the diables' number style.
export function countSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 320; canvas.height = 160; // twice a diable's label: a count on a slab is drawn that much larger
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, toneMapped: false }));
  sprite.renderOrder = 10;
  let last = '';
  const draw = (n) => {
    last = n;
    const c = canvas.getContext('2d');
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, 160, 80);
    c.font = "800 62px 'Baloo 2', system-ui, sans-serif";
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 12; c.strokeStyle = '#1a1210'; c.strokeText(n, 80, 44);
    c.fillStyle = '#fff'; c.fillText(n, 80, 44);
    tex.needsUpdate = true;
  };
  document.fonts?.ready.then(() => draw(last));
  // Sizes the count from the object it sits on (w × h in cells, one world unit each on screen): its digits (about 0.6 of the
  // sprite's height) take `share` of h (nearly all of a one-cell bar), never more than `max`, and `chars` of them stay inside w.
  const fit = (w, h, chars, share = 0.55, max = Infinity) => {
    const tall = Math.min(Math.min(Math.max(share * h, 0.9 * Math.min(1, h)), max) / 0.6, (0.9 * w * 80) / (34 * chars + 12));
    sprite.scale.set(2 * tall, tall, 1);
  };
  return { sprite, draw, fit };
}

// The face of a surprise pixel: a block of ash with a «?», opaque to its corners so no colour shows round it.
export const ashTex = () => painted('ash', 96, 96, (x) => {
  x.fillStyle = '#1a1210'; x.fillRect(0, 0, 96, 96);
  x.drawImage(mechImg('ash'), 0, 0, 96, 96);
  inkText(x, '?', 48, 52, 62);
});

export const fuseMat = new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.8 });
export const emberMat = new THREE.MeshBasicMaterial({ color: '#ffb02e', toneMapped: false });
export const fuseGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.5, 8).translate(0, 0.25, 0);
export const emberGeo = new THREE.SphereGeometry(0.13, 10, 8);

export const WOOD = new THREE.Color('#5b3a1e');
// A mallet in a queue, in a diable's place. Turning its material swings it.
export const hammerSprite = () => icon(mechTex('mallet'), (1.7 * 366) / 512, 1.7, 11, 0.8);

// A frozen diable's block of ice and, at its corner, the badge with the number of diables that must still run out.
export function frozenSprites() {
  const block = icon(mechTex('frozen'), (1.75 * 443) / 458, 1.75, 4, 0.78);
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const x = canvas.getContext('2d'), map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const badge = icon(map, 0.76, 0.76, 10, 0.24);
  badge.position.x = 0.6;
  const draw = (n) => { x.clearRect(0, 0, 128, 128); x.drawImage(mechImg('badge'), 0, 0, 128, 128); inkText(x, n, 64, 69, 76); map.needsUpdate = true; };
  return { block, badge, draw };
}
