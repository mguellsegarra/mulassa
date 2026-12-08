// Rounded 3D voxel blocks, dark hulls, ground shadow and ?visor inspector for Mulassa Pixel Fire.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PALETTE } from './levels.js';
import { bigAt } from './logic.js';
import { buildHazards } from './hazards.js';
import { stockOf } from './pipes.js';

export const BLOCK = { top: 0.72, front: 0.9, radius: 0.17, outline: 0.045, pillow: 0.6, dash: 0.5 };
export const PITCH = 0.943;
// A lost level's shake for placeVoxels, fading over raw 0→1 and exactly back in place at 1.
export const shudder = (raw) => (c, r, p) => {
  if (raw >= 1) return;
  const amp = (1 - raw) * 0.09;
  p.x += Math.sin(raw * 50 + c * 1.7 + r) * amp; p.y += Math.abs(Math.sin(raw * 41 + r * 2.3 + c)) * amp * 0.6;
};
// + 1.5 rows: seen at 45° the blocks' height lifts the drawing, so it sits that much lower to look centred in the belt
export const BOARD_DZ = BLOCK.front - (BLOCK.top + BLOCK.front - 1) / 2 + 1.5;
const SHADOW = { px: 48, pad: 2, dx: -0.55, dz: -0.45, alpha: 0.2 };

