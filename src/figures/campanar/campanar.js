// Pure-voxel model of the Gegant del Campanar de Valls (UAF, Carnaval 2024).
// 100% Vox.box() geometry (low-poly, mobile-GPU friendly), slender 5.4 m giant proportions,
// 4-tier pleated voxel skirt with gentle centrifugal flare, animated voxel eyes, white gloves and LED night clock.
import * as THREE from 'three';
import { Vox } from '../../scene/models/voxel.js';
import { addCampanarHeadAndCrown } from './campanar-head.js';

export const CAMPANAR_C = {
  stone: '#b39762', stoneDark: '#947a4a', cream: '#f2e8d4', creamShade: '#e2d5bc',
  skirtA: '#d4b278', skirtB: '#c5a066', skirtDark: '#b08b52', inside: '#2b2218', mesh: '#4e4437',
  skin: '#d88e64', skinShade: '#bd744c', skinNose: '#ce8156', brow: '#1c1715',
  white: '#fbf6ec', mouth: '#662420', bell: '#6d7580', bellRim: '#9aa2ad',
  iron: '#212227', archDark: '#1c1d22', gold: '#d6a432', clockDay: '#f6f4ee', clockNight: '#fffdf7',
  clockMark: '#232833', arm: '#c6a56e', hand: '#f3ead8', pants: '#24262e', shoe: '#151518',
};

const CAMPANAR_P = {
  skirtH: 1.72, skirtBot: 1.22, skirtTop: 0.78, torsoH: 1.48, torsoW: 0.72,
  headH: 0.72, headW: 0.62, crownH: 0.44, spireH: 0.34, cageH: 0.44,
  armLen: 1.56, armFlare: 0.14, eyeK: 1.30, noseK: 1.28,
};

// Non-overlapping 3-strip voxel octagon disc (zero coplanar faces, zero Z-fighting)
function campanarDiscZ(v, cx, cy, zBase, r, t, color) {
  const wMid = r * 2.0, hMid = r * 1.10, wCap = r * 1.24, hCap = r * 0.45, z = zBase + t / 2;
  v.box(cx, cy - hMid / 2, z, wMid, hMid, t, color, 0);
  v.box(cx, cy + hMid / 2, z, wCap, hCap, t, color, 0);
  v.box(cx, cy - hMid / 2 - hCap, z, wCap, hCap, t, color, 0);
}

// Valls civil time (Europe/Madrid, EU Directive 2000/84/EC): CET (UTC+1) in winter, CEST (UTC+2) from the last Sunday
// of March 01:00 UTC to the last Sunday of October 01:00 UTC. Year bounds are cached so frame updates allocate nothing.
const CLOCK_DAY = 1440, CLOCK_MIN = 60000;
let clockYearStart = Infinity, clockNextYear = -Infinity, clockSummer = 0, clockWinter = 0;
const lastSundayUtc = (y, m) => Date.UTC(y, m, 31 - new Date(Date.UTC(y, m, 31)).getUTCDay(), 1);
export function vallsClockMinutes(ms = Date.now()) {
  if (ms < clockYearStart || ms >= clockNextYear) {
    const y = new Date(ms).getUTCFullYear();
    clockYearStart = Date.UTC(y, 0, 1);
    clockNextYear = Date.UTC(y + 1, 0, 1);
    clockSummer = lastSundayUtc(y, 2);
    clockWinter = lastSundayUtc(y, 9);
  }
  const offset = ms >= clockSummer && ms < clockWinter ? 120 : 60;
  const m = (ms / CLOCK_MIN + offset) % CLOCK_DAY;
  return m < 0 ? m + CLOCK_DAY : m;
}

