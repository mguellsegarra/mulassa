// Bakes the diable noia into 2D sprite frames, for games that draw her small (the correfoc's belt): the Tripo model with
// her face, nose and maça, posed by motion.js, seen from the game camera's height with an orthographic camera, facing
// four ways (towards the camera, to the screen's right, away, to its left), rendered 4x and shrunk. Leaves on window.result an atlas (colour), a mask (white where her suit is, so a game can
// paint other colours) and the json with each animation's frames, her feet and the maça's tip in every frame.
// bake/sprites.mjs drives it headless and writes the files. ?elev=<deg>&h=<px>
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addDecals, eyeLids } from './decals.js';
import { createMotion } from './motion.js';
import { createMaca, TIP } from './maca.js';

const P = new URLSearchParams(location.search);
const ELEV = +(P.get('elev') ?? 45) * Math.PI / 180;   // Fire Devils' orthographic camera (src/jocs/games/diables: CAM_ELEV)
const DIRS = [0, 90, 180, 270];                        // where she faces on screen: towards the camera, right, away, left
const FIG = +(P.get('h') ?? 160);                      // px for 1.15 m, about her height with the maça up
const SS = 4, PXM = FIG / 1.15;                        // supersampling; px per metre
const VIEW = { x: .65, top: 1.25, bottom: .75 };        // metres round the aim point: room for every pose before the crop
const AIM = new THREE.Vector3(0, .5, 0);
const TAU = Math.PI * 2;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
const GW = Math.round(VIEW.x * 2 * PXM), GH = Math.round((VIEW.top + VIEW.bottom) * PXM);
renderer.setSize(GW * SS, GH * SS, false); renderer.setPixelRatio(1); renderer.setClearColor(0, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
// even light, so the game's own night light can go on top: a soft sky, a key from the correfoc's sun side, a front fill
scene.add(new THREE.HemisphereLight('#ffffff', '#8a7a70', 1.7));
const key = new THREE.DirectionalLight('#fff1e2', 1.5); key.position.set(-6, 14, 9); scene.add(key);
const fill = new THREE.DirectionalLight('#ffffff', .5); fill.position.set(0, 2, 6); scene.add(fill);
const camera = new THREE.OrthographicCamera(-VIEW.x, VIEW.x, VIEW.top, -VIEW.bottom, .01, 20);

const root = new THREE.Group(); scene.add(root);
const gltf = await new GLTFLoader().loadAsync(new URL('./diable_noia.glb', import.meta.url).href);
root.add(gltf.scene);
let body; gltf.scene.traverse(o => { if (o.isSkinnedMesh) body = o; });
gltf.scene.updateMatrixWorld(true);
const height = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3()).y;   // her feet to her horns, at rest
const deco = await addDecals(body, new URL('./decals.json', import.meta.url).href);
await new Promise(r => setTimeout(r, 300));   // the decal images (TextureLoader) arrive after the json
const lids = eyeLids(deco.layers.eyes, deco.eyeLine);
const motion = createMotion(root, body.skeleton);
const maca = createMaca(scene); maca.lit = false;

// the camera rides in her own frame (the walk carries her round a circle, the jump lifts her: the game moves her itself)
const toCam = new THREE.Vector3(0, Math.sin(ELEV), Math.cos(ELEV)).multiplyScalar(5), Y = new THREE.Vector3(0, 1, 0);
function place(face) {
  root.updateMatrixWorld(true);
  // facing the screen's right means the camera sits on her left: it turns round her the other way
  camera.position.copy(root.localToWorld(AIM.clone().add(toCam.clone().applyAxisAngle(Y, -face * Math.PI / 180))));
  camera.up.set(0, 1, 0).applyQuaternion(root.quaternion);
  camera.lookAt(root.localToWorld(AIM.clone()));
  camera.updateMatrixWorld(true);
}
const px = (w) => { const v = w.clone().project(camera); return [(v.x + 1) / 2 * GW, (1 - v.y) / 2 * GH]; };

// the mask: the body's texture turned white where it is suit red, black elsewhere; everything else black
const tex = body.material.map, img = tex.image;
const mc = document.createElement('canvas'); mc.width = img.width; mc.height = img.height;
const mx = mc.getContext('2d'); mx.drawImage(img, 0, 0);
const md = mx.getImageData(0, 0, mc.width, mc.height), a = md.data;
for (let i = 0; i < a.length; i += 4) { const red = a[i] > 140 && a[i + 1] < 95 && a[i + 2] < 80 && a[i] > 2.2 * a[i + 1]; a[i] = a[i + 1] = a[i + 2] = red ? 255 : 0; }
mx.putImageData(md, 0, 0);
const maskTex = new THREE.CanvasTexture(mc); maskTex.flipY = tex.flipY; maskTex.colorSpace = THREE.NoColorSpace;
const looks = new Map();   // mesh -> [colour material, mask material]
scene.traverse(o => {
  if (!o.isMesh) return;
  const m = o.material;
  const mask = o === body ? new THREE.MeshBasicMaterial({ map: maskTex })
    : new THREE.MeshBasicMaterial({ color: 0, map: m.map ?? null, transparent: m.transparent, depthWrite: m.depthWrite,
      polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor, polygonOffsetUnits: m.polygonOffsetUnits });
  looks.set(o, [m, mask]);
});
const look = (k) => { for (const [o, m] of looks) o.material = m[k]; };