export function createBlocks({ scene, camElev }) {
  const sinE = Math.sin(camElev), cosE = Math.cos(camElev);
  const blockDepth = BLOCK.top / sinE, blockHeight = BLOCK.front / cosE;
  const row = 1 / sinE;
  const sight = new THREE.Vector3(0, sinE, cosE);
  const blockLift = sight.clone().multiplyScalar(1.3);
  const hullBack = sight.clone().multiplyScalar(-0.3);

  // w × h cells: a big pixel is the same block stretched over its cells, with the pillow shading per cell width
  function blockShape(grow, w = 1, h = 1) {
    const k = Math.SQRT1_2, sy = k / cosE, sz = k / sinE;
    const g = new RoundedBoxGeometry(w + 2 * grow, blockHeight / sy + 2 * grow, (blockDepth + (h - 1) * PITCH * row) / sz + 2 * grow, 4, BLOCK.radius + grow);
    g.scale(1, sy, sz).translate(0, -blockHeight / 2, 0);
    const pos = g.attributes.position, nor = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(nor, i);
      v.x += BLOCK.pillow * ((pos.getX(i) / w) * 2 + BLOCK.dash);
      nor.setXYZ(i, ...v.normalize().toArray());
    }
    return g;
  }

  let blockGeoCache, blockHullCache;
  const blockGeo = () => (blockGeoCache ||= blockShape(0));
  const blockHull = () => (blockHullCache ||= blockShape(BLOCK.outline));
  const blockHullMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, toneMapped: false });
  const blockMatCache = {};
  const blockMat = (hex) => (blockMatCache[hex] ||= new THREE.MeshPhysicalMaterial({
    color: hex, roughness: 0.2, ior: 2.333, envMap: scene.environment, envMapIntensity: 0.06, toneMapped: false,
  }));

  const rowAt = (world, r) => (r - (world.H - 1) / 2) * PITCH + (world.H - 1) / 2;
  const blockPos = (world, c, r, out = new THREE.Vector3()) => out.set(
    c - (world.W - 1) / 2,
    0.14 + blockHeight,
    (rowAt(world, r) - (world.H - 1) / 2 + BOARD_DZ - 0.5 + BLOCK.top / 2) * row,
  ).add(blockLift);

  // The flat drawings lying on the blocks (hazards.js): at(c, r, lift) is the point `lift` above the blocks' tops that shows
  // centred on cell (c, r), fractions too; geo(w, h) is a flat quad that shows exactly w × h cells there.
  const deck = {
    at(c, r, lift, out = new THREE.Vector3()) {
      blockPos(world0, c, r, out);
      out.y += lift; out.z += ((PITCH - BLOCK.top) / 2 + lift * cosE) / sinE;
      return out;
    },
    geo: (w, h) => new THREE.PlaneGeometry(w, h * PITCH * row).rotateX(-Math.PI / 2),
    pitch: PITCH,
  };
  let world0 = null; // the board deck.at reads, set by buildVoxels

  let shadowCanvas, shadowTex;
  function drawBlockShadow(board, world) {
    const x = shadowCanvas.getContext('2d'), { px, pad, dx, dz } = SHADOW, rho = 0.2, len = Math.hypot(dx, dz), nx = -dz / len, nz = dx / len;
    x.clearRect(0, 0, shadowCanvas.width, shadowCanvas.height);
    x.fillStyle = '#000';
    x.setTransform(px, 0, 0, px, pad * px, pad * px);
    board.cells.forEach((cellsRow, r) => cellsRow.forEach((ch, c) => {
      if (!ch) return;
      const y0 = rowAt(world, r) - BLOCK.front, y1 = rowAt(world, r) + BLOCK.top;
      const ax = c + 1 - rho + rho * nx, az = y0 + rho + rho * nz, bx = c + rho - rho * nx, bz = y1 - rho - rho * nz;
      x.beginPath(); x.roundRect(c, y0, 1, y1 - y0, rho); x.roundRect(c + dx, y0 + dz, 1, y1 - y0, rho); x.fill();
      x.beginPath(); x.moveTo(ax, az); x.lineTo(ax + dx, az + dz); x.lineTo(bx + dx, bz + dz); x.lineTo(bx, bz); x.fill();
    }));
    x.setTransform(1, 0, 0, 1, 0, 0);
    shadowTex.needsUpdate = true;
  }

  function buildBlockShadow(board, world) {
    const { W, H } = world, w = W + 2 * SHADOW.pad, h = H + 2 * SHADOW.pad, y = -0.1;
    shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = w * SHADOW.px; shadowCanvas.height = h * SHADOW.px;
    shadowTex = new THREE.CanvasTexture(shadowCanvas);
    drawBlockShadow(board, world);
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h * row).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: SHADOW.alpha, depthWrite: false }),
    );
    plane.position.set(0, y, BOARD_DZ * row - ((0.14 - y) * cosE) / sinE);
    plane.renderOrder = -0.8; // before the flat drawings over the board, which write no depth
    return plane;
  }

  async function runBlockViewer({ camera, renderer, particles }) {
    const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
    document.documentElement.classList.add('fons');
    particles.sparks.visible = particles.embers.visible = false;
    const k = Math.SQRT1_2, model = new THREE.Group();
    model.scale.set(1, cosE / k, sinE / k);
    const hullMat = new THREE.MeshBasicMaterial({ color: '#120608', side: THREE.BackSide }), items = [], eye = new THREE.Vector3(), at = new THREE.Vector3();
    hullMat.depthTest = false;
    const put = (hex, x, z) => {
      const b = [new THREE.Mesh(blockHull(), hullMat), new THREE.Mesh(blockGeo(), Object.assign(blockMat(hex).clone(), { depthTest: false }))];
      b.forEach((m) => m.translateX(x).translateZ(z));
      items.push(b); model.add(...b);
    };
    const hexes = [PALETTE.r, PALETTE.y, PALETTE.b, PALETTE.g, PALETTE.w, PALETTE.n];
    hexes.forEach((hex, i) => put(hex, (i - 2.5) * 1.5, 3));
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) put(hexes[(r + c) % 4], c - 1.5, r - 2);
    scene.add(model);
    const fit = () => {
      const a = innerWidth / innerHeight, hh = Math.max(5.5, 5.5 / a);
      camera.left = -hh * a; camera.right = hh * a; camera.top = hh; camera.bottom = -hh;
      camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
    };
    fit(); addEventListener('resize', fit);
    camera.position.set(0, 300, 300);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, -0.6, 0);
    renderer.setAnimationLoop(() => {
      controls.update();
      camera.getWorldDirection(eye);
      items.map((b) => [b, b[1].getWorldPosition(at).dot(eye)]).sort((p, q) => q[1] - p[1]).forEach(([b], i) => {
        b[0].renderOrder = 2 * i; b[1].renderOrder = 2 * i + 1;
      });
      renderer.render(scene, camera);
    });
  }

  // The board's blocks: one instanced mesh per colour and their dark hulls; index[r * W + c] = [mesh, instance, hull].
  function buildVoxels(board, world, pal) {
    world0 = world;
    const solo = (c, r) => bigAt(board, c, r) < 0; // a big pixel's cells are one mesh of its own (hazards.js)
    const voxels = new THREE.Group(), index = [];
    const byColor = {}, tint = new THREE.Color(), m4 = new THREE.Matrix4(), p = new THREE.Vector3();
    board.cells.forEach((cellsRow, r) => cellsRow.forEach((ch, c) => { if (ch && solo(c, r)) byColor[ch] = (byColor[ch] || 0) + 1; }));
    const solos = Object.values(byColor).reduce((a, n) => a + n, 0);
    const edge = new THREE.InstancedMesh(blockHull(), blockHullMat, solos + stockOf(board.pipes)); // room for the pixels the pipes will put back
    edge.count = solos;
    for (const ch in byColor) { const m = new THREE.InstancedMesh(blockGeo(), blockMat(pal[ch]), byColor[ch]); byColor[ch] = m; m.count = 0; voxels.add(m); }
    let n = 0;
    board.cells.forEach((cellsRow, r) => cellsRow.forEach((ch, c) => {
      if (!ch || !solo(c, r)) return;
      const m = byColor[ch], idx = m.count++;
      index[r * board.W + c] = [m, idx, n];
      m4.makeTranslation(blockPos(world, c, r, p));
      m.setMatrixAt(idx, m4);
      m.setColorAt(idx, tint.setScalar(0.93 + 0.07 * Math.random()));
      edge.setMatrixAt(n, m4.setPosition(p.add(hullBack)));
      tint.set(pal[ch]).multiplyScalar(0.06);
      if (tint.r > tint.g) tint.g *= 0.4;
      edge.setColorAt(n, tint);
      n++;
    }));
    index.hz = buildHazards({ board, world, pal, blockPos, drawShadow: drawBlockShadow, blockShape, blockMat, hullBack, sight, outline: BLOCK.outline, index, edge, deck });
    voxels.add(index.hz.group);
    return { voxels, edge, index };
  }
  // Puts every block still on the board at its place moved by offset(c, r, pos): the entry drop, the losing shudder.
  const placeM = new THREE.Matrix4(), placeP = new THREE.Vector3();
  function placeVoxels({ voxels, edge, index }, board, world, offset) {
    for (let r = 0; r < board.H; r++) for (let c = 0; c < board.W; c++) {
      const v = index[r * board.W + c];
      if (!v || !board.cells[r][c]) continue;
      offset(c, r, blockPos(world, c, r, placeP));
      placeM.makeTranslation(placeP.x, placeP.y, placeP.z);
      v[0].setMatrixAt(v[1], placeM);
      edge.setMatrixAt(v[2], placeM.setPosition(placeP.add(hullBack)));
    }
    voxels.children.forEach((m) => m.isInstancedMesh && (m.instanceMatrix.needsUpdate = true));
    edge.instanceMatrix.needsUpdate = true;
    index.hz.place(board, offset); // the big pixels and the rest of the board's mechanics follow the same entry drop and shudder
  }

  return { blockHeight, sight, hullBack, blockGeo, blockHull, blockHullMat, blockMat, blockPos, drawBlockShadow, buildBlockShadow, buildVoxels, placeVoxels, runBlockViewer };
}