// 7 articulated voxel skirt tiers: tier 0 holds the carrier viewing window cleanly (zero seam clipping/flicker),
// tiers 1..6 form 6 billowing pleated bell tiers with dramatic centrifugal sail expansion.
function buildCampanarSkirt(P, C, yTorso0) {
  const tiers = [], N = 7, topH = 0.42, lowerH = (P.skirtH - topH) / (N - 1);
  for (let i = 0; i < N; i++) {
    const ty1 = i === 0 ? yTorso0 : yTorso0 - topH - (i - 1) * lowerH;
    const stepH = i === 0 ? topH : lowerH;
    const ty0 = ty1 - stepH;
    const g = new THREE.Group();
    g.position.y = ty1;
    const sv = new Vox(), h = stepH + (i > 0 ? 0.038 : 0.01);
    const u = ((yTorso0 - (ty1 + ty0) * 0.5) / P.skirtH);
    const w = P.skirtTop + (P.skirtBot - P.skirtTop) * u;
    const d = P.skirtTop + (P.skirtBot * 0.92 - P.skirtTop) * u;
    sv.box(0, -h, 0, w, h, d, C.skirtA, 0);
    const ribs = i >= 3 ? 3 : 2;
    for (let r = 0; r < ribs; r++) {
      const frac = (r / (ribs - 1) - 0.5) * 0.64, col = r % 2 ? C.skirtDark : C.skirtB;
      if (!(i === 0 && Math.abs(frac) < 0.32)) sv.box(frac * w, -h + 0.008, d / 2 + 0.008, 0.068, h - 0.016, 0.022, col, 0);
      sv.box(frac * w, -h + 0.008, -(d / 2 + 0.008), 0.068, h - 0.016, 0.022, col, 0);
      for (const side of [-1, 1]) sv.box(side * (w / 2 + 0.008), -h + 0.008, frac * d, 0.022, h - 0.016, 0.068, col, 0);
    }
    if (i === N - 1) sv.box(0, ty0 + 0.02 - ty1, 0, P.skirtBot - 0.10, 0.05, P.skirtBot * 0.92 - 0.10, C.inside, 0);
    if (i === 0) {
      // Carrier's Gothic viewing window embedded cleanly into tier 0 (zero air gap, never overlaps tier 1)
      const winY = -0.39, winZ = d / 2 + 0.006;
      sv.box(0, winY, winZ, 0.25, 0.28, 0.024, C.cream, 0);
      sv.box(0, winY + 0.28, winZ, 0.19, 0.045, 0.024, C.cream, 0);
      sv.box(0, winY + 0.325, winZ, 0.11, 0.035, 0.024, C.cream, 0);
      sv.box(0, winY + 0.035, winZ + 0.013, 0.16, 0.18, 0.010, C.mesh, 0);
      sv.box(-0.034, winY + 0.24, winZ + 0.013, 0.022, 0.022, 0.010, C.iron, 0);
      sv.box(0.034, winY + 0.24, winZ + 0.013, 0.022, 0.022, 0.010, C.iron, 0);
      sv.box(0, winY + 0.28, winZ + 0.013, 0.024, 0.024, 0.010, C.iron, 0);
    }
    g.add(sv.mesh());
    tiers.push({ g, baseY: ty1, weight: i === 0 ? 0 : i / (N - 1) });
  }
  return tiers;
}

function addCampanarTower(v, P, C, yTorso0) {
  const tw = P.torsoW, th = P.torsoH, cw = 0.068;
  v.box(0, yTorso0 - 0.02, 0, tw, th + 0.015, tw, C.stone, 0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) v.box(sx * (tw / 2 - cw / 2 + 0.012), yTorso0, sz * (tw / 2 - cw / 2 + 0.012), cw, th, cw, C.cream, 0);
  }
  const innerSpan = tw - 2 * cw + 0.024;
  for (const yBar of [yTorso0 + 0.002, yTorso0 + th - 0.066]) {
    for (const s of [-1, 1]) {
      v.box(0, yBar, s * (tw / 2 + 0.005), innerSpan, 0.062, 0.020, C.cream, 0);
      v.box(s * (tw / 2 + 0.005), yBar, 0, 0.020, 0.062, innerSpan, C.cream, 0);
    }
  }
  const qCount = 5, qStep = (th - 0.22) / qCount, qH = qStep * 0.44, qW = tw * 0.13;
  for (let i = 0; i < qCount; i++) {
    const qy = yTorso0 + 0.13 + i * qStep, xOff = tw / 2 - cw + 0.012 - qW / 2;
    for (const s of [-1, 1]) {
      for (const side of [-1, 1]) {
        v.box(side * xOff, qy, s * (tw / 2 + 0.003), qW, qH, 0.016, C.cream, 0);
        v.box(s * (tw / 2 + 0.003), qy, side * xOff, 0.016, qH, qW, C.cream, 0);
      }
    }
  }
  // Upper-back pointed Gothic window embedded cleanly into the tower rear (-Z, zero air gap)
  const bwY = yTorso0 + th * 0.62, bwZ = -(tw / 2 + 0.006);
  v.box(0, bwY, bwZ, 0.22, 0.27, 0.022, C.cream, 0);
  v.box(0, bwY + 0.27, bwZ, 0.16, 0.05, 0.022, C.cream, 0);
  v.box(0, bwY + 0.32, bwZ, 0.09, 0.04, 0.022, C.cream, 0);
  v.box(0, bwY + 0.035, bwZ - 0.012, 0.14, 0.205, 0.010, C.skirtB, 0);
  v.box(0, bwY + 0.24, bwZ - 0.012, 0.10, 0.06, 0.010, C.archDark, 0);

  // Clean smaller clock at ~68% chest height (embedded into wall, staggered Z, zero air gap or coplanar faces)
  const clockY = yTorso0 + th * 0.68, clockR = tw * 0.155, clockZ = tw / 2 - 0.004;
  campanarDiscZ(v, 0, clockY, clockZ, clockR + 0.022, 0.022, C.cream);
  const tickR = clockR * 0.78, tickLen = clockR * 0.17, tickW = 0.010;
  v.box(0, clockY + tickR - tickLen / 2, clockZ + 0.031, tickW, tickLen, 0.004, C.clockMark, 0);
  v.box(0, clockY - tickR - tickLen / 2, clockZ + 0.031, tickW, tickLen, 0.004, C.clockMark, 0);
  v.box(tickR, clockY - tickW / 2, clockZ + 0.031, tickLen, tickW, 0.004, C.clockMark, 0);
  v.box(-tickR, clockY - tickW / 2, clockZ + 0.031, tickLen, tickW, 0.004, C.clockMark, 0);
  // Fixed shoulder bridges on upper torso corners
  for (const s of [-1, 1]) v.box(s * (tw / 2 + 0.052), yTorso0 + th - 0.13, 0, 0.13, 0.11, 0.12, C.arm, 0);
  return { clockY, clockR, clockZ };
}

