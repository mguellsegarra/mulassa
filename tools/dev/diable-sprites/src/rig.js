// Cut-out rig of the diable: the layers cut from the approved sheet (../pieces, tools/cut.py) drawn in a pose.
// Trousers and sleeves are meshes that bend (two-bone IK: hip or shoulder, a rounded knee or elbow, ankle or wrist);
// feet, gloves, the head and the torso are rigid. A pose is declarative (anim.js), every length in sheet px, angles in rad:
//   body:  hipX, hipY (up), lean, sx, sy (squash round the hip); head: hx, hy, hr (on top of the body's)
//   feet:  legA / legB { x, y (lift), roll (> 0 heel up round the toe, < 0 toe up round the heel) } from the rest ankle
//   free arm: arm { swing (round the shoulder), reach (< 1 bends the elbow), wrist }
//   maça: grip { dx, lift, rot (the fist), follow (0..1: how much the fist rides with the body) }, maca (its tilt), shY
// The maça hangs from the fist, near upright (its rest tilt is the sheet's); its foot never goes under the floor.
export const VIEWS = ['front', 'q34', 'side', 'back'];
export const GROUND = 508;
const HIP_Y = 396;

// Per view: z order (first = furthest), the cell's centre column, the maça's rest tilt (the sheet's slant, mirrored for her
// left hand), and how each limb bends: bow (1 = in the picture plane; less = towards the camera, so it foreshortens),
// knee/elbow side (+1 = to the left of hip->ankle), how far it may stretch. fistLeads: the fist holds the pole and the
// sleeve reaches for it; on the back the sleeve leads and the glove (seen from behind) follows the forearm.
// The maça is in her left hand (cut.py): screen-right on the front, the near hand on three-quarter and side (the free
// arm hangs behind the body there), screen-left on the back.
const CFG = {
  front: { ax: 384, tilt: .0645, order: ['foot_b', 'leg_b', 'foot_a', 'leg_a', 'sleeve_hold', 'torso', 'hand', 'arm_free', 'head', 'maca', 'fist'],
    leg: { bow: .3, a: 1, b: -1 }, hold: { bow: .35, side: 1, max: 1.12, fistLeads: true }, free: { bow: .35, side: 1 } },
  q34: { ax: 646, tilt: .05, order: ['hand', 'arm_free', 'foot_b', 'leg_b', 'foot_a', 'leg_a', 'torso', 'sleeve_hold', 'head', 'maca', 'fist'],
    leg: { bow: .75, a: 1, b: 1 }, hold: { bow: .6, side: 1, max: 1.12, fistLeads: true }, free: { bow: .5, side: 1 } },
  side: { ax: 918, tilt: -.072, order: ['hand', 'arm_free', 'foot_b', 'leg_b', 'foot_a', 'leg_a', 'torso', 'sleeve_hold', 'head', 'maca', 'fist'],
    leg: { bow: 1, a: 1, b: 1 }, hold: { bow: .8, side: -1, max: 1.15, fistLeads: true }, free: { bow: 1, side: -1 } },
  // back: the maça and her left arm are on the far side of the body, so the raised arm goes behind the jacket and the hood
  back: { ax: 1182, tilt: -.0645, order: ['maca', 'foot_a', 'leg_a', 'foot_b', 'leg_b', 'fist', 'sleeve_hold', 'torso', 'hand', 'arm_free', 'head'],
    leg: { bow: .3, a: 1, b: -1 }, hold: { bow: .5, side: -1, max: 1.12, fistLeads: false }, free: { bow: .35, side: -1 } },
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
    rig.views[v] = { ...CFG[v], ...cuts[v], pieces };
  }));
  return rig;
}

const rot = (p, c, a) => { const s = Math.sin(a), k = Math.cos(a), x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * k - y * s, c[1] + x * s + y * k]; };
const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]), lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const perp = (a) => [-a[1], a[0]];

