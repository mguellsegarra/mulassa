// Egg boxes (a capsa d'ous; the rules are sim.js's: each egg is a big pixel of its own colour, the box only a look): the egg's
// shape and the cardboard tray under a box's eggs. hazards.js builds and places them.
import * as THREE from 'three';

export const SHELL_HEX = '#f6efe0';

// An egg that fills the cells of `base` (a block's geometry over the same cells), narrower at the top; `grow` swells it for the outline.
export function eggGeo(base, grow = 0) {
  base.computeBoundingBox();
  const size = base.boundingBox.getSize(new THREE.Vector3()), g = new THREE.SphereGeometry(0.5, 28, 20), pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const taper = 1 - 0.16 * (pos.getY(i) + 0.5); // 1 at the blunt end, 0.84 at the tip
    pos.setXYZ(i, pos.getX(i) * (size.x * 0.94 * taper + 2 * grow), pos.getY(i) * (size.y * 1.05 + 2 * grow), pos.getZ(i) * (size.z * 0.94 * taper + 2 * grow));
  }
  g.computeVertexNormals();
  return g.translate(0, -size.y * 0.52, 0);
}

// Damage: black cracks instead of a number. Each stage adds these branches (0–100 across the egg as seen) to the ones before.
const CRACKS = [
  [[50, 22, 46, 36, 53, 46, 48, 58], [53, 46, 66, 42, 71, 49]],
  [[48, 58, 36, 64, 33, 77, 25, 84], [48, 58, 58, 69, 55, 82], [46, 36, 33, 31, 30, 21]],
  [[71, 49, 84, 45, 96, 53], [58, 69, 73, 73, 84, 85], [36, 64, 20, 58, 5, 63], [50, 22, 57, 13, 54, 2], [66, 42, 69, 28, 83, 21]],
  [[33, 31, 17, 38, 6, 33], [17, 38, 20, 58], [55, 82, 41, 87, 40, 99], [55, 82, 67, 97], [57, 13, 69, 28], [84, 45, 83, 21, 91, 14],
    [73, 73, 84, 59, 84, 45], [30, 21, 41, 10, 57, 13], [33, 77, 16, 74, 5, 63]],
];
const crackTex = [];
// The shell at `stage` (0 whole … 4 covered): white with its cracks, multiplied over the egg's colour; drawn once, shared by every egg.
export function crackMap(stage) {
  if (crackTex[stage]) return crackTex[stage];
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
  x.scale(2.56, 2.56); x.strokeStyle = '#000'; x.lineCap = 'round'; x.lineJoin = 'miter';
  CRACKS.slice(0, stage).forEach((lines, s) => lines.forEach((p) => {
    x.lineWidth = 3.4 + 0.7 * (stage - 1 - s); // the older cracks have opened wider
    x.beginPath(); x.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
    x.stroke();
  }));
  return (crackTex[stage] = new THREE.CanvasTexture(c));
}
export const crackStage = (hp, full) => Math.ceil((1 - hp / full) * CRACKS.length);

// Lays the cracks flat as the camera sees the egg (`sight`, towards it): the sphere's own UVs would pinch them at the top.
export function faceUV(g, sight) {
  const pos = g.attributes.position, uv = g.attributes.uv, up = new THREE.Vector3(0, sight.z, -sight.y), p = new THREE.Vector3();
  const at = Array.from({ length: pos.count }, (_, i) => { p.fromBufferAttribute(pos, i); return [p.x, p.dot(up)]; });
  const [u, v] = [0, 1].map((k) => { const all = at.map((q) => q[k]), min = Math.min(...all); return [min, Math.max(...all) - min]; });
  at.forEach(([x, y], i) => uv.setXY(i, (x - u[0]) / u[1], (y - v[0]) / v[1]));
  return g;
}

// The tray: a low cardboard block over the box's cells (w × h), its dark outline beside it.
export function buildTray({ box, blockShape, blockMat, outline, hullBack }) {
  const g = new THREE.Group(), flat = (grow) => blockShape(grow, box.w, box.h).scale(1, 0.5, 1);
  const hull = new THREE.Mesh(flat(outline), new THREE.MeshBasicMaterial({ color: '#120806', side: THREE.BackSide, toneMapped: false }));
  hull.position.copy(hullBack);
  g.add(hull, new THREE.Mesh(flat(0), blockMat('#a9793f')));
  return g;
}
