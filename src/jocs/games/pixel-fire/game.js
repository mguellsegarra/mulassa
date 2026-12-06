// Mulassa Pixel Fire — 3D board, belt simulation, input and level lifecycle.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PALETTE } from './levels.js';
import { ammoMismatch } from './logic.js';
import { createSim, groupFor, send as simSend, step as simStep, stuck, solve } from './sim.js';
import { loadDiableSprite } from './sprite.js';
import { createNight } from './night.js';
import { createParticles } from './particles.js';
import { BLOCK, PITCH, BOARD_DZ, createBlocks } from './blocks.js';
import { createPaving } from './paving.js';
import { createShots } from './shots.js';
import { ease, createTweens } from './tweens.js';
import { t } from './i18n.js';
import { haptic } from '#plassa/haptics.js';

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
// A linked pair's rope: a bar from one to the other while both stand in the queues or the waiting slots.
// shortcut: it joins the first two members only; a link of three or more needs a bar per neighbouring pair.
const linkGeo = new THREE.BoxGeometry(1, 1, 1), linkMat = new THREE.MeshStandardMaterial({ color: '#c9c3b8', roughness: 0.5 });
const EMBER = new THREE.Color('#a3200c');
const HOOD = '#3b2a4d'; // a hooded diable's colour and count stay hidden until it reaches the head of its queue
const terra = { ground: '#5a5049', band: '#8f8983', mortar: '#3f3833' };
const onlyRing = new URLSearchParams(location.search).has('fons');
document.documentElement.classList.toggle('fons', onlyRing);
scene.background.set(terra.ground);

const groundCol = new THREE.Color(terra.ground);
const hintEl = document.getElementById('hint');
const beltEl = document.getElementById('belt');
const { tween, step: stepTweens, clear: clearTweens } = createTweens();

// the night square (approved 6 Dec 2026): sprite diables lit only by their carretilles, on dark slabs
const makeSprite = await loadDiableSprite(new URL('/jocs/pixel-fire/sprites/', location.href));
renderer.toneMapping = THREE.LinearToneMapping; renderer.toneMappingExposure = 0.45; scene.background.multiplyScalar(0.45);
const night = createNight();

const particles = createParticles(scene);
const blocks = createBlocks({ scene, camElev: CAM_ELEV });
const paving = createPaving({ terra, sinE: SIN_E, row: ROW, makeSprite });
const labels = new Set();
document.fonts?.load("800 62px 'Baloo 2'").then(() => labels.forEach((l) => l.redraw()));

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpV = new THREE.Vector3(), tmpC = new THREE.Color();
const SIDES = ['bottom', '', 'right', '', 'top', '', 'left', ''];
const beltRect = () => ({ cx: (world.xL + world.xR) / 2, cz: ((world.zT + world.zB) / 2) * SIN_E, hx: (world.xR - world.xL) / 2, hz: ((world.zB - world.zT) / 2) * SIN_E, R: world.corner });
const colX = (c) => (c - (cols.length - 1) / 2) * world.pitch;
const slotX = (k) => (k - (L.wait - 1) / 2) * world.pitch;

let sim, plan, stationS, tickAcc = 0, tickRate = 1, L, PAL, links = [], slots = [], li, board, world, beltCount, voxels, voxelEdge, voxelShadow, voxelIndex, cols, belt, waiting, all, level, over;
let paused = false, seenWait = false, won = false, entering = false, timeScale = 1, countBase;
export function setPaused(v) { paused = !!v; }
export const boardCanvas = renderer.domElement;
const shots = createShots({
  blocks, particles, cosE: COS_E, tween, ease, updateHud, onWin: win,
  getState: () => ({ board, world, voxelIndex, voxelEdge, belt, level, over, pal: PAL }),
});

function clearLevel() {
  slots = [];
  if (level) scene.remove(level);
  level = new THREE.Group();
  scene.add(level);
  clearTweens();
  particles.clear();
  labels.clear();
}