export const CAMPANAR_H = 0.12 + CAMPANAR_P.skirtH + CAMPANAR_P.torsoH + CAMPANAR_P.headH
  + CAMPANAR_P.crownH + CAMPANAR_P.spireH * 1.01 + CAMPANAR_P.cageH * 1.27 + 0.11;

export function buildCampanar() {
  const P = CAMPANAR_P, C = CAMPANAR_C;
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);

  const feet = [-1, 1].map(s => {
    const fg = new THREE.Group();
    fg.position.set(s * 0.16, 0, 0.04);
    const fv = new Vox();
    fv.box(0, 0, 0.06, 0.14, 0.10, 0.28, C.shoe, 0);
    fv.box(0, 0.09, -0.02, 0.13, 0.42, 0.15, C.pants, 0);
    fg.add(fv.mesh());
    root.add(fg);
    return fg;
  });

  const yTorso0 = 0.12 + P.skirtH, yHead0 = yTorso0 + P.torsoH, yCrown0 = yHead0 + P.headH;
  const skirtTiers = buildCampanarSkirt(P, C, yTorso0);
  for (const t of skirtTiers) body.add(t.g);

  const v = new Vox();
  const { clockY, clockR, clockZ } = addCampanarTower(v, P, C, yTorso0);
  const { ey, yDia } = addCampanarHeadAndCrown(v, P, C, yHead0, yCrown0);
  body.add(v.mesh());

  const clockVox = new Vox();
  campanarDiscZ(clockVox, 0, clockY, clockZ + 0.018, clockR, 0.012, C.clockDay);
  const clockMesh = clockVox.mesh();
  body.add(clockMesh);

  // Live clock hands pivoted at the dial centre (staggered Z planes so dial, ticks, hour and minute hands never z-fight)
  const hourVox = new Vox();
  hourVox.box(0, -0.010, 0, 0.014, clockR * 0.54, 0.006, C.clockMark, 0);
  const clockHour = hourVox.mesh();
  clockHour.position.set(0, clockY, clockZ + 0.035);
  body.add(clockHour);

  const minVox = new Vox();
  minVox.box(0, -0.012, 0, 0.010, clockR * 0.78, 0.006, C.clockMark, 0);
  minVox.box(0, -0.009, 0.001, 0.018, 0.018, 0.007, C.clockMark, 0);
  const clockMinute = minVox.mesh();
  clockMinute.position.set(0, clockY, clockZ + 0.042);
  body.add(clockMinute);

  const eyes = [], pupils = [];
  for (const s of [-1, 1]) {
    const ex = s * P.headW * 0.21, k = s > 0 ? 1.08 : 1;
    const ew = 0.128 * P.eyeK * k, eh = 0.114 * P.eyeK * k;
    const eg = new THREE.Group();
    eg.position.set(ex, ey, P.headW / 2 + 0.018);
    const ev = new Vox();
    ev.box(0, -eh / 2, 0, ew, eh, 0.026, C.white, 0);
    ev.box(0, eh / 2 - 0.008, 0.006, ew + 0.012, 0.018, 0.024, C.brow, 0);
    eg.add(ev.mesh());

    const pg = new THREE.Group();
    pg.position.set(0, -eh * 0.04, 0.020);
    const pw = ew * 0.50, ph = eh * 0.64;
    const pv = new Vox();
    pv.box(0, -ph / 2, 0, pw, ph, 0.016, C.brow, 0);
    pv.box(pw * 0.22, ph * 0.12, 0.010, pw * 0.30, ph * 0.26, 0.010, C.white, 0);
    pg.add(pv.mesh());
    eg.add(pg);
    body.add(eg);
    eyes.push(eg);
    pupils.push({ g: pg, ew, eh });
  }

  const vane = new THREE.Group();
  vane.position.set(0, yDia + 0.25, 0);
  const vv = new Vox();
  vv.box(0, -0.010, 0, 0.30, 0.020, 0.022, C.iron, 0);
  vv.box(0.175, -0.025, 0, 0.05, 0.050, 0.022, C.iron, 0);
  vv.box(-0.180, -0.030, 0, 0.06, 0.060, 0.022, C.iron, 0);
  vane.add(vv.mesh());
  body.add(vane);

  const bells = [-1, 1].map(s => {
    const bg = new THREE.Group();
    bg.position.set(s * (P.headW / 2 + 0.088), yHead0 + P.headH * 0.42, 0.04);
    const bv = new Vox();
    bv.box(0, -0.045, 0, 0.020, 0.065, 0.020, C.iron, 0);
    bv.box(0, -0.10, 0, 0.070, 0.070, 0.070, C.bell, 0);
    bv.box(0, -0.125, 0, 0.098, 0.028, 0.098, C.bellRim, 0);
    bv.box(0, -0.145, 0, 0.028, 0.028, 0.028, C.iron, 0);
    bg.add(bv.mesh());
    body.add(bg);
    return bg;
  });

  const arms = [-1, 1].map(s => {
    const ag = new THREE.Group();
    ag.position.set(s * (P.torsoW / 2 + 0.11), yTorso0 + P.torsoH - 0.08, 0);
    const av = new Vox();
    const sleeveH = P.armLen - 0.36;
    av.box(0, -sleeveH, 0, 0.135, sleeveH + 0.04, 0.135, C.arm, 0);
    av.box(0, -sleeveH - 0.05, 0, 0.096, 0.050, 0.096, C.skirtDark, 0);
    // Big open white 5-fingered voxel glove (palm + 4 separated fingers + splayed thumb)
    const palmY = -sleeveH - 0.23;
    av.box(0, palmY, 0.01, 0.068, 0.18, 0.21, C.hand, 0);
    for (const [fz, fl] of [[-0.075, 0.135], [-0.022, 0.175], [0.032, 0.190], [0.085, 0.165]]) {
      av.box(0, palmY - fl, fz, 0.052, fl, 0.036, C.hand, 0);
    }
    av.box(0, palmY + 0.03, 0.145, 0.052, 0.046, 0.095, C.hand, 0);
    ag.add(av.mesh());
    body.add(ag);
    return ag;
  });

  const clockMatNight = new THREE.MeshBasicMaterial({ color: C.clockNight });
  let clockMatDay = clockMesh.material;
  const setClock = minutes => {
    const m = ((minutes % CLOCK_DAY) + CLOCK_DAY) % CLOCK_DAY;
    clockHour.rotation.z = -(m / 720) * Math.PI * 2;
    clockMinute.rotation.z = -((m % 60) / 60) * Math.PI * 2;
  };
  const updateClock = (ms = Date.now()) => setClock(vallsClockMinutes(ms));
  updateClock();
  // Dramatic 7-tier centrifugal cloth-sail profile: tier 0 stays rigid around the viewing window, tiers 1..6 billow wide
  const sail = [0, 0.14, 0.30, 0.48, 0.68, 0.88, 1.08];
  const totalH = yDia + 0.09 + P.cageH * 0.85;
  return {
    root, body, skirtTiers, feet, arms, bells, vane, eyes, pupils, clockMesh,
    clockHands: { hour: clockHour, minute: clockMinute }, setClock, updateClock,
    armFlare: P.armFlare, totalH, yHead0, yCrown0, yTorso0, clockY,
    hemClearance(f, up) {
      const k = sail[6] * f;
      const hemY = 0.12 + k * 0.24;
      return hemY * up - (1 - up) * (P.skirtBot * (1 + k) * 0.5);
    },
    deform(f, lag, wave) {
      skirtTiers.forEach((tier, i) => {
        const k = sail[i] * f, ph = wave - i * 0.65, rip = 0.055 * f * tier.weight * Math.sin(ph);
        tier.g.scale.set(1 + k * (1 + rip), Math.max(0.94, 1 - k * 0.055), 1 + k * (1 - rip));
        tier.g.position.y = tier.baseY + k * 0.24;
        tier.g.rotation.y = -lag * (0.25 + 0.95 * tier.weight * tier.weight);
        tier.g.rotation.z = 0.045 * f * tier.weight * Math.cos(ph * 0.7);
        tier.g.rotation.x = 0.035 * f * tier.weight * Math.sin(ph * 0.7);
      });
    },
    setNight(on) {
      if (on && clockMesh.material !== clockMatNight) clockMatDay = clockMesh.material;
      clockMesh.material = on ? clockMatNight : clockMatDay;
    },
  };
}
