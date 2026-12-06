// Mulassa Pixel Fire — 3D board, belt simulation, input and level lifecycle.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LEVELS, PALETTE } from './levels.js';
import { createBoard, firstVoxel, buildQueues } from './logic.js';
import { loadDiableSprite } from './sprite.js';
import { createNight } from './night.js';
import { createParticles } from './particles.js';
import { BLOCK, PITCH, BOARD_DZ, createBlocks } from './blocks.js';
import { createPaving } from './paving.js';
import { createShots } from './shots.js';
import { ease, createTweens } from './tweens.js';
import { t } from './i18n.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.classList.add('board-canvas');
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0c0f22');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000);
const CAM_ELEV = THREE.MathUtils.degToRad(45);
const SIN_E = Math.sin(CAM_ELEV), COS_E = Math.cos(CAM_ELEV), ROW = 1 / SIN_E;
const REF = {
  aspect: 1440 / 3040, beltHalfW: 0.431, beltHalfH: 0.2354, beltMidY: 0.3496, corner: 0.08, track: 0.102,
  board: 0.658, slotY: 0.7075, slot: 0.151, pitch: 0.171, queueY: 0.779, queueStep: 0.079, diable: 0.11,
  speed: 0.667, shot: 2.9, countX: 0.102, countY: 0.633,
};
scene.add(new THREE.HemisphereLight('#ffffff', '#ff6a10', 1.2));
const sun = new THREE.DirectionalLight('#ffffff', 1.4);
sun.position.set(0, 8, 5.5);
scene.add(sun);

const BODY_Y = 0;
const terra = { ground: '#5a5049', band: '#8f8983', mortar: '#3f3833', inset: '#4a413b' };
const onlyRing = new URLSearchParams(location.search).has('fons');
document.documentElement.classList.toggle('fons', onlyRing);
scene.background.set(terra.ground);

const groundCol = new THREE.Color(terra.ground);
const hintEl = document.getElementById('hint');
const beltEl = document.getElementById('belt');
const { tween, step: stepTweens, clear: clearTweens } = createTweens();

const makeSprite = new URLSearchParams(location.search).has('sprites') ? await loadDiableSprite(new URL('/jocs/pixel-fire/sprites/', location.href)) : null;
if (makeSprite) { renderer.toneMapping = THREE.LinearToneMapping; renderer.toneMappingExposure = 0.45; scene.background.multiplyScalar(0.45); }
const night = makeSprite && createNight();

const particles = createParticles(scene);
const blocks = createBlocks({ scene, camElev: CAM_ELEV, makeSprite });
const paving = createPaving({ terra, sinE: SIN_E, row: ROW, night, makeSprite });
const labels = new Set();
document.fonts?.load("800 62px 'Baloo 2'").then(() => labels.forEach((l) => l.redraw()));

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpV = new THREE.Vector3(), tmpC = new THREE.Color();
const SIDES = ['bottom', '', 'right', '', 'top', '', 'left', ''];
const beltRect = () => ({ cx: (world.xL + world.xR) / 2, cz: ((world.zT + world.zB) / 2) * SIN_E, hx: (world.xR - world.xL) / 2, hz: ((world.zB - world.zT) / 2) * SIN_E, R: world.corner });
const colX = (c) => (c - (L.cols - 1) / 2) * world.pitch;
const slotX = (k) => (k - (L.wait - 1) / 2) * world.pitch;

let L, li, board, world, beltCount, voxels, voxelEdge, voxelShadow, voxelIndex, cols, belt, waiting, all, level, over;
let paused = false, seenWait = false;
export function setPaused(v) { paused = !!v; }
export const boardCanvas = renderer.domElement;
const shots = createShots({
  blocks, cosE: COS_E, tween, ease, updateHud, onWin: win,
  getState: () => ({ board, world, voxelIndex, voxelEdge, belt, level, over }),
});

function clearLevel() {
  if (level) scene.remove(level);
  level = new THREE.Group();
  scene.add(level);
  clearTweens();
  particles.clear();
  labels.clear();
}

