// The Gegant del Campanar's continuous motion on the shared stage: song-driven Catalan giant choreography
// (campanar-dance.js on game/choreo/planner.js), centrifugal flying arms & pleated bell skirt, grounded non-sliding
// carrier feet, smooth transition blending, and free-play driving (walk, gallop, jump, Q bow, E spin, R half-turn).
import { campanar } from './campanar-objects.js';
import { GIANT_VOCAB } from '../common/giant-vocab.js';
import { makeSongPath } from '../common/song-path.js';
import { PHOTO } from '../../game/photo-control.js';
import { FRONT } from '../../scene/stage.js';
import { G, clock } from '../../game/state.js';
import { song, songTimeAtBeat } from '../../game/figure-song.js';
import { REEL, REEL_STILL, stillBeat } from '../../game/showreel.js';
import { CALM } from '../../core/env.js';
import { smooth } from '../../core/math.js';
import { S, M, CAP, stepSprings, capSpring, holdGesture } from '../../scene/figure-springs.js';
import { stepManualJump, beginManualFlight, manualContact } from '../../scene/manual-jump.js';

const CAMPANAR_PATH = makeSongPath(GIANT_VOCAB);
const CAMPANAR_COS = Math.cos(FRONT), CAMPANAR_SIN = Math.sin(FRONT);
const CAMPANAR_JUMP = { air: 0, airV: 0 };
const CAMPANAR_LIVE = { parked: false, at: { x: 0, z: 0, yaw: FRONT }, bow: 0, spinVel: 0 };
const CAMPANAR_SALUDA = { at: -9, from: 0 };
const CAMPANAR_ST = {
  flare: 0, flareV: 0, lag: 0, lagV: 0, arm: 0, armV: 0, drag: 0, dragV: 0,
  vane: 0, wave: 0, footPhase: 0, danceBeat: 0, src: '', outX: 0, outZ: 0, outYaw: FRONT,
  bx: 0, bz: 0, byaw: 0, bvx: 0, bvz: 0, bvy: 0,
};

const cClamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const cWrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const cEase = x => smooth(cClamp(x, 0, 1));

function campanarSaludaAt(t) {
  const s = t - CAMPANAR_SALUDA.at;
  if (s < 0 || s > 0.75) return 0;
  const up = CAMPANAR_SALUDA.from + (1 - CAMPANAR_SALUDA.from) * cEase(s / 0.14);
  return up * (1 - cEase((s - 0.32) / 0.43));
}
export function campanarSaluda() {
  CAMPANAR_SALUDA.from = campanarSaludaAt(clock);
  CAMPANAR_SALUDA.at = clock;
}
export function resetCampanarJump() {
  CAMPANAR_JUMP.air = CAMPANAR_JUMP.airV = 0;
  Object.assign(CAMPANAR_ST, { flare: 0, flareV: 0, lag: 0, lagV: 0, arm: 0, armV: 0, drag: 0, dragV: 0, src: '', bx: 0, bz: 0, byaw: 0, bvx: 0, bvz: 0, bvy: 0 });
  CAMPANAR_LIVE.spinVel = CAMPANAR_LIVE.bow = 0;
}

function stepSpr(st, vk, vv, target, k, c, dt) {
  for (let rem = dt; rem > 1e-6;) {
    const h = rem > 1 / 120 ? 1 / 120 : rem;
    const v = st[vv] + ((target - st[vk]) * k - st[vv] * c) * h;
    st[vk] += v * h; st[vv] = v; rem -= h;
  }
}

function stepBlend(dt) {
  const st = CAMPANAR_ST, w = 6.5;
  for (let rem = dt; rem > 1e-6;) {
    const h = rem > 1 / 120 ? 1 / 120 : rem;
    for (let i = 0; i < 3; i++) {
      const pk = i === 0 ? 'bx' : i === 1 ? 'bz' : 'byaw';
      const vk = i === 0 ? 'bvx' : i === 1 ? 'bvz' : 'bvy';
      const a = -w * w * st[pk] - 2 * w * st[vk];
      st[vk] += a * h; st[pk] += st[vk] * h;
    }
    rem -= h;
  }
}

function startBlend(tx, tz, tyaw) {
  const st = CAMPANAR_ST;
  st.bx = st.outX - tx; st.bz = st.outZ - tz; st.byaw = cWrap(st.outYaw - tyaw);
  st.bvx = st.bvz = st.bvy = 0;
}