// A limb from R to A: two equal bones, the joint pushed to `side` by `bow` of what rigid bones would need; the corner
// rounded. Returns the reached end, the joint, and the path sampled by arc length (for the mesh).
export function limb(R, A, L, { bow = 1, side = 1, max = 1.06, fold = 1 } = {}) {
  let d = sub(A, R), dl = len(d) || 1e-6;
  if (dl > L * max) { A = add(R, mul(d, L * max / dl)); d = sub(A, R); dl = L * max; }
  // fold caps the knee's bend (sin of the thigh's angle off the chord); past it the limb squashes instead (chunky trousers fold badly)
  const u = mul(d, 1 / dl), h = dl < L ? Math.min(Math.sqrt((L / 2) ** 2 - (dl / 2) ** 2), L / 2 * fold) * bow : 0;
  const K = add(lerp(R, A, .5), mul(perp(u), h * side));
  const c = .42, M1 = lerp(R, K, 1 - c), M2 = lerp(K, A, c);   // straight thigh, rounded knee, straight shin
  const pts = [];
  for (let i = 0; i <= 8; i++) pts.push(lerp(R, M1, i / 8));
  for (let i = 1; i <= 16; i++) { const t = i / 16; pts.push(add(add(mul(M1, (1 - t) ** 2), mul(K, 2 * t * (1 - t))), mul(M2, t * t))); }
  for (let i = 1; i <= 8; i++) pts.push(lerp(M2, A, i / 8));
  const acc = [0]; for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + len(sub(pts[i], pts[i - 1])));
  return { R, A, K, pts, acc, total: acc[acc.length - 1], L };
}
// position and unit tangent at fraction s of the rest length (outside 0..1 it runs on straight, at rest scale)
function along(P, s) {
  const { pts, acc, total, L } = P, n = pts.length - 1;
  if (s <= 0) { const t = mul(sub(pts[1], pts[0]), 1 / (len(sub(pts[1], pts[0])) || 1)); return [add(pts[0], mul(t, s * L)), t]; }
  if (s >= 1) { const t = mul(sub(pts[n], pts[n - 1]), 1 / (len(sub(pts[n], pts[n - 1])) || 1)); return [add(pts[n], mul(t, (s - 1) * L)), t]; }
  const a = s * total; let i = 1; while (i < n && acc[i] < a) i++;
  const seg = sub(pts[i], pts[i - 1]), sl = len(seg) || 1, f = (a - acc[i - 1]) / sl;
  return [add(pts[i - 1], mul(seg, f)), mul(seg, 1 / sl)];
}

// one triangle of a texture: src corners s -> canvas corners d (exact affine, so neighbours meet with no step), clip grown by e
function tri(ctx, im, s, d, e) {
  const cx = (d[0][0] + d[1][0] + d[2][0]) / 3, cy = (d[0][1] + d[1][1] + d[2][1]) / 3;
  ctx.save(); ctx.beginPath();
  d.forEach((p, i) => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; ctx[i ? 'lineTo' : 'moveTo'](p[0] + dx / l * e, p[1] + dy / l * e); });
  ctx.closePath(); ctx.clip();
  const [[x0, y0], [x1, y1], [x2, y2]] = s, [[u0, v0], [u1, v1], [u2, v2]] = d;
  const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
  const a = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) / det, c = ((u2 - u0) * (x1 - x0) - (u1 - u0) * (x2 - x0)) / det;
  const b = ((v1 - v0) * (y2 - y0) - (v2 - v0) * (y1 - y0)) / det, dd = ((v2 - v0) * (x1 - x0) - (v1 - v0) * (x2 - x0)) / det;
  ctx.transform(a, b, c, dd, u0 - a * x0 - c * y0, v0 - b * x0 - dd * y0);
  ctx.drawImage(im, 0, 0); ctx.restore();
}
// a piece bent along a limb path: its rest axis root->end laid on the path, rows every few sheet px
function bent(ctx, p, P, e) {
  const u0 = sub(p.end, p.root), L = len(u0), u = mul(u0, 1 / L), n = perp(u), k = 2;   // texture px per sheet px
  const corners = [[p.x, p.y], [p.x + p.w / 2, p.y], [p.x, p.y + p.h / 2], [p.x + p.w / 2, p.y + p.h / 2]].map(q => sub(q, p.root));
  const ss = corners.map(q => (q[0] * u[0] + q[1] * u[1]) / L), ws = corners.map(q => q[0] * n[0] + q[1] * n[1]);
  const s0 = Math.min(...ss), s1 = Math.max(...ss), w0 = Math.min(...ws), w1 = Math.max(...ws);
  const rows = Math.max(2, Math.ceil((s1 - s0) * L / 4));
  const src = (s, w) => { const q = add(add(p.root, mul(u, s * L)), mul(n, w)); return [(q[0] - p.x) * k, (q[1] - p.y) * k]; };
  const dst = (s, w) => { const [c, t] = along(P, s); return add(c, mul(perp(t), w)); };
  let prev = null;
  for (let i = 0; i <= rows; i++) {
    const s = s0 + (s1 - s0) * i / rows, row = { s: [src(s, w0), src(s, w1)], d: [dst(s, w0), dst(s, w1)] };
    if (prev) {
      tri(ctx, p.img, [prev.s[0], prev.s[1], row.s[1]], [prev.d[0], prev.d[1], row.d[1]], e);
      tri(ctx, p.img, [prev.s[0], row.s[1], row.s[0]], [prev.d[0], row.d[1], row.d[0]], e);
    }
    prev = row;
  }
}