function start(i) {
  li = i; L = list[i]; PAL = L.palette ?? PALETTE; clearLevel(); over = false; won = false; timeScale = 1;
  document.getElementById('over').hidden = true;
  document.getElementById('over').classList.remove('on');
  // the reference's levels carry their own difficulty ('Very Hard' → veryHard)
  const hard = (L.difficulty ?? '').replace(/ (\w)/, (m, c) => c.toUpperCase()).replace(/^\w/, (c) => c.toLowerCase());
  document.getElementById('title').textContent = [L.name, `${i + 1}/${list.length}`, /hard/i.test(hard) && t(`level.${hard}`)].filter(Boolean).join(' · ');
  const tag = document.getElementById('levelTag');
  tag.hidden = !/hard/i.test(hard); tag.className = hard; tag.textContent = tag.hidden ? '' : t(`level.${hard}`);
  tag.style.animation = 'none'; void tag.offsetWidth; tag.style.animation = ''; // a retry shows it again
  hintEl.textContent = '';
  sim = createSim(L); board = sim.board; tickAcc = 0;
  // ?solve (dev only): the game plays the solver's winning taps by itself, on the ticks the solver made them
  plan = import.meta.env.DEV && new URLSearchParams(location.search).has('solve') ? solve(L).moves?.filter((m) => !m.pass) ?? [] : null;
  const queues = sim.cols, wrong = ammoMismatch(board, queues);
  if (Object.keys(wrong).length) console.warn('pixel-fire: shots ≠ blocks per colour', L.id, wrong); // i18n-ok: dev console warning
  const { W, H } = board, h = innerHeight, w = Math.min(innerWidth, h * REF.aspect);
  const u = Math.max(W, H) / (REF.board * w);
  const dz = (fy) => ((fy - REF.beltMidY) * h * u) / SIN_E;
  const hx = REF.beltHalfW * w * u, hz = (REF.beltHalfH * h * u) / SIN_E, pitch = REF.pitch * w * u;
  const ds = REF.diable * w * u, sc = ds / 1.3;
  world = {
    W, H, sc, ds, u, pitch, aimZ: dz(0.5), slot: REF.slot * w * u, bw: 0.95 * sc, corner: REF.corner * w * u,
    track: REF.track * w * u, xL: -hx, xR: hx, zT: -hz, zB: hz, waitZ: dz(REF.slotY),
    colZ: dz(REF.queueY + 0.05), colStep: (REF.queueStep * h * u) / SIN_E,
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
  for (const ch in byColor) { const m = new THREE.InstancedMesh(blocks.blockGeo(), blocks.blockMat(PAL[ch]), byColor[ch]); byColor[ch] = m; m.count = 0; voxels.add(m); }
  let n = 0;
  board.cells.forEach((row, r) => row.forEach((ch, c) => {
    if (!ch) return;
    const m = byColor[ch], idx = m.count++;
    voxelIndex[r * W + c] = [m, idx, n];
    tmpM.makeTranslation(blocks.blockPos(world, c, r, tmpV));
    m.setMatrixAt(idx, tmpM);
    m.setColorAt(idx, tint.setScalar(0.93 + 0.07 * Math.random()));
    voxelEdge.setMatrixAt(n, tmpM.setPosition(tmpV.add(blocks.hullBack)));
    tint.set(PAL[ch]).multiplyScalar(0.06);
    if (tint.r > tint.g) tint.g *= 0.4;
    voxelEdge.setColorAt(n, tint);
    n++;
  }));
  voxelShadow = blocks.buildBlockShadow(board, world);
  level.add(voxels, voxelEdge, voxelShadow, paving.rotllanaMesh(world, world.track, beltRect(), paving.trackTex()));
  { const b = beltRect(); night.level(level, { x: b.cx, z: b.cz * ROW, size: 16 * b.hx, slab: 1.35 * sc, y: -0.125 }); }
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
    const insetMat = new THREE.MeshBasicMaterial({ color: '#0b0a0f', toneMapped: false });
    const inset = new THREE.Mesh(insetGeo, insetMat);
    slots.push(insetMat);
    level.add(inset.translateX(at.cx).translateY(-0.118).translateZ(world.waitZ), paving.rotllanaMesh(world, b, at));
  }
  all = [];
  // The actors draw the simulator's diables (`d`), which hold the rules' state: ammo, place in the queues, the belt.
  cols = queues.map((col, c) => col.map((d) => Object.assign(makeActor(d, c), { d })));
  links = [...new Set(all.map((a) => a.link).filter((k) => k != null))].map((k) => {
    const bar = new THREE.Mesh(linkGeo, linkMat);
    level.add(bar);
    return { bar, members: all.filter((a) => a.link === k) };
  });
  cols.forEach((col, c) => col.forEach((a, j) => placeInColumn(a, c, j, true)));
  belt = []; waiting = [];
  stationS = stationTable();
  tickRate = (world.speed * sim.lap.length) / world.per; // a lap takes as long as the drawn belt at world.speed
  if (onlyRing) { voxels.visible = voxelEdge.visible = voxelShadow.visible = false; for (const a of all) a.g.visible = false; }
  fitCamera(); updateHud();
  countBase = beltCount.sprite.scale.clone();
  enter();
}

