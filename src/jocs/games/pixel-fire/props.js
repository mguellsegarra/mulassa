// Mulassa Pixel Fire — a crowd barrier in Valls's colours on each side of the square under the waiting slots (owner's
// pick, 7 Dec 2026; the cart, extinguisher and timbals were tried and dropped). Scenery only, no taps.
// Art: tools/dev/pixel-fire-props/build.py.
import * as THREE from 'three';
import { ROW, REF } from './stage.js';

const W = 2, R = 116 / 192; // width in diable widths (world.ds); the art's height over width
const REACH = 0.75; // how far a queued diable and her maça reach from her column's middle, of world.ds
const MIN = 0.7;    // a barrier that would have to shrink below this is hidden: smaller it is no longer at the diables' scale
const EDGE = 0.1;   // margin to the screen's side, of world.ds
const SPREAD = 0.58; // on wide screens they stay this far from the middle at most, of the layout's width
const LIFT = 3.2;   // feet above the screen's bottom, of world.ds

export function createProps() {
  const map = new THREE.TextureLoader().load(new URL('/jocs/pixel-fire/sprites/prop-tanca.webp', location.href).href);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  // drawn first, with no depth test, so diables, the braser's tongue and the counter always stay in front
  const mat = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  const sides = [-1, 1].map((side) => { const s = new THREE.Sprite(mat); s.center.set(0.5, 0); s.renderOrder = -4; s.userData.side = side; return s; });

  // a new level with `n` queues: each barrier stands between the outermost queue and the screen's side, or is not shown
  function mount(level, world, n) {
    if (document.documentElement.classList.contains('fons')) return;
    const { ds, u } = world, h = innerHeight * u;
    const inner = ((n - 1) / 2) * world.pitch + REACH * ds;
    const outer = Math.min((innerWidth * u) / 2, (SPREAD * ds) / REF.diable) - EDGE * ds;
    const w = Math.min(W * ds, outer - inner);
    for (const s of sides) {
      s.visible = w >= MIN * W * ds;
      s.scale.set(w, w * R, 1);
      s.position.set(s.userData.side * (outer - w / 2), 0, (h - LIFT * ds - REF.beltMidY * h) * ROW);
    }
    level.add(...sides);
  }

  return { mount };
}
