// Mulassa Pixel Fire — the waiting slots under the board: a dark rounded square sunk in the felt, with no frame (the
// owner's pick of six, 8 Dec 2026), and its ember glow when only one is left free, as the reference reddens its slots.
import * as THREE from 'three';

const SLOT_EMBER = new THREE.Color('#a3200c');
const S = 256; // the slot's canvas side

function rrect(x) { x.beginPath(); x.roundRect(0.04 * S, 0.04 * S, 0.92 * S, 0.92 * S, 0.22 * S); }
function tex(draw) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// built once: every level shares them
let maps;

export function buildWaitSlots({ level, world, n, x, row }) {
  maps ??= {
    slot: tex((c) => { // dark, shaded from the top edge down, as if sunk
      rrect(c); c.fillStyle = 'rgba(6,6,14,.82)'; c.fill(); c.save(); c.clip();
      const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(0.4, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, S, S); c.restore();
    }),
    mask: tex((c) => { rrect(c); c.fillStyle = '#fff'; c.fill(); }),
  };
  const mats = [], geo = new THREE.PlaneGeometry(world.slot, world.slotH * row).rotateX(-Math.PI / 2);
  for (let k = 0; k < n; k++) {
    // the slot, and over it an ember plane of the same shape for the danger glow
    const base = new THREE.MeshBasicMaterial({ map: maps.slot, transparent: true, depthWrite: false, toneMapped: false });
    const glow = new THREE.MeshBasicMaterial({ map: maps.mask, color: SLOT_EMBER, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    mats.push(glow);
    level.add(new THREE.Mesh(geo, base).translateX(x(k)).translateY(-0.118).translateZ(world.slotZ),
      new THREE.Mesh(geo, glow).translateX(x(k)).translateY(-0.117).translateZ(world.slotZ));
  }
  return mats;
}

// `taken` slots are full; with `danger`, the free ones pulse.
export function glowWaitSlots(mats, taken, danger, time) {
  mats.forEach((m, k) => { m.opacity = danger && k >= taken ? 0.35 + 0.25 * Math.sin(time * 6) : 0; });
}