// Level entry: blocks drop in row by row (bottom row first), then the queues hop into place; input waits for it.
async function enter() {
  entering = true;
  const mine = level, DROP = 8, ROWS = board.H;
  voxelShadow.visible = false;
  for (const a of all) a.g.visible = false;
  const place = (k) => {
    for (let r = 0; r < board.H; r++) for (let c = 0; c < board.W; c++) {
      const v = voxelIndex[r * board.W + c];
      if (!v) continue;
      const kk = Math.min(1, Math.max(0, (k * 0.6 - ((ROWS - 1 - r) / ROWS) * 0.35) / 0.25)); // bottom row first so falling rows never cross landed ones; 0.25 s drop
      blocks.blockPos(world, c, r, tmpV);
      tmpV.y += (1 - ease.out(kk)) * DROP;
      tmpM.makeTranslation(tmpV.x, tmpV.y, tmpV.z);
      v[0].setMatrixAt(v[1], tmpM);
      voxelEdge.setMatrixAt(v[2], tmpM.setPosition(tmpV.add(blocks.hullBack)));
    }
    voxels.children.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    voxelEdge.instanceMatrix.needsUpdate = true;
  };
  place(0);
  await tween(0.6, (k, raw) => place(raw), ease.lin);
  if (mine !== level) return;
  voxelShadow.visible = true;
  const hops = [];
  cols.forEach((col, c) => col.forEach((a, j) => {
    if (j >= 5) return;
    hops.push(tween(0.04 * c + 0.06 * j, () => {}).then(() => {
      a.g.visible = true;
      const y = a.g.scale.y / a.g.scale.x;
      return tween(0.25, (k, raw) => { const s = world.ds * Math.max(0.01, k); a.g.scale.set(s, s * y, s); a.g.position.y = Math.sin(Math.PI * raw) * 0.4 * world.sc; }, ease.back);
    }).then(() => { a.g.scale.set(world.ds, world.ds * 0.6, world.ds); a.g.position.y = 0; }));
  }));
  await Promise.all(hops);
  if (mine === level) entering = false;
}
function bumpCount() {
  const full = belt.length === L.belt, base = countBase, s = beltCount.sprite;
  tween(full ? 0.5 : 0.2, (k, raw) => s.scale.copy(base).multiplyScalar(1 + (full ? 0.3 * Math.abs(Math.sin(raw * Math.PI * 2)) : 0.25 * Math.sin(Math.PI * raw))), ease.lin);
}

