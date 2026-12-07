// Mulassa Pixel Fire — the waiting slots under the board: a dark inset in a paved ring each, and their ember glow when
// only one is left free, as the reference reddens its slots' edges.
import * as THREE from 'three';

const SLOT_DARK = '#0b0a0f', SLOT_EMBER = new THREE.Color('#a3200c');

export function buildWaitSlots({ level, world, paving, n, x, row }) {
  const mats = [];
  for (let k = 0; k < n; k++) {
    const b = 0.12 * world.sc, hx = world.slot / 2 - b / 2, hz = world.slotH / 2 - b / 2;
    const at = { cx: x(k), cz: world.slotZ / row, hx, hz, R: 0.3 * world.sc };
    const insetGeo = new THREE.PlaneGeometry(2 * hx - 0.06 * world.sc, (2 * hz - 0.06 * world.sc) * row).rotateX(-Math.PI / 2);
    const insetMat = new THREE.MeshBasicMaterial({ color: SLOT_DARK, toneMapped: false });
    mats.push(insetMat);
    level.add(new THREE.Mesh(insetGeo, insetMat).translateX(at.cx).translateY(-0.118).translateZ(world.slotZ), paving.rotllanaMesh(world, b, at));
  }
  return mats;
}

// `taken` slots are full; with `danger`, the free ones pulse.
export function glowWaitSlots(mats, taken, danger, time) {
  mats.forEach((m, k) => m.color.set(SLOT_DARK).lerp(SLOT_EMBER, danger && k >= taken ? 0.35 + 0.25 * Math.sin(time * 6) : 0));
}