// one render, shrunk by halves to 1x (a single 4x drawImage step aliases)
function shot() {
  renderer.render(scene, camera);
  let src = renderer.domElement, w = GW * SS, h = GH * SS;
  while (w > GW) {
    const c = document.createElement('canvas'); c.width = w / 2; c.height = h / 2;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w / 2, h / 2);
    src = c; w /= 2; h /= 2;
  }
  return src;
}
const frames = [];
let sets;   // the animation being baked: one list of frames per direction it is drawn in
function capture(only) {   // only: the directions to draw (all by default)
  maca.update(0, motion.grip, GH * SS);
  sets.forEach((list, d) => {
    if (only && !only.includes(d)) return;
    place(DIRS[d]);
    look(0); const colour = shot();
    look(1); const mask = shot(); look(0);
    list.push({ colour, mask, tip: px(maca.group.localToWorld(new THREE.Vector3(0, TIP, 0))) });
  });
}

// frames of an animation sit direction by direction: start + d * n + k
const anims = {}, add = (name, n, fps, run, dirs = DIRS.length) => {
  anims[name] = { start: frames.length, n, fps, dirs };
  sets = Array.from({ length: dirs }, () => []); run(); frames.push(...sets.flat());
};
motion.swing = 0; lids(1);
add('stand', 8, 8 / (TAU / .7), () => { motion.set('stand'); motion.update(0); for (let i = 0; i < 8; i++) { capture(); motion.update(TAU / .7 / 8); } }, 1);
add('blink', 2, 0, () => { for (const k of [.45, 0]) { lids(k); capture(); } lids(1); }, 1);   // the half-shut and shut eyes, facing the camera
// no throw: the maça stays up and the fire leaves from the carretilla (the owner's call, 6 Dec 2026)
motion.stride = 1.4;   // from above, her own short hops hardly show
// two hops, one on each foot (motion.js: 2.5 a second)
add('walk', 12, 12 / .8, () => { motion.set('walk'); motion.update(0); for (let i = 0; i < 12; i++) { capture(); motion.update(.8 / 12); } });
motion.stride = 1;
add('jump', 10, 10 / .93, () => { motion.set('jump'); motion.update(0); for (let i = 0; i < 10; i++) { capture(); motion.update(.093); } });

// crop every frame to the union of what any frame covers, plus a margin, and lay them out in rows
let x0 = GW, y0 = GH, x1 = 0, y1 = 0;
for (const f of frames) {
  const d = f.colour.getContext('2d').getImageData(0, 0, GW, GH).data;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (d[(y * GW + x) * 4 + 3] > 6) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
}
const M = 2; x0 = Math.max(0, x0 - M); y0 = Math.max(0, y0 - M); x1 = Math.min(GW - 1, x1 + M); y1 = Math.min(GH - 1, y1 + M);
const cw = x1 - x0 + 1, ch = y1 - y0 + 1, cols = Math.floor(2048 / cw), rows = Math.ceil(frames.length / cols);
if (rows * ch > 2048) throw new Error(`the atlas would be ${cols * cw}×${rows * ch} px: past 2048, which older phones refuse; bake smaller (?h=)`);
const atlas = document.createElement('canvas'), maskA = document.createElement('canvas');
for (const c of [atlas, maskA]) { c.width = cw * cols; c.height = ch * rows; }
const ax = atlas.getContext('2d'), kx = maskA.getContext('2d');
kx.fillStyle = '#000'; kx.fillRect(0, 0, maskA.width, maskA.height);
frames.forEach((f, i) => {
  const X = (i % cols) * cw, Y = Math.floor(i / cols) * ch;
  ax.drawImage(f.colour, x0, y0, cw, ch, X, Y, cw, ch);
  kx.drawImage(f.mask, x0, y0, cw, ch, X, Y, cw, ch);
});
place(0); const feet = px(root.localToWorld(new THREE.Vector3()));   // the same from every side: the camera turns round the vertical through her feet
const json = {
  source: 'tools/dev/diables/sprites.js: diable_noia.glb, decals.json, motion.js, maca.js',
  elevation: +(ELEV * 180 / Math.PI).toFixed(2), dirs: DIRS, pxPerMetre: +PXM.toFixed(3), height: +height.toFixed(4),
  cell: [cw, ch], cols, frames: frames.length,
  feet: [+(feet[0] - x0).toFixed(1), +(feet[1] - y0).toFixed(1)],
  anims,
  tip: frames.map(f => [+(f.tip[0] - x0).toFixed(1), +(f.tip[1] - y0).toFixed(1)]),
};
const out = document.getElementById('out'); out.width = atlas.width; out.height = atlas.height; out.getContext('2d').drawImage(atlas, 0, 0);
window.result = { atlas: atlas.toDataURL('image/png'), mask: maskA.toDataURL('image/png'), json };
