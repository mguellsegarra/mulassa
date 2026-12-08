// Mulassa Pixel Fire — 3D board, belt simulation, input and level lifecycle.
import * as THREE from 'three';
import { createStage, layoutWorld, CAM_ELEV, SIN_E, COS_E, ROW } from './stage.js';
import { createActors } from './actors.js';
import { createMouths, slotOf, HIDDEN } from './mouths.js';
import { PALETTE, levelIndex, loadLevel } from './levels.js';
import { ammoMismatch } from './logic.js';
import { createSim, groupFor, send as simSend, step as simStep, stuck, solve } from './sim.js';
import { loadDiableSprite } from './sprite.js';
import { createNight } from './night.js';
import { createParticles } from './particles.js';
import { createBlocks, shudder } from './blocks.js';
import { beltAt, stationTable, placeWalkers } from './track.js';
import { createPaving, STONE_W } from './paving.js';
import { createShots } from './shots.js';
import { ease, createTweens } from './tweens.js';
import { t } from './i18n.js';
import { showIntro } from './intro.js';
import { createBeltCounter } from './counter.js';
import { braserBelly } from './braser.js';
import { showLevelTitle } from './levelTitle.js';
import { buildWaitSlots, glowWaitSlots } from './waitSlots.js';
import { pfStartIndex, pfReached, beginRun, noteMove, noteTick, endRun } from './progress.js';
import { createPerf } from './perf.js';
import { haptic, hushHaptics } from '#plassa/haptics.js';
import { hushPopSound } from './sfx.js';

const { renderer, scene, camera, fitCamera } = createStage();

const terra = { ground: '#5a5049', band: '#8f8983', mortar: '#3f3833' };
const onlyRing = new URLSearchParams(location.search).has('fons');
document.documentElement.classList.toggle('fons', onlyRing);
scene.background.set(terra.ground);

const hintEl = document.getElementById('hint');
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

const beltRect = () => ({ cx: (world.xL + world.xR) / 2, cz: ((world.zT + world.zB) / 2) * SIN_E, hx: (world.xR - world.xL) / 2, hz: ((world.zB - world.zT) / 2) * SIN_E, R: world.corner });
const colX = (c) => (c - (cols.length - 1) / 2) * world.pitch;
const slotX = (k) => (k - (L.wait - 1) / 2) * world.slotPitch;
// where waiting slot k's diable stands: low in its box, a hair left of the middle as the maça sticks out to the right
const waitAt = (k) => new THREE.Vector3(slotX(k) - 0.07 * world.ds, 0, world.waitZ);

let sim, plan, stationS, tickAcc = 0, tickRate = 1, L, PAL, slots = [], li, board, world, voxels, voxelEdge, voxelShadow, voxelIndex, cols, belt, waiting, all, level, over;
let paused = false, seenWait = false, won = false, entering = false, timeScale = 1;
export function setPaused(v) { paused = !!v; if (paused && sim) noteTick(sim.tick); }
export const boardCanvas = renderer.domElement;
export const play = (i) => (i === warmed ? begin(i) : i !== li || over ? start(Math.min(i, list.length - 1)) : null); // resolves once the level is built
const shots = createShots({
  scene, camera, blocks, particles, cosE: COS_E, tween, ease, updateHud, onWin: win,
  getState: () => ({ board, world, voxelIndex, voxelEdge, belt, level, over, pal: PAL }),
});
const counter = createBeltCounter({ paving, labels, tween, ease });
const slotAt = (c, i) => new THREE.Vector3(colX(c), 0, world.colZ + i * world.colStep);
const mouths = createMouths({ getState: () => ({ world, level }), at: slotAt });
const actors = createActors({ paving, particles, tween, ease, labels, camera, getState: () => ({ world, level, pal: PAL }) });

function clearLevel() {
  slots = [];
  all?.forEach((a) => a.sp.dispose()); // each has its own mesh
  if (level) scene.remove(level);
  level = new THREE.Group();
  scene.add(level);
  clearTweens();
  particles.clear();
  shots.clear();
  labels.clear();
}