function beltAt(s) { const [x, z, k, u] = world.rr.at(s); return { x, z, side: SIDES[k], rot: Math.PI + (k % 2 ? (k - 1) / 2 + u : k / 2) * (Math.PI / 2) }; }
function laneOf(p) {
  if (!p.side) return -1;
  const lane = p.side === 'bottom' || p.side === 'top' ? Math.round(p.x + (world.W - 1) / 2) : Math.round((p.z / ROW - (BOARD_DZ - BLOCK.front)) / PITCH + (world.H - 1) / 2);
  const max = p.side === 'bottom' || p.side === 'top' ? world.W : world.H;
  return lane >= 0 && lane < max ? lane : -1;
}
function makeActor(d, c) {
  const a = { ...d, ...paving.makeDiable(PAL[d.color]), col: c, state: 'col', s: 0, lane: '', pending: 0, phase: Math.random() * 6, sq: 0 }; // sq: a decaying squash (+) or stretch (-) the frame loop adds to the body
  a.g.scale.set(world.ds, world.ds * 0.6, world.ds);
  const label = paving.makeLabel(); labels.add(label); a.label = label; label.draw(a.ammo);
  label.sprite.scale.y /= 0.6; a.g.add(label.sprite); a.hit.userData.actor = a; level.add(a.g); all.push(a);
  return a;
}
function placeInColumn(a, c, j, instant) {
  const to = new THREE.Vector3(colX(c), 0, world.colZ + j * world.colStep);
  a.g.visible = j < 5;
  const reveal = !instant && !j && a.hooded; // the hood comes off at the head of its queue, once it has got there
  if (!j && a.hooded) a.hooded = false;
  const paint = (hex, text) => {
    a.sp.setTint(hex); if (text) a.label.draw(a.hooded ? '?' : a.ammo, j > 0);
  };
  const hex = a.hooded ? HOOD : j ? '#' + tmpC.set(PAL[a.color]).lerp(groundCol, 0.5).getHexString() : PAL[a.color];
  paint(reveal ? HOOD : hex, !reveal); if (reveal) a.label.draw('?'); a.g.rotation.y = 0;
  if (instant) { a.g.position.copy(to); return; }
  // the queue closes up from the head back, each diable a beat after the one in front, with a little hop and landing squash
  (j ? tween(0.05 * j, () => {}) : Promise.resolve()).then(() => {
    if (a.state !== 'col') return;
    const from = a.g.position.clone();
    return tween(0.25, (k, raw) => { a.g.position.lerpVectors(from, to, k); a.g.position.y = Math.sin(Math.PI * raw) * 0.3 * world.sc; }, ease.back);
  }).then(() => {
    if (a.state !== 'col') return;
    a.g.position.y = 0; squash(a, 0.7);
    if (!reveal) return;
    // hood pop: a puff of sparks and a stretch, the suit's colour and the count fading in
    particles.burstSparks(tmpV.set(to.x, 0.9 * world.ds, to.z), 18, 5); squash(a, -1.2); a.label.draw(a.ammo);
    const goal = new THREE.Color(PAL[a.color]), from = new THREE.Color(HOOD);
    tween(0.3, (k) => paint('#' + tmpC.copy(from).lerp(goal, Math.round(k * 4) / 4).getHexString()), ease.lin);
  });
}
// Squash (+) or stretch (-) that rings out and settles; the frame loop reads a.sq
const squash = (a, q) => tween(0.35, (k, raw) => (a.sq = q * (1 - raw) * Math.cos(raw * 8)), ease.lin);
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
  if (paused || over || entering || !cols) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const targets = [...cols.map((col) => col[0]).filter(Boolean), ...waiting].map((a) => a.hit);
  const hit = ray.intersectObjects(targets, false)[0];
  if (!hit) return;
  haptic('tap');
  send(hit.object.userData.actor);
});