// Draws the diable in pose P with her feet's floor at (ox, oy) of ctx, `scale` canvas px per sheet px.
// Returns the carretilla's mouth (tip), both soles (bottom centres) and, for checks, the joints (canvas px).
export function drawDiable(ctx, rig, view, P, scale, ox, oy) {
  const V = rig.views[view], pc = V.pieces, m = rig.maca;
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, ox - V.ax * scale, oy - GROUND * scale);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const M = ctx.getTransform(), e = .9 / scale;
  // the body: squash round the hip, lean, then the hip moved
  const hip = [pc.torso.pivot[0], HIP_Y], sx = P.sx ?? 1, sy = P.sy ?? 1, lean = P.lean || 0, T = [P.hipX || 0, -(P.hipY || 0)];
  const B = (p) => add(rot([hip[0] + (p[0] - hip[0]) * sx, hip[1] + (p[1] - hip[1]) * sy], hip, lean), T);
  const inBody = (fn) => { ctx.save(); ctx.translate(T[0], T[1]); ctx.translate(hip[0], hip[1]); ctx.rotate(lean); ctx.scale(sx, sy); ctx.translate(-hip[0], -hip[1]); fn(); ctx.restore(); };
  const piece = (p, name) => ctx.drawImage((name && pc[name] ? pc[name] : p).img, p.x, p.y, p.w / 2, p.h / 2);
  const around = (pv, a, at, draw) => { ctx.save(); ctx.translate(at[0], at[1]); ctx.rotate(a); ctx.translate(-pv[0], -pv[1]); draw(); ctx.restore(); };

  // feet: each sole rolls on its toe or heel; a foot never goes under the floor
  const feet = {}, legs = {};
  for (const s of ['a', 'b']) {
    const f = pc['foot_' + s], L = (s === 'a' ? P.legA : P.legB) || {}, roll = L.roll || 0, a = -roll;
    const piv = roll > 0 ? [f.toe, GROUND] : roll < 0 ? [f.heel, GROUND] : [(f.toe + f.heel) / 2, GROUND];
    const mv = [L.x || 0, -(L.y || 0)];
    const place = (q) => add(rot(q, piv, a), mv);
    const low = Math.max(place([f.toe, GROUND])[1], place([f.heel, GROUND])[1]);
    if (low > GROUND) mv[1] -= low - GROUND;
    const leg = pc['leg_' + s], root = B(leg.root);
    const path = limb(root, place(f.pivot), len(sub(leg.end, leg.root)), { bow: V.leg.bow, side: V.leg[s], max: 1.06, fold: .45 });
    const off = sub(path.A, place(f.pivot));   // a leg at full stretch drags the foot along
    feet[s] = { f, a, piv, mv: add(mv, off), sole: add(place([(f.toe + f.heel) / 2, GROUND]), off) };
    legs[s] = path;
  }
  // the free arm: the hand swung round the shoulder, the elbow bent by reach
  const fa = P.arm || {}, aF = pc.arm_free, shF = B(aF.root);
  const restW = sub(B(aF.end), shF), wF = add(shF, mul(rot(restW, [0, 0], fa.swing || 0), fa.reach ?? 1));
  const armF = limb(shF, wF, len(sub(aF.end, aF.root)), { bow: V.free.bow, side: V.free.side, max: 1.08 });
  const fore = (p) => Math.atan2(p.A[1] - p.K[1], p.A[0] - p.K[0]);
  const restFore = Math.atan2(aF.end[1] - aF.root[1], aF.end[0] - aF.root[0]);
  const handA = fore(armF) - restFore + (fa.wrist || 0);
  // the holding arm: the fist rides with the body by `follow`, lifted; the sleeve reaches its wrist from the shoulder
  const g = P.grip || {}, sh = pc.sleeve_hold, shH = add(B(sh.root), [0, P.shY || 0]), fist = pc.fist;
  const ride = mul(sub(B(V.grip), V.grip), g.follow ?? 1);
  let G, fistA, armH;
  const Lh = len(sub(sh.end, sh.root));
  if (V.hold.fistLeads) {
    G = add(add(V.grip, ride), [g.dx || 0, -(g.lift || 0)]); fistA = g.rot || 0;
    const W = add(G, rot(sub(fist.wrist, V.grip), [0, 0], fistA));
    armH = limb(shH, W, Lh, V.hold);
    G = add(G, sub(armH.A, W));   // out of reach: the fist stays in the hand
  } else {
    const W0 = add(add(V.wrist, ride), [g.dx || 0, -(g.lift || 0)]);
    armH = limb(shH, W0, Lh, V.hold);
    fistA = fore(armH) - Math.atan2(sh.end[1] - sh.root[1], sh.end[0] - sh.root[0]) + (g.rot || 0);
    G = add(armH.A, rot(sub(V.grip, V.wrist), [0, 0], fistA));
  }
  // the maça: hung from the grip at its tilt; if its foot would go under the floor the pole slides up through the fist
  const mA = V.tilt + (P.maca || 0), dist = (GROUND - V.grip[1]) / Math.cos(V.tilt);
  const gripImg = [m.foot[0], m.foot[1] - dist];
  let mT = G; { const foot = rot(add(G, [0, dist]), G, mA); if (foot[1] > GROUND) mT = add(G, [0, GROUND - foot[1]]); }
  const mPt = (q) => add(rot(sub(q, gripImg), [0, 0], mA), mT);

  for (const name of V.order) {
    if (name === 'maca') { around(gripImg, mA, mT, () => ctx.drawImage(m.img, 0, 0, m.w / 2, m.h / 2)); continue; }
    if (name === 'fist') { around(V.hold.fistLeads ? V.grip : V.wrist, fistA, V.hold.fistLeads ? G : armH.A, () => piece(fist)); continue; }
    if (name.startsWith('foot')) { const F = feet[name[5]]; ctx.save(); ctx.translate(F.mv[0], F.mv[1]); around(F.piv, F.a, F.piv, () => piece(F.f)); ctx.restore(); continue; }
    if (name.startsWith('leg')) { bent(ctx, pc[name], legs[name[4]], e); continue; }
    if (name === 'arm_free') { bent(ctx, aF, armF, e); continue; }
    if (name === 'sleeve_hold') { bent(ctx, sh, armH, e); continue; }
    if (name === 'hand') { around(pc.hand.pivot, handA, armF.A, () => piece(pc.hand)); continue; }
    if (name === 'head') {
      const pv = pc.head.pivot, at = add(B(pv), [P.hx || 0, P.hy || 0]);
      around(pv, lean + (P.hr || 0), at, () => piece(pc.head, P.blink && pc.head_blink ? 'head_blink' : null));
      continue;
    }
    inBody(() => piece(pc[name]));
  }
  const X = (p) => { const t = M.transformPoint({ x: p[0], y: p[1] }); return [t.x, t.y]; };
  const out = {
    tip: X(mPt(m.tip)), soles: [X(feet.a.sole), X(feet.b.sole)],
    joints: { hip: X(add(hip, T)), head: X(add(B(pc.head.pivot), [P.hx || 0, P.hy || 0])), fist: X(G), poleFoot: X(mPt(m.foot)),
      hand: X(armF.A), elbow: X(armF.K), kneeA: X(legs.a.K), kneeB: X(legs.b.K), ankleA: X(legs.a.A), ankleB: X(legs.b.A),
      stretch: Math.max(...[legs.a, legs.b, armF, armH].map(p => len(sub(p.A, p.R)) / p.L)) },
  };
  ctx.restore();
  return out;
}