// Smooth, bounded carrier gait under the skirt hem (never lags outside or clips the skirt during fast spins)
function updateCampanarFeet(rig, speed, omega, amp, alive, air, dt) {
  const moveK = cClamp(speed / 1.4 + Math.abs(omega) / 2.6, 0, 1);
  const stepK = air > 0.02 ? 0 : alive * cClamp(0.22 * amp + 0.85 * moveK, 0, 1);
  if (dt > 0) CAMPANAR_ST.footPhase += dt * (2.8 + 4.4 * moveK) * alive;
  const spinToe = Math.tanh(omega / 2.2) * 0.16;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1, ph = CAMPANAR_ST.footPhase + i * Math.PI;
    const stride = Math.cos(ph) * 0.11 * stepK;
    const lift = Math.max(0, Math.sin(ph)) * 0.055 * stepK;
    rig.feet[i].position.set(s * 0.16, lift, 0.03 + stride);
    rig.feet[i].rotation.y = spinToe + Math.sin(ph) * 0.08 * stepK;
  }
}

function poseCampanarBody(rig, inp, dt) {
  const st = CAMPANAR_ST, calm = CALM.matches ? 0.35 : 1, alive = 1 - inp.col;
  const omega = inp.omega * calm, speed = inp.speed * calm;
  const u = cClamp(Math.abs(omega) / 2.2, 0, 1), lift = u * u * (3 - 2 * u);
  const move = cClamp(speed / 1.4, 0, 1), bowK = Math.max(inp.bow, campanarSaludaAt(clock)) * alive;
  const tArm = alive * cClamp(0.08 * move + 0.96 * lift, 0, 1);
  const tFlare = alive * cClamp(0.14 * move + 0.98 * lift, 0, 1);
  const tLag = alive * 0.72 * Math.tanh(omega / 1.8), tDrag = alive * -0.36 * Math.tanh(omega / 1.8);
  if (dt > 0) {
    st.wave += dt; st.vane += dt * (0.15 - 0.45 * omega) * alive;
    stepSpr(st, 'arm', 'armV', tArm, tArm > st.arm ? 36 : 16, tArm > st.arm ? 9.5 : 5.6, dt);
    stepSpr(st, 'drag', 'dragV', tDrag, 42, 9.5, dt);
    // Brisk sail inflation on spin, underdamped heavy-cloth settle & whip on plantada brake
    stepSpr(st, 'flare', 'flareV', tFlare, tFlare > st.flare ? 28 : 12, tFlare > st.flare ? 7.2 : 4.3, dt);
    stepSpr(st, 'lag', 'lagV', tLag, 24, 4.6, dt);
  }
  const f = cClamp(st.flare, 0, 1.12), armFly = cClamp(st.arm, 0, 1.05);
  const w = Math.sin(inp.beat * Math.PI) * inp.amp * calm * alive;
  const flutter = Math.sin(st.wave * 10.0) * 0.045 * armFly;
  // Upright, stately giant posture: gentle human balanç (~2°), controlled bow, subtle carrier-step bounce
  const pitch = 0.15 * bowK + inp.pitch + 0.12 * inp.col;
  const roll = 0.036 * w + inp.roll + 0.08 * inp.col;
  const up = Math.cos(pitch) * Math.cos(roll);
  const hemLift = Math.max(0, 0.015 + 0.04 * inp.col - rig.hemClearance(f, up));
  const bob = (0.5 - 0.5 * Math.cos(inp.beat * Math.PI * 2)) * 0.028 * cClamp(0.45 * inp.amp + 0.55 * move, 0, 1) * calm * alive;
  rig.body.position.set(0, bob + hemLift - 0.04 * inp.col, 0);
  rig.body.rotation.set(pitch, 0, roll);
  rig.vane.rotation.y = st.vane;

  rig.deform(f, st.lag, st.wave * 7.5);

  // Flying cloth arms: natural pendulum swing while strolling, rising smoothly up to ~82° on spins
  for (let i = 0; i < 2; i++) {
    const a = rig.arms[i], b = rig.bells[i];
    const s = i ? 1 : -1;
    const zLift = cClamp(rig.armFlare + 1.28 * armFly + 0.06 * move + 0.05 * bowK + flutter, 0.12, 1.44);
    a.rotation.set(0.26 * s * w - 0.16 * bowK + flutter * s, st.drag, s * zLift);
    b.rotation.set(-0.16 * bowK + 0.12 * armFly, 0, s * 0.36 * armFly - 0.10 * w + Math.sin(st.wave * 4.5 + i) * 0.025 * alive);
  }
  const bp = clock % 4.2, blink = bp > 3.98 ? Math.sin(((bp - 3.98) / 0.22) * Math.PI) : 0;
  for (const e of rig.eyes) e.scale.y = Math.max(0.12, 1 - blink * 0.88);
  for (const p of rig.pupils) {
    const gx = alive * Math.sin(inp.beat * Math.PI * 0.5) * p.ew * 0.15;
    const gy = alive * Math.cos(inp.beat * Math.PI) * p.eh * 0.09 - 0.12 * p.eh * inp.col;
    p.g.position.set(gx, -p.eh * 0.04 + gy, 0.020);
  }
}