function start(i) {
  li = i; L = LEVELS[i]; clearLevel(); over = false;
  document.getElementById('over').hidden = true;
  document.getElementById('title').textContent = `${t(`level.${L.id}.name`)} · ${i + 1}/${LEVELS.length}`;
  hintEl.textContent = t(`level.${L.id}.hint`);
  board = createBoard(L.art);
  const { W, H } = board, h = innerHeight, w = Math.min(innerWidth, h * REF.aspect);
  const u = Math.max(W, H) / (REF.board * w);
  const dz = (fy) => ((fy - REF.beltMidY) * h * u) / SIN_E;
  const hx = REF.beltHalfW * w * u, hz = (REF.beltHalfH * h * u) / SIN_E, pitch = REF.pitch * w * u;
  const ds = REF.diable * w * u, sc = ds / 1.3;
  world = {
    W, H, sc, ds, u, pitch, aimZ: dz(0.5), slot: REF.slot * w * u, bw: 0.95 * sc, corner: REF.corner * w * u,
    track: REF.track * w * u, xL: -hx, xR: hx, zT: -hz, zB: hz, waitZ: dz(REF.slotY),
    colZ: dz(REF.queueY + (makeSprite ? 0.05 : 0)), colStep: (REF.queueStep * h * u) / SIN_E,
  };
  world.rr = paving.roundRect(beltRect());
  world.per = world.rr.per - (Math.PI / 2) * world.corner;
  world.speed = REF.speed * w * u;
  world.shot = REF.shot * w * u;

  voxels = new THREE.Group();
  voxelEdge = new THREE.InstancedMesh(blocks.blockHull(), blocks.blockHullMat, board.left);
  voxelIndex = [];
  const byColor = {}, tint = new THREE.Color();
  board.cells.forEach((row) => row.forEach((ch) => { if (ch) byColor[ch] = (byColor[ch] || 0) + 1; }));
  for (const ch in byColor) { const m = new THREE.InstancedMesh(blocks.blockGeo(), blocks.blockMat(PALETTE[ch]), byColor[ch]); byColor[ch] = m; m.count = 0; voxels.add(m); }
  let n = 0;
  board.cells.forEach((row, r) => row.forEach((ch, c) => {
    if (!ch) return;
    const m = byColor[ch], idx = m.count++;
    voxelIndex[r * W + c] = [m, idx, n];
    tmpM.makeTranslation(blocks.blockPos(world, c, r, tmpV));
    m.setMatrixAt(idx, tmpM);
    m.setColorAt(idx, tint.setScalar(0.93 + 0.07 * Math.random()));
    voxelEdge.setMatrixAt(n, tmpM.setPosition(tmpV.add(blocks.hullBack)));
    tint.set(PALETTE[ch]).multiplyScalar(0.06);
    if (tint.r > tint.g) tint.g *= 0.4;
    voxelEdge.setColorAt(n, tint);
    n++;
  }));
  voxelShadow = blocks.buildBlockShadow(board, world);
  level.add(voxels, voxelEdge, voxelShadow, paving.rotllanaMesh(world, world.track, beltRect(), paving.trackTex()));
  if (night) { const b = beltRect(); night.level(level, { x: b.cx, z: b.cz * ROW, size: 16 * b.hx, slab: 1.35 * sc, y: -0.125 }); }
  const len = 0.09 * w * u, end = world.rr.at(world.per);
  const ramp = new THREE.Mesh(new THREE.PlaneGeometry(world.track * 0.7, len * ROW).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: paving.rampTex(), transparent: true }));
  ramp.position.set(end[0], -0.12 + 0.03 * sc + 0.01, end[1] - (len * ROW) / 2);
  level.add(ramp);

  beltCount = paving.makeLabel(); labels.add(beltCount);
  beltCount.sprite.scale.set(0.15 * w * u, 0.075 * w * u, 1);
  beltCount.sprite.position.set((REF.countX - 0.5) * w * u, 0, dz(REF.countY));
  if (!onlyRing) level.add(beltCount.sprite);
  if (!onlyRing) for (let k = 0; k < L.wait; k++) {
    const b = 0.2 * sc, hs = world.slot / 2 - b / 2, at = { cx: slotX(k), cz: world.waitZ * SIN_E, hx: hs, hz: hs, R: 0.3 * sc };
    const insetGeo = new THREE.PlaneGeometry(2 * hs - 0.06 * sc, (2 * hs - 0.06 * sc) * ROW).rotateX(-Math.PI / 2);
    const insetMat = new THREE.MeshBasicMaterial({ color: night ? '#0b0a0f' : terra.inset, toneMapped: !night });
    const inset = new THREE.Mesh(insetGeo, insetMat);
    level.add(inset.translateX(at.cx).translateY(-0.118).translateZ(world.waitZ), paving.rotllanaMesh(world, b, at));
  }
  all = [];
  cols = buildQueues(board, L).map((col, c) => col.map((d) => makeActor(d, c)));
  cols.forEach((col, c) => col.forEach((a, j) => placeInColumn(a, c, j, true)));
  belt = []; waiting = [];
  if (onlyRing) { voxels.visible = voxelEdge.visible = voxelShadow.visible = false; for (const a of all) a.g.visible = false; }
  fitCamera(); updateHud();
}