function moveTo(a, to, dur) {
  const from = a.g.position.clone(), landing = a.state === 'toWait'; // a diable coming off the belt, not one shuffling along
  return tween(dur, (k, raw) => {
    a.g.position.lerpVectors(from, to, k);
    a.g.position.y = Math.sin(Math.PI * raw) * 0.5 * world.sc;
  }).then(() => { if (landing) { particles.ring(tmpV.set(to.x, 0.1, to.z), 12, world.ds * 1.4); squash(a, 1); } });
}
function nudge(a) {
  const x = a.g.position.x, m = beltCount.sprite.material;
  tween(0.35, (k, raw) => (a.g.position.x = x + Math.sin(raw * Math.PI * 5) * 0.2 * (1 - raw)), ease.lin);
  squash(a, -0.8);
  // the counter flashes ember red, then back
  tween(0.5, (k, raw) => m.color.setRGB(1, 0.25 + 0.75 * raw, 0.2 + 0.8 * raw), ease.lin).then(() => m.color.setRGB(1, 1, 1));
  hintEl.textContent = t('board.beltFull', { max: L.belt });
}
function send(a) {
  if (entering || !['col', 'wait', 'toWait'].includes(a.state)) return;
  const from = a.state === 'col' ? { col: a.col } : { wait: waiting.indexOf(a) };
  const group = groupFor(sim, from)?.map((d) => all.find((b) => b.d === d));
  if (!group) { nudge(a); return; }
  simSend(sim, from);
  for (const b of group) {
    if (b.state === 'col') cols[b.col].splice(cols[b.col].indexOf(b), 1);
    else waiting.splice(waiting.indexOf(b), 1);
    b.state = 'jump'; belt.push(b);
  }
  new Set(group.map((b) => b.col)).forEach((c) => cols[c].forEach((b, j) => b.state === 'col' && placeInColumn(b, c, j)));
  waiting.forEach((b, k) => moveTo(b, new THREE.Vector3(slotX(k), 0, world.waitZ), 0.25));
  updateHud(); bumpCount();
  // A linked group gets on one after another, a diable's length apart, as the reference's train.
  group.forEach((b, i) => hop(b, (i * sim.spacing) / tickRate));
}
async function hop(a, delay) {
  if (delay) await tween(delay, () => {});
  const rope = a.link != null && links.find((l) => l.members.includes(a));
  // the rope snaps as the pair is sent: sparks at its middle
  if (rope && !delay) { const [m, n] = rope.members; particles.burstSparks(tmpV.addVectors(m.g.position, n.g.position).multiplyScalar(0.5).setY(0.45 * world.ds), 16, 4); }
  const from = a.g.position.clone(), p0 = beltAt(0), to = new THREE.Vector3(p0.x, 0, p0.z), r0 = a.g.rotation.y;
  await tween(sim.spacing / tickRate, (k, raw) => { // lands as the simulator puts it on station 0
    a.g.position.lerpVectors(from, to, k); a.g.position.y = Math.sin(Math.PI * raw) * 0.5 * world.sc;
    a.g.rotation.y = r0 + (Math.PI - r0) * k; a.body.scale.set(1 - 0.15 * Math.sin(Math.PI * raw), 1 + 0.2 * Math.sin(Math.PI * raw), 1);
  });
  a.state = 'belt';
  if (rope) particles.burstSparks(tmpV.set(to.x, 0.3 * world.ds, to.z), 6, 3);
}

const tipWorld = new THREE.Vector3();

// Where each simulator station sits on the drawn belt: a lane's station where the belt crosses that lane's middle, the
// empty stations shared out evenly between their neighbours.
function stationTable() {
  const n = sim.lap.length, S = Array(n + 1).fill(null), at = {};
  for (let s = 0; s < world.per; s += world.per / 4000) { const p = beltAt(s), lane = laneOf(p); if (lane >= 0) (at[p.side + lane] ??= []).push(s); }
  sim.lap.forEach((st, k) => { const ss = st && at[st[0] + st[1]]; if (ss) S[k] = (ss[0] + ss[ss.length - 1]) / 2; });
  S[0] ??= 0; S[n] = world.per;
  for (let k = 1; k < n; k++) if (S[k] == null) {
    let j = k; while (S[j] == null) j++;
    for (let m = k; m < j; m++) S[m] = S[k - 1] + ((S[j] - S[k - 1]) * (m - k + 1)) / (j - k + 1);
  }
  return S;
}