export function poseCampanarHero() {
  if (!campanar) return;
  const saved = { ...CAMPANAR_ST };
  Object.assign(CAMPANAR_ST, { flare: 0.14, flareV: 0, lag: 0, lagV: 0, arm: 0.08, armV: 0, drag: 0, dragV: 0 });
  // The fixed share camera needs clearance above the rod. Its snapshot restores root scale.
  campanar.root.scale.setScalar(0.89);
  campanar.root.position.set(0, 0, 0); campanar.root.rotation.set(0, FRONT, 0);
  campanar.updateClock();
  poseCampanarBody(campanar, { beat: 0.25, amp: 0.5, level: 1, bow: 0, hop: 0, omega: 0, speed: 0, col: 0, pitch: 0, roll: 0 }, 0);
  for (let i = 0; i < 2; i++) { campanar.feet[i].position.set((i ? 1 : -1) * 0.17, 0, 0.04); campanar.feet[i].rotation.y = 0; }
  Object.assign(CAMPANAR_ST, saved);
}

const CAMPANAR_INP = { beat: 0, amp: 0, level: 0, bow: 0, hop: 0, omega: 0, speed: 0, col: 0, pitch: 0, roll: 0 };

function driveCampanar(dt, body) {
  CAMPANAR_LIVE.parked = true;
  const driving = PHOTO.on && PHOTO.id === 'gegant-campanar-valls', keys = PHOTO.keys;
  if (driving && PHOTO.action) {
    if (CAMPANAR_JUMP.air === 0 && dt > 0) { CAMPANAR_JUMP.airV = CALM.matches ? 1.4 : 4.8; beginManualFlight('gegant-campanar-valls'); }
    PHOTO.action = false;
  }
  const hit = stepManualJump(CAMPANAR_JUMP, dt);
  if (hit > 2) manualContact('gegant-campanar-valls', hit);
  if (driving) PHOTO.air = CAMPANAR_JUMP.air > 0;
  const ease = dt > 0 ? 1 - Math.exp(-dt / 0.14) : 1;
  CAMPANAR_LIVE.bow += ((driving && keys.has('KeyQ') ? 1 : 0) - CAMPANAR_LIVE.bow) * ease;
  // Integrate held E directly into authoritative body.yaw (brakes smoothly on release, no unwind!)
  const wantSpin = driving && keys.has('KeyE') ? (CALM.matches ? 1.8 : 4.4) : 0;
  CAMPANAR_LIVE.spinVel += (wantSpin - CAMPANAR_LIVE.spinVel) * (dt > 0 ? 1 - Math.exp(-dt / 0.16) : 1);
  if (Math.abs(CAMPANAR_LIVE.spinVel) > 0.01) body.yaw += CAMPANAR_LIVE.spinVel * dt;
  CAMPANAR_LIVE.at.x = body.x; CAMPANAR_LIVE.at.z = body.z; CAMPANAR_LIVE.at.yaw = body.yaw;
  return (body.spinV || 0) * Math.sign(body.spinLeft || 1) + CAMPANAR_LIVE.spinVel;
}

