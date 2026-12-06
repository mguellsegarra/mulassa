// Cut-out rig of the diable: the layers cut from the approved sheet (../pieces, tools/cut.py) drawn in a pose.
// A pose is declarative (anim.js): { air, contact, sx, sy, lean, headRot, headDy, lift, armF, legA, legB, blink }.
// The maça (tools/maca.py) is held by the fist: it stays upright and moves with the hand, so lifting it is the arm rising.
// Lengths are the sheet's pixels; the sheet's floor is GROUND.
export const VIEWS = ['front', 'q34', 'side', 'back'];
export const GROUND = 508;
export const LIFT = 92;   // how far a full lift raises the fist (and the maça)
const HIP_Y = 396;

// Per view: z order (first = furthest), the cell's centre column, the free arm's outward sign, how much the legs swing,
// which way the holding arm turns to rise and how much its drawn sleeve may stretch.
const CFG = {
  front: { order: ['leg_b', 'leg_a', 'sleeve_hold', 'arm_free', 'torso', 'head', 'maca', 'fist'], ax: 384, free: -1, swing: 0, knee: 1.4, up: 1, stretch: .22 },
  q34:   { order: ['leg_b', 'leg_a', 'arm_free', 'sleeve_hold', 'torso', 'head', 'maca', 'fist'], ax: 646, free: -1, swing: .5, up: 1, stretch: .22 },
  side:  { order: ['maca', 'sleeve_hold', 'leg_b', 'leg_a', 'torso', 'arm_free', 'head', 'fist'], ax: 918, free: .7, swing: 1, up: 1, stretch: .32 },
  back:  { order: ['maca', 'leg_a', 'leg_b', 'arm_free', 'sleeve_hold', 'torso', 'head', 'fist'], ax: 1182, free: 1, swing: 0, knee: 1.4, up: -1, stretch: .22 },
};

const img = (src) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });

export async function loadRig(base) {
  const cuts = await (await fetch(new URL('pieces/cuts.json', base))).json();
  const maca = await (await fetch(new URL('pieces/maca.json', base))).json();
  maca.img = await img(new URL('pieces/maca.png', base).href);
  const rig = { views: {}, maca };
  await Promise.all(VIEWS.map(async (v) => {
    const pieces = {}, names = Object.keys(cuts[v].pieces);
    if (v !== 'back') names.push('head_blink');
    await Promise.all(names.map(async (name) => {
      const p = cuts[v].pieces[name] ?? cuts[v].pieces.head;
      pieces[name] = { ...p, img: await img(new URL(`pieces/${v}/${name}.png`, base).href) };
    }));
    rig.views[v] = { ...CFG[v], pieces, grip: cuts[v].grip };
  }));
  return rig;
}

const rot = (p, c, a) => { const s = Math.sin(a), k = Math.cos(a), x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * k - y * s, c[1] + x * s + y * k]; };

// The sleeve's turn and stretch that raise the fist by `rise` (the arm rises in the view's direction; smallest turn).
function armFor(V, rise) {
  const S = V.pieces.sleeve_hold.pivot, G = V.grip, l = Math.max(0, rise / LIFT), k = 1 + V.stretch * l;
  const at = (a) => { const r = rot([S[0] + (G[0] - S[0]) * k, S[1] + (G[1] - S[1]) * k], S, a); return r; };
  if (rise <= 0) return { a: 0, k: 1, fist: G };
  let a = 0;
  for (; Math.abs(a) < 3; a += .004 * V.up) if (G[1] - at(a)[1] >= rise) break;
  return { a, k, fist: at(a) };
}

// Where a leg's sole is in a pose (its bottom centre, turned and lifted with the leg).
function sole(p, L) {
  const pv = p.pivot, base = [p.x + p.w / 4, GROUND];
  const q = rot([pv[0] + (base[0] - pv[0]), pv[1] + (base[1] - pv[1]) * (L?.sy ?? 1)], pv, L?.rot || 0);
  return [q[0], q[1] - (L?.up || 0)];
}

