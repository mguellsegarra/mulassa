// Mulassa Pixel Fire — the looks hazards.js draws the board's mechanics with: textures, materials, shapes and the hammer.
import * as THREE from 'three';
// A sprite of a canvas drawn over everything (icons: the key, the padlock, the hammer).
function icon(w, h, order) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false }));
  sprite.renderOrder = order;
  return { sprite, x: c.getContext('2d'), map };
}

// A golden key (ring bow, shaft down, two teeth), `cells` board cells across its pocket.
export function keySprite(cells) {
  const { sprite, x } = icon(96, 128, 9);
  const path = new Path2D('M48 66V112 M48 92H70 M48 110H72'), bow = new Path2D();
  bow.arc(48, 40, 25, 0, 7);
  x.lineCap = x.lineJoin = 'round';
  for (const [style, grow] of [['#5a3300', 10], ['#ffc532', 0]]) {
    x.strokeStyle = style;
    x.lineWidth = 17 + grow; x.stroke(bow);
    x.lineWidth = 15 + grow; x.stroke(path);
  }
  x.strokeStyle = '#ffe58a'; x.lineWidth = 5; x.beginPath(); x.arc(48, 40, 27, 3.4, 4.7); x.stroke();
  sprite.scale.set(0.94 * cells, 1.25 * cells, 1);
  return sprite;
}

// The padlock that stands in a locked diable's place: draw(lift, flash), both 0..1, opens its shackle and whitens it.
export function padlock() {
  const { sprite, x, map } = icon(224, 272, 11);
  x.translate(16, 40); // room round her for the halo and the lifted shackle
  const draw = (lift = 0, flash = 0) => {
    x.globalCompositeOperation = 'source-over'; x.clearRect(-16, -40, 224, 272);
    x.shadowColor = '#fff'; x.shadowBlur = 30 * flash; x.lineCap = 'round';
    const y = 78 - 24 * lift, shackle = new Path2D();
    shackle.moveTo(60, y + 30); shackle.arc(96, y, 36, Math.PI, 0); shackle.lineTo(132, y + 30);
    x.strokeStyle = '#2a2420'; x.lineWidth = 30; x.stroke(shackle);
    x.strokeStyle = '#f2c230'; x.lineWidth = 20; x.stroke(shackle);
    const gold = x.createLinearGradient(0, 84, 0, 204);
    gold.addColorStop(0, '#ffdb4d'); gold.addColorStop(1, '#f59a0c');
    x.fillStyle = gold; x.strokeStyle = '#5a3300'; x.lineWidth = 6;
    x.beginPath(); x.roundRect(28, 84, 136, 120, 56); x.fill(); x.shadowBlur = 0; x.stroke();
    x.fillStyle = '#1a1210'; x.beginPath(); x.arc(96, 132, 17, 0, 7); x.fill();
    x.beginPath(); x.moveTo(88, 138); x.lineTo(104, 138); x.lineTo(112, 176); x.lineTo(80, 176); x.fill();
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(255,255,255,${0.75 * flash})`; x.fillRect(-16, -40, 224, 272);
    map.needsUpdate = true;
  };
  draw();
  // as tall as a diable; the y scale undoes her group's 0.6 squash
  sprite.scale.set(1.575, 1.9 / 0.6, 1); sprite.position.y = 1.27;
  return { sprite, draw };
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

// The face of a surprise pixel: a dark tile with a yellow ?
export function mysteryTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#4a3a63'; x.fillRect(0, 0, 128, 128);
  x.font = "800 96px 'Baloo 2', system-ui, sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 12; x.lineJoin = 'round'; x.strokeStyle = '#1a1210'; x.strokeText('?', 64, 72); x.fillStyle = '#ffd15c'; x.fillText('?', 64, 72);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  document.fonts?.ready.then(() => { x.fillStyle = '#4a3a63'; x.fillRect(0, 0, 128, 128); x.strokeText('?', 64, 72); x.fillStyle = '#ffd15c'; x.fillText('?', 64, 72); t.needsUpdate = true; });
  return t;
}

export const fuseMat = new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.8 });
export const emberMat = new THREE.MeshBasicMaterial({ color: '#ffb02e', toneMapped: false });
export const fuseGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.5, 8).translate(0, 0.25, 0);
export const emberGeo = new THREE.SphereGeometry(0.13, 10, 8);

export const WOOD = new THREE.Color('#5b3a1e');
export const iceMat = new THREE.MeshPhysicalMaterial({ color: '#bfefff', roughness: 0.1, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false });
export const iceGeo = new THREE.BoxGeometry(1.25, 1.85, 1.25);
// A hammer in a queue, in a diable's place: a silver head on an orange handle, tilted. Turning its material swings it.
export function hammerSprite() {
  const { sprite, x } = icon(256, 256, 11);
  x.translate(128, 128); x.rotate(-0.6); x.lineJoin = 'round'; x.strokeStyle = '#3a2a22'; x.lineWidth = 7;
  const box = (left, top, w, h, r, from, to) => {
    const g = x.createLinearGradient(left, top, left, top + h);
    g.addColorStop(0, from); g.addColorStop(1, to);
    x.fillStyle = g; x.beginPath(); x.roundRect(left, top, w, h, r); x.fill(); x.stroke();
  };
  box(-20, -10, 40, 130, 18, '#ffa63d', '#d35f12'); // the handle
  box(-84, -64, 168, 100, 26, '#9aa3bd', '#6d7692'); // the head's depth
  box(-84, -82, 168, 90, 26, '#ffffff', '#c7cee0'); // its face
  box(-30, -66, 60, 44, 22, '#d9843c', '#8d4a1c'); // the copper cap
  // as large as a diable; the y scale undoes her group's 0.6 squash
  sprite.scale.set(1.7, 1.7 / 0.6, 1); sprite.position.y = 1.2;
  return sprite;
}

// One toasted plank of the wood: rounded, with darker grain and a nail head at each end.
export function plankTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 112;
  const x = c.getContext('2d'), board = (top, h, fill) => { x.fillStyle = fill; x.beginPath(); x.roundRect(2, top, 252, h, 26); x.fill(); };
  board(2, 108, '#6e3a14'); board(6, 94, '#e9a455'); board(11, 86, '#cd7f35');
  x.strokeStyle = '#9d5a22'; x.lineWidth = 5; x.lineCap = 'round';
  for (const [y, a, b] of [[32, 62, 150], [56, 100, 200], [78, 56, 128]]) { x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo((a + b) / 2, y - 9, b, y + 2); x.stroke(); }
  for (const nx of [34, 222]) {
    for (const [r, dy, fill] of [[15, 3, '#e9a455'], [15, 0, '#6e3a14'], [8, -2, '#a4622c']]) { x.fillStyle = fill; x.beginPath(); x.arc(nx, 54 + dy, r, 0, 7); x.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