export function animPlayableCampanar(dt, beat, live, reel) {
  if (!campanar) return;
  for (const k in S) S[k].t = 0;
  holdGesture(); stepSprings(Math.min(dt, 0.04));
  for (const k in CAP) if (S[k]) capSpring(S[k], CAP[k]);
  const col = G.collapseT && !reel ? smooth(Math.min(1, (clock - G.collapseT) / 0.6)) : 0;
  const driving = PHOTO.on && PHOTO.id === 'gegant-campanar-valls';
  const parked = !driving && CAMPANAR_LIVE.parked && G.state === 'select' && !reel;
  const src = driving ? 'drive' : parked ? 'park' : G.practice ? 'prac' : REEL_STILL.on || G.state === 'splash' ? 'still' : G.state;
  let tx = 0, tz = 0, tyaw = FRONT, vx = 0, vz = 0, omega = 0, air = 0;

  const input = CAMPANAR_INP;
  input.hop = 0; input.bow = 0;
  if (driving || parked) {
    const b = driving ? PHOTO.campanar : CAMPANAR_LIVE.at;
    vx = driving ? b.vx : 0; vz = driving ? b.vz : 0;
    omega = driveCampanar(dt, b);
    tx = b.x; tz = b.z; tyaw = b.yaw; air = CAMPANAR_JUMP.air;
    input.beat = clock * 1.6; input.amp = 0.6; input.level = 2; input.bow = CAMPANAR_LIVE.bow;
  } else {
    if (CAMPANAR_LIVE.parked) { CAMPANAR_LIVE.parked = false; CAMPANAR_JUMP.air = CAMPANAR_JUMP.airV = 0; }
    const activeBeat = reel ? REEL.beat : REEL_STILL.on || G.state === 'splash' ? stillBeat('gegant-campanar-valls', beat) : beat;
    // Freeze danceBeat on results so stopping audio (beat -> clock / BEAT) never snaps the giant to a different phrase.
    if ((G.state !== 'results' || reel) && (!G.collapseT || reel)) CAMPANAR_ST.danceBeat = activeBeat;
    if (src === 'prac') {
      input.beat = beat; input.amp = 0.4; input.level = 0;
    } else {
      const p = CAMPANAR_PATH(song, songTimeAtBeat(CAMPANAR_ST.danceBeat));
      const travelScale = src === 'play' || src === 'results' || reel ? 1 : 0.35;
      tx = (p.x * CAMPANAR_COS + p.z * CAMPANAR_SIN) * travelScale;
      tz = (-p.x * CAMPANAR_SIN + p.z * CAMPANAR_COS) * travelScale;
      vx = (p.vx * CAMPANAR_COS + p.vz * CAMPANAR_SIN) * travelScale;
      vz = (-p.vx * CAMPANAR_SIN + p.vz * CAMPANAR_COS) * travelScale;
      tyaw = FRONT + p.yaw; omega = G.paused || G.state === 'results' || col > 0.5 ? 0 : p.vyaw;
      input.beat = CAMPANAR_ST.danceBeat; input.amp = p.amp; input.level = p.level;
      input.bow = p.bow; input.hop = p.hop;
    }
  }
  if (CAMPANAR_ST.src && CAMPANAR_ST.src !== src) startBlend(tx, tz, tyaw);
  CAMPANAR_ST.src = src;
  stepBlend(dt);
  const ox = tx + CAMPANAR_ST.bx, oz = tz + CAMPANAR_ST.bz, oyaw = tyaw + CAMPANAR_ST.byaw;
  CAMPANAR_ST.outX = ox; CAMPANAR_ST.outZ = oz; CAMPANAR_ST.outYaw = oyaw;
  campanar.root.position.set(ox, air, oz); campanar.root.rotation.set(0, oyaw, 0);
  input.omega = omega; input.speed = Math.hypot(vx, vz); input.col = driving || parked || src === 'prac' ? 0 : col;
  CAMPANAR_INP.pitch = S.pitch.x * 0.5; CAMPANAR_INP.roll = S.roll.x * 0.5;
  poseCampanarBody(campanar, CAMPANAR_INP, G.paused ? 0 : dt);
  campanar.updateClock();
  updateCampanarFeet(campanar, input.speed, omega, input.amp, 1 - input.col, air, G.paused ? 0 : dt);
  M.pos.set(ox, oz); M.pivot.copy(M.pos); M.yaw = oyaw; M.yawVel = omega;
  M.dancing = G.state === 'play' || reel;
}