// The simulator runs the rules in steps; between steps the walkers glide from one station to the next.
function stepBelt(dt, time) {
  const act = (d) => all.find((b) => b.d === d);
  if (entering) return; // the clock starts with the first tap the level allows
  for (tickAcc += dt * tickRate; tickAcc >= 1; tickAcc--) {
    while (plan?.[0]?.tick === sim.tick) { const m = plan.shift(); send(m.col != null ? cols[m.col][0] : waiting[m.wait]); }
    for (const e of simStep(sim)) {
      const a = act(e.d);
      if (e.shot) { a.ammo = e.d.ammo; shots.shoot(a, e.at, e.side); }
      else if (e.back) leaveBelt(a);
    }
    if (!won && stuck(sim)) { lose(); return; }
    if (over && !won) return;
  }
  for (const a of belt) {
    if (a.state !== 'belt' && a.state !== 'burning') continue;
    const k = Math.max(0, a.d.pos ?? 0), s = Math.min(world.per - 0.001, stationS[k] + (stationS[k + 1] - stationS[k]) * (a.state === 'belt' ? tickAcc : 0));
    const p = beltAt(s);
    a.g.position.set(p.x, 0, p.z); a.g.rotation.y = p.rot;
    if (Math.random() < dt * 8) { a.tip.getWorldPosition(tipWorld); particles.spark(tipWorld, new THREE.Vector3((Math.random() - 0.5) * 1.5, 1.5, (Math.random() - 0.5) * 1.5), 0.35, 0.8); }
  }
}
async function leaveBelt(a) {
  belt.splice(belt.indexOf(a), 1);
  if (won) { a.state = 'gone'; level.remove(a.g); return; } // victory: the rest of the walkers just leave
  if (waiting.length >= L.wait) { a.state = 'wait'; lose(); return; }
  a.state = 'toWait'; waiting.push(a); updateHud();
  if (waiting.length === L.wait - 1) haptic('miss'); // one slot left
  await moveTo(a, new THREE.Vector3(slotX(waiting.indexOf(a)), 0, world.waitZ), 0.2);
  a.g.rotation.y = 0; if (a.state === 'toWait') a.state = 'wait';
  if (!seenWait && li === 0) { seenWait = true; hintEl.textContent = t('board.waitHint'); }
}
function updateHud() { beltEl.textContent = t('board.belt', { n: belt.length, max: L.belt }); beltCount.draw(`${L.belt - belt.length}/${L.belt}`); }
// Victory: the rest of the motion speeds up while the diables still walk, then a castell de focs, then the modal.
async function win() {
  over = won = true;
  const mine = level;
  for (let t0 = 0; belt.some((a) => a.state === 'belt') && t0 < 1.5; t0 += 0.1) await tween(0.1, () => {});
  for (let k = 0; k < 7; k++) {
    particles.burstSparks(tmpV.set((Math.random() - 0.5) * world.W, 3 + k * 0.9, (Math.random() - 0.5) * world.H * 0.6), 60, 7);
    haptic('tap');
    await tween(0.14, () => {});
  }
  await tween(0.5, () => {});
  if (mine === level) showOver(true);
}
function lose() {
  over = true;
  const mine = level, a = all.find((b) => b.state === 'wait' && !waiting.includes(b)); // the one that found no free slot
  if (a) { a.slump = true; tween(0.45, (k) => { a.body.scale.set(1 + 0.3 * k, 1 - 0.4 * k, 1); a.body.position.y = -0.1 * k; }, ease.out); }
  // the blocks shudder, fading out, then settle back exactly
  tween(0.7, (k, raw) => {
    if (mine !== level) return;
    const amp = (1 - raw) * 0.09;
    for (let r = 0; r < board.H; r++) for (let c = 0; c < board.W; c++) {
      const v = voxelIndex[r * board.W + c];
      if (!v || !board.cells[r][c]) continue;
      blocks.blockPos(world, c, r, tmpV);
      if (raw < 1) { tmpV.x += Math.sin(raw * 50 + c * 1.7 + r) * amp; tmpV.y += Math.abs(Math.sin(raw * 41 + r * 2.3 + c)) * amp * 0.6; }
      tmpM.makeTranslation(tmpV.x, tmpV.y, tmpV.z);
      v[0].setMatrixAt(v[1], tmpM);
      voxelEdge.setMatrixAt(v[2], tmpM.setPosition(tmpV.add(blocks.hullBack)));
    }
    voxels.children.forEach((m) => (m.instanceMatrix.needsUpdate = true));
    voxelEdge.instanceMatrix.needsUpdate = true;
  }, ease.lin);
  setTimeout(() => showOver(false), 700);
}
function showOver(won) {
  const last = li === list.length - 1, btn = document.getElementById('overBtn');
  document.getElementById('overTitle').textContent = won ? t('board.won', { name: L.name }) : t('board.lost');
  btn.textContent = won ? (last ? t('board.restart') : t('board.next')) : t('board.retry');
  btn.onclick = () => start(won ? (last ? 0 : li + 1) : li);
  const over_ = document.getElementById('over');
  over_.classList.toggle('lose', !won); // style.css dims the board behind a lost level
  over_.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => over_.classList.add('on'))); // after the first paint so the transition runs
}
document.getElementById('restart').onclick = () => start(li);

