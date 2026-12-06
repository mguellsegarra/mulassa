// Rounded 3D voxel blocks, dark hulls, ground shadow and ?visor inspector for Mulassa Pixel Fire.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PALETTE } from './levels.js';

export const BLOCK = { top: 0.72, front: 0.9, radius: 0.17, outline: 0.045, pillow: 0.6, dash: 0.5 };
export const PITCH = 0.943;
export const BOARD_DZ = BLOCK.front - (BLOCK.top + BLOCK.front - 1) / 2;
const SHADOW = { px: 48, pad: 2, dx: -0.55, dz: -0.45, alpha: 0.2 };

export function createBlocks({ scene, camElev, makeSprite }) {
  const sinE = Math.sin(camElev), cosE = Math.cos(camElev);
  const blockDepth = BLOCK.top / sinE, blockHeight = BLOCK.front / cosE;
  const row = 1 / sinE;
  const sight = new THREE.Vector3(0, sinE, cosE);
  const blockLift = sight.clone().multiplyScalar(1.3);
  const hullBack = sight.clone().multiplyScalar(-0.3);

  function blockShape(grow) {
    const k = Math.SQRT1_2, sy = k / cosE, sz = k / sinE;
    const g = new RoundedBoxGeometry(1 + 2 * grow, blockHeight / sy + 2 * grow, blockDepth / sz + 2 * grow, 4, BLOCK.radius + grow);
    g.scale(1, sy, sz).translate(0, -blockHeight / 2, 0);
    const pos = g.attributes.position, nor = g.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(nor, i);
      v.x += BLOCK.pillow * (pos.getX(i) * 2 + BLOCK.dash);
      nor.setXYZ(i, ...v.normalize().toArray());
    }
    return g;
  }

  let blockGeoCache, blockHullCache;
  const blockGeo = () => (blockGeoCache ||= blockShape(0));
  const blockHull = () => (blockHullCache ||= blockShape(BLOCK.outline));
  const blockHullMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, toneMapped: !makeSprite });
  const blockMatCache = {};
  const blockMat = (hex) => (blockMatCache[hex] ||= new THREE.MeshPhysicalMaterial({
    color: hex, roughness: 0.2, ior: 2.333, envMap: scene.environment, envMapIntensity: 0.06, toneMapped: !makeSprite,
  }));

  const rowAt = (world, r) => (r - (world.H - 1) / 2) * PITCH + (world.H - 1) / 2;
  const blockPos = (world, c, r, out = new THREE.Vector3()) => out.set(
    c - (world.W - 1) / 2,
    0.14 + blockHeight,
    (rowAt(world, r) - (world.H - 1) / 2 + BOARD_DZ - 0.5 + BLOCK.top / 2) * row,
  ).add(blockLift);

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
    plane.renderOrder = 1;
    return plane;
  }

  async function runBlockViewer({ camera, renderer, particles }) {
    const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
    document.documentElement.classList.add('fons');
    particles.debris.visible = particles.sparks.visible = false;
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

  return { blockHeight, sight, hullBack, blockGeo, blockHull, blockHullMat, blockMat, blockPos, drawBlockShadow, buildBlockShadow, runBlockViewer };
}