function beltAt(s) { const [x, z, k, u] = world.rr.at(s); return { x, z, side: SIDES[k], rot: Math.PI + (k % 2 ? (k - 1) / 2 + u : k / 2) * (Math.PI / 2) }; }
function laneOf(p) {
  if (!p.side) return -1;
  const lane = p.side === 'bottom' || p.side === 'top' ? Math.round(p.x + (world.W - 1) / 2) : Math.round((p.z / ROW - (BOARD_DZ - BLOCK.front)) / PITCH + (world.H - 1) / 2);
  const max = p.side === 'bottom' || p.side === 'top' ? world.W : world.H;
  return lane >= 0 && lane < max ? lane : -1;
}
function makeActor(d, c) {
  const a = { ...d, ...paving.makeDiable(d.color), col: c, state: 'col', s: 0, lane: '', pending: 0, phase: Math.random() * 6 };
  a.g.scale.set(world.ds, world.ds * 0.6, world.ds);
  const label = paving.makeLabel(); labels.add(label); a.label = label; label.draw(a.ammo);
  label.sprite.scale.y /= 0.6; a.g.add(label.sprite); a.hit.userData.actor = a; level.add(a.g); all.push(a);
  return a;
}
function placeInColumn(a, c, j, instant) {
  const to = new THREE.Vector3(colX(c), 0, world.colZ + j * world.colStep);
  a.g.visible = j < 5;
  const hex = j ? '#' + tmpC.set(PALETTE[a.color]).lerp(groundCol, 0.5).getHexString() : PALETTE[a.color];
  a.body.children.forEach((m) => m.isMesh && (m.material = paving.pawnMat(hex)));
  a.sp?.setTint(hex); a.label.draw(a.ammo, j > 0); a.g.rotation.y = 0;
  if (instant) { a.g.position.copy(to); return; }
  const from = a.g.position.clone();
  tween(0.25, (k) => a.g.position.lerpVectors(from, to, k), ease.back);
}
function fitCamera() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.top = (h / 2) * world.u; camera.bottom = -camera.top; camera.right = (w / 2) * world.u; camera.left = -camera.right;
  camera.updateProjectionMatrix();
  const aim = new THREE.Vector3(0, 0, world.aimZ);
  camera.position.copy(aim).addScaledVector(new THREE.Vector3(0, SIN_E, COS_E), 400);
  camera.lookAt(aim); camera.updateMatrixWorld();
}
addEventListener('resize', () => world && start(li));

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (paused || over || !cols) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const targets = [...cols.map((col) => col[0]).filter(Boolean), ...waiting].map((a) => a.hit);
  const hit = ray.intersectObjects(targets, false)[0];
  if (hit) send(hit.object.userData.actor);
});

const entryFree = () => belt.length < L.belt && !belt.some((a) => a.state === 'belt' && a.s < 1.1 * world.sc) && !all.some((a) => a.state === 'jump');
function moveTo(a, to, dur) {
  const from = a.g.position.clone();
  return tween(dur, (k, raw) => {
    a.g.position.lerpVectors(from, to, k);
    a.g.position.y = Math.sin(Math.PI * raw) * 0.5 * world.sc;
  });
}
function nudge(a) {
  const x = a.g.position.x;
  tween(0.3, (k, raw) => (a.g.position.x = x + Math.sin(raw * Math.PI * 4) * 0.12 * (1 - raw)), ease.lin);
  hintEl.textContent = t('board.beltFull', { max: L.belt });
}
async function send(a) {
  if (!entryFree()) { nudge(a); return; }
  if (a.state === 'col') { const col = cols[a.col]; col.shift(); col.forEach((b, j) => placeInColumn(b, a.col, j)); }
  else if (a.state === 'wait') { waiting.splice(waiting.indexOf(a), 1); waiting.forEach((b, k) => moveTo(b, new THREE.Vector3(slotX(k), 0, world.waitZ), 0.25)); }
  else return;
  a.state = 'jump'; belt.push(a); updateHud();
  const from = a.g.position.clone(), p0 = beltAt(0), to = new THREE.Vector3(p0.x, 0, p0.z), r0 = a.g.rotation.y;
  await tween(0.2, (k, raw) => {
    a.g.position.lerpVectors(from, to, k); a.g.position.y = Math.sin(Math.PI * raw) * 0.5 * world.sc;
    a.g.rotation.y = r0 + (Math.PI - r0) * k; a.body.scale.set(1 - 0.15 * Math.sin(Math.PI * raw), 1 + 0.2 * Math.sin(Math.PI * raw), 1);
  });
  a.state = 'belt'; a.s = 0; a.lane = '';
}

const tipWorld = new THREE.Vector3();