let last = performance.now(), time = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000) * timeScale; last = now;
  if (paused) { requestAnimationFrame(frame); return; }
  timeScale += ((won && belt.some((a) => a.state === 'belt') ? 2.5 : 1) - timeScale) * 0.1;
  time += dt; stepTweens(dt); if (!over || won) stepBelt(dt, time); particles.step(dt);
  for (const a of all) {
    if (a.state === 'col' || a.state === 'wait') {
      const front = a.state === 'wait' || cols[a.col][0] === a;
      a.body.position.y = BODY_Y + (front ? Math.abs(Math.sin(time * 4 + a.phase)) * 0.06 : 0);
      if (!a.slump) a.body.scale.set(1 + 0.25 * a.sq, 1 - 0.25 * a.sq + Math.sin(time * 2 + a.phase) * 0.02, 1);
      // the head of a queue glances about, out of phase; a waiting one taps its foot
      if (front && a.state === 'col' && !a.sq) a.g.rotation.y = Math.sin(time * 1.4 + a.phase) * 0.3;
      a.label.sprite.visible = true;
    }
    a.sp.follow(a.g, a.body, -a.arm.rotation.x, a.state === 'jump' ? 'jump' : ['belt', 'burning'].includes(a.state) ? 'belt' : a.state === 'toWait' ? 'walk' : 'stand', dt, camera, 0.2);
    a.sp.umbrella(['belt', 'burning'].includes(a.state));
    a.sp.root.updateMatrixWorld(true);
    a.g.updateMatrixWorld(true);
    const side = a.sp.tip.position.x > 0 ? -1 : 1;
    a.g.worldToLocal(a.sp.root.localToWorld(a.label.sprite.position.set(side * 0.6, 0.8, 0)));
  }
  // One free waiting slot left: the free slots glow like embers, as the reference reddens its slots' edges.
  const danger = waiting && slots.length && waiting.length >= L.wait - 1 && !over;
  slots.forEach((m, k) => m.color.set('#0b0a0f').lerp(EMBER, danger && k >= waiting.length ? 0.35 + 0.25 * Math.sin(time * 6) : 0));
  for (const { bar, members } of links) {
    const [a, b] = members.filter((m) => ['col', 'wait'].includes(m.state) && m.g.visible);
    bar.visible = !!b;
    if (!b) continue;
    const d = tmpV.subVectors(b.g.position, a.g.position);
    bar.position.copy(a.g.position).addScaledVector(d, 0.5).setY(0.45 * world.ds);
    bar.scale.set(0.12 * world.ds, 0.12 * world.ds, d.length());
    bar.lookAt(b.g.position.x, bar.position.y, b.g.position.z);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// The game plays the reference puzzle's own levels (the owner's call, 6 Dec 2026), from level 1 or from ?pf=N.
// shortcut: they come from tools/dev/pixel-fire/pf-export.mjs, are gitignored and served only by the dev server, so a
// production build has no levels until our own drawings replace them.
const pfFrom = +(new URLSearchParams(location.search).get('pf') ?? 1);
const PF_DIR = '/tools/dev/pixel-fire/pf-levels/', pfIndex = await (await fetch(PF_DIR + 'index.json')).json();
const pfNs = pfIndex.filter((l) => l.n >= pfFrom && !l.missing.length).slice(0, 30).map((l) => l.n); // the next 30 playable
const list = await Promise.all(pfNs.map(async (n) => (await fetch(`${PF_DIR}${n}.json`)).json()));
if (new URLSearchParams(location.search).has('visor')) blocks.runBlockViewer({ camera, renderer, particles });
else { start(Math.min(+(new URLSearchParams(location.search).get('l') ?? 0), list.length - 1)); requestAnimationFrame(frame); }
window.__flow = { get board() { return board; }, get level() { return level; }, get cols() { return cols; }, get waiting() { return waiting; }, get belt() { return belt; }, get sim() { return sim; }, send, camera };
