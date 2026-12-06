// The game's night in a stone square (Neon's look, 6 Dec 2026): a dark floor of large rectangular slabs in running bond.
// The only light is each carretilla's, up on its pole (sprite.js); the owner turned down light pools at the diables' feet,
// a fire glow round the blocks, braziers and any light that changes over the whole square.
import * as THREE from 'three';

// one tile of the floor: rectangular slabs twice as long as deep, each row shifted half a slab (running bond)
function slabTex() {
  const N = 512, rows = 4, h = N / rows, w = 2 * h, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), rnd = seeded(7);
  x.fillStyle = '#0b0b10'; x.fillRect(0, 0, N, N);   // the joints
  for (let r = 0; r < rows; r++) for (let k = -1; k < N / w + 1; k++) {
    const t = 0.92 + rnd() * 0.16;
    x.fillStyle = `rgb(${17 * t | 0},${16 * t | 0},${22 * t | 0})`;
    x.fillRect(k * w + (r % 2) * w / 2 + 3, r * h + 3, w - 6, h - 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export function createNight() {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: slabTex(), toneMapped: false }));
  return {
    // a new level: group to add to; x, z: the drawing's centre; size: the floor's side; slab: a slab's depth;
    // y: under everything else on the ground (the drawing's shadow, the slots' recesses)
    level(group, { x, z, size, slab, y }) {
      floor.scale.set(size, 1, size); floor.position.set(x, y, z);
      floor.material.map.repeat.setScalar(size / (4 * slab));
      group.add(floor);
    },
  };
}