function stepBelt(dt, time) {
  for (const a of belt.slice()) {
    if (a.state !== 'belt') continue;
    a.s += world.speed * dt;
    if (a.s >= world.per && a.pending === 0) { leaveBelt(a); continue; }
    const p = beltAt(Math.min(a.s, world.per - 0.001));
    a.g.position.set(p.x, 0, p.z); a.g.rotation.y = p.rot;
    a.legL.rotation.x = Math.sin(time * 11 + a.phase) * 0.6; a.legR.rotation.x = -a.legL.rotation.x;
    const lane = laneOf(p), key = p.side + lane;
    if (lane >= 0 && key !== a.lane && a.ammo > 0) {
      a.lane = key;
      const v = firstVoxel(board, p.side, lane);
      if (v && board.cells[v[1]][v[0]] === a.color) shots.shoot(a, v, p.side);
    }
    if (Math.random() < dt * 8) { a.tip.getWorldPosition(tipWorld); particles.spark(tipWorld, new THREE.Vector3((Math.random() - 0.5) * 1.5, 1.5, (Math.random() - 0.5) * 1.5), 0.35, 0.8); }
  }
}
async function leaveBelt(a) {
  belt.splice(belt.indexOf(a), 1);
  if (waiting.length >= L.wait) { a.state = 'wait'; lose(); return; }
  a.state = 'toWait'; waiting.push(a); updateHud(); a.legL.rotation.x = a.legR.rotation.x = 0;
  await moveTo(a, new THREE.Vector3(slotX(waiting.indexOf(a)), 0, world.waitZ), 0.2);
  a.g.rotation.y = 0; if (a.state === 'toWait') a.state = 'wait';
  if (!seenWait && li === 0) { seenWait = true; hintEl.textContent = t('board.waitHint'); }
}
function updateHud() { beltEl.textContent = t('board.belt', { n: belt.length, max: L.belt }); beltCount.draw(`${L.belt - belt.length}/${L.belt}`); }
function win() {
  over = true;
  for (let k = 0; k < 6; k++) setTimeout(() => particles.burstSparks(new THREE.Vector3((Math.random() - 0.5) * world.W, 2 + Math.random() * 2, (Math.random() - 0.5) * world.H), 60, 7), k * 160);
  setTimeout(() => showOver(true), 800);
}
function lose() { over = true; setTimeout(() => showOver(false), 700); }
function showOver(won) {
  const last = li === LEVELS.length - 1, btn = document.getElementById('overBtn');
  document.getElementById('overTitle').textContent = won ? t('board.won', { name: t(`level.${L.id}.name`) }) : t('board.lost');
  btn.textContent = won ? (last ? t('board.restart') : t('board.next')) : t('board.retry');
  btn.onclick = () => start(won ? (last ? 0 : li + 1) : li);
  document.getElementById('over').hidden = false;
}
document.getElementById('restart').onclick = () => start(li);

let last = performance.now(), time = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (paused) { requestAnimationFrame(frame); return; }
  time += dt; stepTweens(dt); if (!over) stepBelt(dt, time); particles.step(dt);
  for (const a of all) {
    if (a.state === 'col' || a.state === 'wait') {
      const front = a.state === 'wait' || cols[a.col][0] === a;
      a.body.position.y = BODY_Y + (front ? Math.abs(Math.sin(time * 4 + a.phase)) * 0.06 : 0);
      a.body.scale.set(1, 1 + Math.sin(time * 2 + a.phase) * 0.02, 1);
      a.label.sprite.visible = true;
    }
    a.sp?.follow(a.g, a.body, -a.arm.rotation.x, a.state === 'jump' ? 'jump' : ['belt', 'burning'].includes(a.state) ? 'belt' : a.state === 'toWait' ? 'walk' : 'stand', dt, camera, 0.2);
    a.sp?.umbrella(['belt', 'burning'].includes(a.state));
    if (a.sp) {
      a.sp.root.updateMatrixWorld(true);
      a.g.updateMatrixWorld(true);
      const side = a.sp.tip.position.x > 0 ? -1 : 1;
      a.g.worldToLocal(a.sp.root.localToWorld(a.label.sprite.position.set(side * 0.6, 0.8, 0)));
    }
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

if (new URLSearchParams(location.search).has('visor')) blocks.runBlockViewer({ camera, renderer, particles });
else { start(Math.min(+(new URLSearchParams(location.search).get('l') ?? 0), LEVELS.length - 1)); requestAnimationFrame(frame); }
window.__flow = { get board() { return board; }, get level() { return level; }, get cols() { return cols; }, get waiting() { return waiting; }, get belt() { return belt; }, send, camera };