let levelCb = () => {};
export const onLevel = cb => { levelCb = cb; }; // the page's music follows the level
let starting = 0, warmed = null; // warmed: the level built under the home, not begun
// warm: build level i and compile its shaders under the home, so the tap on «Juga» only begins it (8 Dec 2026)
async function start(i, warm = false) {
  const mine = ++starting, data = await loadLevel(list[i].n);
  if (mine !== starting) return; // a later start won the wait
  if (list[i + 1]) loadLevel(list[i + 1].n); // the next level is ready when this one is won
  li = i; L = data; PAL = L.palette ?? PALETTE; clearLevel(); over = false; won = false; timeScale = 1;
  document.getElementById('over').hidden = true;
  document.getElementById('over').classList.remove('on');
  hintEl.textContent = '';
  sim = createSim(L); board = sim.board; tickAcc = 0;
  // ?solve (dev only): the game plays the solver's winning taps by itself, on the ticks the solver made them
  plan = import.meta.env.DEV && new URLSearchParams(location.search).has('solve') ? solve(L).moves?.filter((m) => !m.pass) ?? [] : null;
  const queues = sim.cols, wrong = ammoMismatch(board, queues);
  if (Object.keys(wrong).length) console.warn('pixel-fire: shots ≠ blocks per colour', L.id, wrong); // i18n-ok: dev console warning
  world = layoutWorld(board.W, board.H);
  world.rr = paving.roundRect(beltRect());
  world.per = world.rr.per - (Math.PI / 2) * world.corner;

  ({ voxels, edge: voxelEdge, index: voxelIndex } = blocks.buildVoxels(board, world, PAL));
  voxelShadow = blocks.buildBlockShadow(board, world);
  level.add(voxels, voxelEdge, voxelShadow, paving.beltMesh(world));

  counter.mount(level, braserBelly(world), !onlyRing);
  if (!onlyRing) slots = buildWaitSlots({ level, world, n: L.wait, x: slotX, row: ROW });
  all = [];
  // The actors draw the simulator's diables (`d`), which hold the rules' state: ammo, place in the queues, the belt.
  cols = queues.map((col, c) => col.map((d) => { const a = Object.assign(actors.make(d, c), { d }); all.push(a); return a; }));
  actors.link(all, level);
  voxelIndex.hz.dress(all, { tween, ease, particles });
  cols.forEach((col, c) => col.forEach((a, j) => placeInColumn(a, c, j, true)));
  belt = []; waiting = [];
  stationS = stationTable(world, sim.lap);
  tickRate = (world.speed * sim.lap.length) / world.per; // a lap takes as long as the drawn belt at world.speed
  if (onlyRing) { voxels.visible = voxelEdge.visible = voxelShadow.visible = false; for (const a of all) a.g.visible = false; }
  fit(); updateHud(); builtW = innerWidth;
  if (warm) { warmed = i; return renderer.compileAsync(scene, camera); }
  begin(i);
}
function begin(i) {
  warmed = null;
  levelCb(i);
  showLevelTitle(L, i, list.length);
  const back = beginRun(L.id, i);
  if (back) replay(back); else enter();
}
// A reloaded page plays the saved taps again at their ticks, unseen and silent, up to the tick it was left on (progress.js).
async function replay(back) {
  plan = back.moves.slice(); hushHaptics(true); hushPopSound(true);
  // each await lets the shots that landed in that step finish (shots.js awaits its tweens), as between two frames
  for (let n = 0; n < 1e5 && sim.tick < back.tick && !over; n++) { advance(0.05); await null; }
  hushHaptics(false); hushPopSound(false); plan = null; noteTick(sim.tick);
}

// Level entry: blocks drop in row by row (bottom row first), then the queues hop into place; input waits for it.
async function enter() {
  entering = true;
  const mine = level, DROP = 8, ROWS = board.H;
  voxelShadow.visible = false;
  for (const a of all) a.g.visible = false;
  const vox = { voxels, edge: voxelEdge, index: voxelIndex };
  // bottom row first so falling rows never cross landed ones; a 0.25 s drop
  const place = (k) => blocks.placeVoxels(vox, board, world, (c, r, p) => { p.y += (1 - ease.out(Math.min(1, Math.max(0, (k * 0.6 - ((ROWS - 1 - r) / ROWS) * 0.35) / 0.25)))) * DROP; });
  place(0);
  await tween(0.6, (k, raw) => place(raw), ease.lin);
  if (mine !== level) return;
  voxelShadow.visible = true;
  const hops = [];
  cols.forEach((col, c) => col.forEach((a, j) => {
    if (slotOf(col, j).i >= 5 || slotOf(col, j).hidden) return;
    hops.push(tween(0.04 * c + 0.06 * j, () => {}).then(() => {
      a.g.visible = true;
      const y = a.g.scale.y / a.g.scale.x;
      return tween(0.25, (k, raw) => { const s = world.ds * Math.max(0.01, k); a.g.scale.set(s, s * y, s); a.g.position.y = Math.sin(Math.PI * raw) * 0.4 * world.sc; }, ease.back);
    }).then(() => { a.g.scale.set(world.ds, world.ds * 0.6, world.ds); a.g.position.y = 0; }));
  }));
  await Promise.all(hops);
  if (mine === level && await showIntro(L)) entering = false; // a mechanic's first card comes before the first tap
}