// Draws the diable in `pose` with her feet at (ox, oy) of ctx, `scale` canvas pixels per sheet pixel.
// Returns { tip } (the carretilla's mouth, canvas pixels) and { soles } (both soles, canvas pixels).
export function drawDiable(ctx, rig, view, P, scale, ox, oy) {
  const V = rig.views[view], pc = V.pieces;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, ox - V.ax * scale, oy - GROUND * scale);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  // front and back: the legs do not swing, so the free knee comes up higher to read as a skip
  const leg = (L) => ({ ...L, rot: (L?.rot || 0) * V.swing, up: (L?.up || 0) * (V.knee ?? 1) });
  const legs = { leg_a: leg(P.legA), leg_b: leg(P.legB) };
  // feet on the floor: the contact foot's sole sits on GROUND; `air` lifts her off it
  const sa = sole(pc.leg_a, legs.leg_a)[1], sb = sole(pc.leg_b, legs.leg_b)[1];
  const low = P.contact === 'a' ? sa : P.contact === 'b' ? sb : Math.max(sa, sb);
  ctx.translate(0, GROUND - low - (P.air || 0));
  const M = ctx.getTransform();
  const hip = [pc.torso.pivot[0], HIP_Y], sx = P.sx ?? 1, sy = P.sy ?? 1, lean = P.lean || 0;
  const body = (p) => rot([hip[0] + (p[0] - hip[0]) * sx, hip[1] + (p[1] - hip[1]) * sy], hip, lean);
  const arm = armFor(V, (P.lift || 0) * LIFT);
  const f1 = body(arm.fist), dx = f1[0] - V.grip[0], dy = f1[1] - V.grip[1];
  const piece = (name) => { const p = pc[name]; ctx.drawImage(p.img, p.x, p.y, p.w / 2, p.h / 2); };
  const around = (pv, tf, draw) => { ctx.save(); ctx.translate(pv[0], pv[1]); tf(); ctx.translate(-pv[0], -pv[1]); draw(); ctx.restore(); };
  const m = rig.maca;
  for (const name of V.order) {
    if (name === 'maca') {   // upright, the grip where the fist is; never below the floor
      ctx.save(); ctx.beginPath(); ctx.rect(-1e4, -1e4, 2e4, 1e4 + low + (P.air || 0) + 1); ctx.clip();   // the floor, in this frame
      ctx.drawImage(m.img, V.grip[0] - m.foot[0] + dx, GROUND - m.foot[1] + dy, m.w / 2, m.h / 2); ctx.restore(); continue;
    }
    if (name === 'fist') { ctx.save(); ctx.translate(dx, dy); piece('fist'); ctx.restore(); continue; }
    if (name.startsWith('leg')) {
      const L = legs[name];
      around(pc[name].pivot, () => { ctx.translate(0, -(L.up || 0)); ctx.rotate(L.rot || 0); ctx.scale(1, L.sy ?? 1); }, () => piece(name));
      continue;
    }
    ctx.save();
    ctx.translate(hip[0], hip[1]); ctx.rotate(lean); ctx.scale(sx, sy); ctx.translate(-hip[0], -hip[1]);
    if (name === 'sleeve_hold') {
      const S = pc.sleeve_hold.pivot, phi = Math.atan2(V.grip[1] - S[1], V.grip[0] - S[0]);
      around(S, () => { ctx.rotate(arm.a + phi); ctx.scale(arm.k, 1); ctx.rotate(-phi); }, () => piece(name));
    } else if (name === 'arm_free') around(pc.arm_free.pivot, () => ctx.rotate((P.armF || 0) * V.free), () => piece(name));
    else if (name === 'head') around(pc.head.pivot, () => { ctx.translate(0, P.headDy || 0); ctx.rotate(P.headRot || 0); }, () => piece(P.blink && pc.head_blink ? 'head_blink' : 'head'));
    else piece(name);
    ctx.restore();
  }
  const T = (p) => { const t = M.transformPoint({ x: p[0], y: p[1] }); return [t.x, t.y]; };
  const tip = T([V.grip[0] - m.foot[0] + m.tip[0] + dx, GROUND - m.foot[1] + m.tip[1] + dy]);
  const soles = [T(sole(pc.leg_a, legs.leg_a)), T(sole(pc.leg_b, legs.leg_b))];
  ctx.restore();
  return { tip, soles };
}
