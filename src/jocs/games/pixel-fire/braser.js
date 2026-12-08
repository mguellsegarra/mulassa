// Mulassa Pixel Fire — the braser at the belt's entrance: a horned iron cauldron under the bottom-left corner. As a diable
// lands on the belt a tongue of its flame jumps to her maça's tip, which flashes. Four sprites, built once and reused.
import * as THREE from 'three';
import { ROW, REF } from './stage.js';
import { beltAt } from './track.js';
import { glowTex } from './sprite.js';

// the atlas's cell in the art's units (tools/dev/pixel-fire-entrada/braser.py); FOOT: the bowl's bottom, TOP: the flame's
// tip, MOUTH: where the tongue leaves the flame
const CELL = { x: -24, y: -292, w: 976, h: 1248 }, FRAMES = 4, FOOT = 802, TOP = -258, MOUTH = -120, CX = 464;
const FPS = 9, TALL = 2.08;         // from FOOT to TOP, of a diable's width (world.ds): the old size with the legs cut
// the belt counter straight on the belly's iron (no plate, owner 8 Dec 2026): the label's middle and height, the old plate's.
// 10 below the belly's middle because Baloo's digits sit high in their 'middle' baseline
const BELLY = { y: 595, h: 296 };
const REACH = 0.14, LAG = 0.06, END = 0.48; // s: the tongue's head reaches her tip; its tail comes that much later; the flash ends
const ARC = 1.3;                           // how high the leap goes over the straight line, of world.ds

// root on the left, point on the right, a lick upwards on the way
function tongueTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 48;
  const x = c.getContext('2d');
  const lick = (k, fill) => {
    const y = (v) => 28 + v * k;
    x.beginPath(); x.moveTo(3, y(0));
    x.bezierCurveTo(8, y(-22), 36, y(-12), 62, y(-16));
    x.bezierCurveTo(88, y(-19), 104, y(-4), 126, 28);
    x.bezierCurveTo(96, y(2), 80, y(-5), 58, y(3));
    x.bezierCurveTo(34, y(12), 8, y(18), 3, y(0));
    x.fillStyle = fill; x.fill();
  };
  lick(1, '#ff8a1e'); x.lineWidth = 2.5; x.strokeStyle = '#7a1508'; x.stroke(); lick(0.5, '#ffd23a');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const unitOf = (world) => (TALL * world.ds) / (FOOT - TOP);
// phone (portrait): the owner's placement, its middle at that fraction of the layout's width and its feet just above the
// waiting slots (7 Dec 2026). Landscape (desktop, tablet): its belly plate where the left and bottom runs of cobbles meet,
// centred on both (8 Dec 2026)
const SCREEN_X = 0.082, BY = 0.32; // of the layout's width from its left edge; feet over the slots, of a diable's width
const feet = (world, out) => innerWidth > innerHeight
  ? out.set(world.xL, 0, beltAt(world, 0).z + (FOOT - BELLY.y) * unitOf(world) * ROW)
  : out.set(((SCREEN_X - 0.5) * world.ds) / REF.diable, 0, world.slotZ - (world.slotH / 2 + (0.03 + BY) * world.ds) * ROW);

// the belt counter's box, centred on the plate on its belly (counter.js; the label is twice as wide as tall)
export function braserBelly(world) {
  const at = feet(world, new THREE.Vector3()), unit = unitOf(world);
  return { x: at.x, z: at.z - (FOOT - BELLY.y) * unit * ROW, w: 2 * BELLY.h * unit, h: BELLY.h * unit };
}

export function createBraser() {
  const map = new THREE.TextureLoader().load(new URL('/jocs/pixel-fire/sprites/braser.webp', location.href).href);
  map.colorSpace = THREE.SRGBColorSpace; map.repeat.x = 1 / FRAMES; map.anisotropy = 4;
  const sprite = (opts, order) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...opts }));
    s.renderOrder = order;
    return s;
  };
  const light = { map: glowTex, blending: THREE.AdditiveBlending, depthTest: false };
  // basket: drawn before the diables with no depth test, so a boarding diable always stays in front of its flame
  const basket = sprite({ map, depthTest: false }, -1), glow = sprite(light, -2), tongue = sprite({ map: tongueTexture(), depthTest: false }, 8), flash = sprite(light, 9);
  basket.center.set((CX - CELL.x) / CELL.w, (CELL.y + CELL.h - FOOT) / CELL.h);
  tongue.center.set(0, 0.42); // the texture's root and point sit just below its middle
  tongue.visible = flash.visible = false;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const mouth = new THREE.Vector3(), over = new THREE.Vector3(), tip = new THREE.Vector3(), head = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  // the leap from the fire to her tip, k from 0 to 1: a quadratic curve through `over`, above them both
  const along = (out, k) => {
    k = Math.min(1, Math.max(0, k));
    return out.copy(mouth).multiplyScalar((1 - k) * (1 - k)).addScaledVector(over, 2 * k * (1 - k)).addScaledVector(tip, k * k);
  };
  let t = 0, f = END, target;
  return {
    light(a) { target = a; f = 0; },
    step(dt, { world, level }, camera) {
      if (basket.parent !== level) { level.add(glow, basket, tongue, flash); target = null; f = END; }
      basket.visible = glow.visible = !document.documentElement.classList.contains('fons');
      const unit = unitOf(world);
      feet(world, basket.position);
      basket.scale.set(CELL.w * unit, CELL.h * unit, 1);
      up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      mouth.copy(basket.position).addScaledVector(up, (FOOT - MOUTH) * unit);
      t += dt; f += dt;
      if (!still.matches) map.offset.x = (Math.floor(t * FPS) % FRAMES) / FRAMES;
      glow.position.copy(basket.position).addScaledVector(up, (FOOT - 120) * unit);
      glow.scale.setScalar(world.ds * (3.2 + 0.1 * Math.sin(t * 7) * Math.sin(t * 4.3)));
      glow.material.opacity = 0.6 + 0.08 * Math.sin(t * 11) * Math.sin(t * 6.1);

      const on = f < END && (target?.state === 'belt' || target?.state === 'burning');
      tongue.visible = on && f < REACH + LAG; flash.visible = on && f >= REACH;
      if (!on) return;
      target.sp.tip.getWorldPosition(tip); // the scene's own space: the level group is never moved
      // one short tongue, stretched from its tail to its head, leaping to her tip, which keeps moving: a straight one all
      // the way read as a slash across the diables
      over.lerpVectors(mouth, tip, 0.5).addScaledVector(up, ARC * world.ds);
      along(tongue.position, (f - LAG) / REACH);
      along(head, f / REACH).sub(tongue.position);
      right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      const dx = head.dot(right), dy = head.dot(up), len = Math.sqrt(dx * dx + dy * dy);
      tongue.material.rotation = Math.atan2(dy, dx);
      tongue.scale.set(Math.max(0.01, len), world.ds * 0.55, 1);
      const k = Math.max(0, (f - REACH) / (END - REACH));
      flash.position.copy(tip);
      flash.scale.setScalar(world.ds * (0.8 + 0.9 * Math.sin(Math.PI * Math.min(1, k * 1.4))));
      flash.material.opacity = 1 - k * k;
    },
  };
}