const placeInColumn = (a, c, j, instant) => {
  const { i, hidden } = slotOf(cols[c], j); // a pipe's diables share one slot, and only the front one shows (mouths.js)
  actors.placeInColumn(a, hidden ? HIDDEN : i, slotAt(c, i), instant);
  mouths.sync(cols[c], c);
};
const fit = () => { fitCamera(world, (STONE_W * world.track) / 2); night.level(level, world, beltRect()); };
let builtW = 0; // a new width rebuilds the level; a new height alone (Safari's bars) refits it and play goes on (owner, 7 Dec 2026)
addEventListener('resize', () => world && (innerWidth !== builtW ? start(li, warmed != null) : fit()));

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (paused || over || entering || !cols) return;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const targets = [...cols.map((col) => col[0]).filter(Boolean), ...waiting].map((a) => a.hit);
  const hit = ray.intersectObjects(targets, false)[0];
  if (!hit) return;
  send(hit.object.userData.actor);
});

function nudge(a) {
  const x = a.g.position.x;
  tween(0.35, (k, raw) => (a.g.position.x = x + Math.sin(raw * Math.PI * 5) * 0.2 * (1 - raw)), ease.lin);
  actors.squash(a, -0.8);
  haptic('cannot');
  counter.flash();
  hintEl.textContent = t('board.beltFull', { max: L.belt });
}
function send(a) {
  if (entering || !['col', 'wait', 'toWait'].includes(a.state)) return;
  const from = a.state === 'col' ? { col: a.col } : { wait: waiting.indexOf(a) };
  const group = groupFor(sim, from)?.map((d) => all.find((b) => b.d === d));
  if (!group) { nudge(a); return; }
  haptic('press');
  noteMove(sim.tick, from);
  simSend(sim, from);
  for (const b of group) {
    if (b.state === 'col') cols[b.col].splice(cols[b.col].indexOf(b), 1);
    else waiting.splice(waiting.indexOf(b), 1);
    b.state = 'jump'; b.off = b.at = 0; belt.push(b); // off: how far from its station it is drawn (track.js's spread)
  }
  new Set(group.map((b) => b.col)).forEach((c) => { cols[c].forEach((b, j) => b.state === 'col' && placeInColumn(b, c, j)); mouths.sync(cols[c], c); });
  waiting.forEach((b, k) => actors.moveTo(b, waitAt(k), 0.25));
  updateHud(); counter.bump(sim.belt.length === L.belt);
  // A linked group gets on one after another, a diable's length apart, as the reference's train.
  const p0 = beltAt(world, 0), to = new THREE.Vector3(p0.x, 0, p0.z);
  group.forEach((b, i) => actors.hop(b, (i * sim.spacing) / tickRate, to, sim.spacing / tickRate));
}

// A hammer has reached the front of its queue and goes up to its wood (sim.js's swing): out of the queue, the others close up.
function takeOut(a) {
  const c = a.col;
  cols[c].splice(cols[c].indexOf(a), 1); a.state = 'gone';
  cols[c].forEach((b, j) => b.state === 'col' && placeInColumn(b, c, j)); mouths.sync(cols[c], c);
}

// The simulator runs the rules in steps; between steps the walkers glide from one station to the next.
function stepBelt(dt, time) {
  const act = (d) => all.find((b) => b.d === d);
  if (entering) return; // the clock starts with the first tap the level allows
  for (tickAcc += dt * tickRate; tickAcc >= 1; tickAcc--) {
    while (plan?.[0]?.tick === sim.tick) { const m = plan.shift(); send(m.col != null ? cols[m.col][0] : waiting[m.wait]); }
    for (const e of simStep(sim)) {
      const a = act(e.d);
      if (e.shot) { a.ammo = e.d.ammo; shots.shoot(a, e.at, e.side, e); }
      else if (e.back) leaveBelt(a, e.gone);
      else { if (e.hammer) takeOut(a); voxelIndex.hz.event(e, a); }
    }
    if (!won && stuck(sim)) { lose('board.stuck'); return; }
    if (over && !won) return;
  }
  placeWalkers(world, belt, stationS, tickAcc, dt, (a) => particles.umbrella(a.tip.getWorldPosition(a.tipAt ??= new THREE.Vector3()), world.ds, dt));
}
async function leaveBelt(a, gone) {
  belt.splice(belt.indexOf(a), 1);
  if (won || gone) { a.state = 'gone'; level.remove(a.g); return; } // victory, or nothing left of its colour: the walkers just leave
  if (waiting.length >= L.wait) { a.state = 'wait'; lose(); return; }
  a.state = 'toWait'; waiting.push(a); updateHud();
  await actors.moveTo(a, waitAt(waiting.indexOf(a)), 0.2);
  a.g.rotation.y = 0; if (a.state === 'toWait') a.state = 'wait';
  if (!seenWait && li === 0) { seenWait = true; hintEl.textContent = t('board.waitHint'); }
}
// the rules' belt: spent diables still flying off are drawn but no longer count
function updateHud() { counter.draw(L.belt - sim.belt.length, L.belt); }
// Victory: the rest of the motion speeds up while the diables still walk, then the modal.
async function win() {
  over = won = true; endRun();
  const mine = level;
  for (let t0 = 0; belt.some((a) => a.state === 'belt') && t0 < 1.5; t0 += 0.1) await tween(0.1, () => {});
  await tween(0.5, () => {});
  if (mine === level) { haptic('win'); pfReached(li + 1, list.length); showOver(true); }
}
function lose(why = 'board.lost') {
  over = true; endRun();
  const mine = level, a = all.find((b) => b.state === 'wait' && !waiting.includes(b)); // the one that found no free slot
  if (a) { a.slump = true; tween(0.45, (k) => { a.body.scale.set(1 + 0.3 * k, 1 - 0.4 * k, 1); a.body.position.y = -0.1 * k; }, ease.out); }
  // the blocks shudder, fading out, then settle back exactly
  tween(0.7, (k, raw) => mine === level && blocks.placeVoxels({ voxels, edge: voxelEdge, index: voxelIndex }, board, world, shudder(raw)), ease.lin);
  setTimeout(() => showOver(false, why), 700);
}
function showOver(won, why) {
  const last = li === list.length - 1, btn = document.getElementById('overBtn');
  document.getElementById('overTitle').textContent = won ? t('board.won', { name: L.name }) : t(why);
  btn.textContent = won ? (last ? t('board.restart') : t('board.next')) : t('board.retry');
  btn.onclick = () => start(won ? (last ? 0 : li + 1) : li);
  const over_ = document.getElementById('over');
  over_.classList.toggle('lose', !won); // style.css dims the board behind a lost level
  over_.hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => over_.classList.add('on'))); // after the first paint so the transition runs
}
export const restart = () => start(li); // the pause sheet's «Reinicia», once confirmed

let last = performance.now(), time = 0;
function advance(dt) {
  time += dt; stepTweens(dt); if (!over || won) stepBelt(dt, time); particles.step(dt);
  actors.pose(all, dt);
  shots.step(dt); // after the pose: the sparks start at this frame's maça tips
}
const perf = createPerf(renderer);
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000) * timeScale; last = now;
  if (paused || warmed != null) { requestAnimationFrame(frame); return; } // a warmed level waits unseen for play()
  timeScale += ((won && belt.some((a) => a.state === 'belt') ? 2.5 : 1) - timeScale) * 0.1;
  const t0 = perf && performance.now();
  advance(dt);
  if (waiting) glowWaitSlots(slots, waiting.length, waiting.length >= L.wait - 1 && !over, time); // one free slot left
  const t1 = perf && performance.now();
  renderer.render(scene, camera);
  perf?.frame(now, t1 - t0, performance.now() - t1, all);
  requestAnimationFrame(frame);
}

const list = await levelIndex();
if (new URLSearchParams(location.search).has('visor')) blocks.runBlockViewer({ camera, renderer, particles });
else { await start(pfStartIndex(list), !onlyRing); requestAnimationFrame(frame); } // the page's play() begins it
window.__flow = { get board() { return board; }, get level() { return level; }, get cols() { return cols; },
  get waiting() { return waiting; }, get belt() { return belt; }, get sim() { return sim; }, send, camera };
