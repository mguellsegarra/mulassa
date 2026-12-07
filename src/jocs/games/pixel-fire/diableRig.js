// Mesh-deformed cut-out rig of «A Cap gros»: every part is a grid and a pose bends it, so nothing turns as a rigid card:
// the body squashes and curves, the skirt's hem swings and flares, the hood's horns and the ponytail flop, the arms and
// legs are rubber hoses, the pole whips. This file is only the maths (no DOM, no garbage per point): the game (sprite.js)
// and the viewer (tools/dev/diable-sprites/src/rig-a.js) both bend their grids with it. A pose is declarative
// (diableAnim.js), lengths in the view's px (670x792, floor at 768), angles in rad, + clockwise. 0 is the approved drawing:
//   body:  x, y (up), lean, bend (the top curved sideways, px), sy (squash round the hip; width keeps the volume),
//          hem (px the skirt's hem swings), flare (it widens, 0.1 = 10 %)
//   head:  hx, hy (+ down, on top of the body), hr, hsy; lx, ly (the face turns inside the hood, px)
//   horns: hornL, hornR; ponytail: tail (at the band), tailTip (more towards the tip)
//   legA / legB: { x, y (lift), roll (> 0 heel up round the toe, < 0 toe up round the heel), bow (the knee, px) }
//   free arm: arm (turn at the shoulder), armLen (stretch), armBow (px), wrist
//   maça arm: hold { follow (0..1 the fist rides with the body), dx, dy (+ down) }, holdBow
//   maça: maca (its tilt, the fist turns with it), slide (run up through the fist), flex (px the head lags); blink
// A view `V` is its pieces' boxes and pivots plus grip, spike, tilt, hand and tailEnd (view px).
export const VIEWS = ['front', 'q34', 'side', 'back'];
export const GROUND = 768;
export const BODY = 689; // horns to soles
const POLE_FOOT = 761; // the pole's butt at rest
// The maça is held short so the balls stay in view (the owner, 7 Dec 2026): CUT px come out of the plain shaft between
// the head and the fist, the head and carretilla untouched. LEAN_OUT
// opens it a hair so its head clears the hood
const CUT = 120, LEAN_OUT = .05, SHAFT_TOP = 165, SHAFT_BOTTOM = 500;

// the face inside the hood (centre, radii), which only the views that show it turn. The horns' roots come with the parts
const FACE = { front: [268, 380, 138, 128], q34: [243, 385, 120, 130] };

// Math.hypot makes garbage in V8 and this runs per point
const len = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// The suit mask: the red suit, arms and mittens included, takes the colla's colour; face, hair, shoes and maça do not.
// The art is flat, so the suit is simply "red with next to no green or blue" (hair is browner). The dark line art counts
// too: the game's shader leaves its darkest pixels as drawn and tints the blend between line and cloth.
export const suitMask = (name) => (name.startsWith('foot') || name === 'maca' ? null
  : (r, g, b) => (r > 30 ? Math.round(255 * smooth(.42, .3, Math.max(g, b) / r)) : 0));

// the point being mapped (view px), in and out. A typed array, so V8 boxes no number on its way: this runs per point
export const pt = new Float64Array(2);
const put = (x, y) => { pt[0] = x; pt[1] = y; };

// ---- the pose's constants, set by prepare() and read by every point of that pose
let V, P, roots, face, mid;
let hipX, hipY, bx, by, lean, bend, sy, sx, H;
let neckX, neckY, NX, NY, hc, hs, hsx, hsy;
let bandX, bandY, tailLen;
let top, bottom, midX, halfW;
const leg = () => ({ pvX: 0, pvY: 0, x: 0, y: 0, c: 1, s: 0, sink: 0, h0X: 0, h0Y: 0, a0Y: 0, dX: 0, dY: 0, bow: 0 });
const LEGS = { a: leg(), b: leg() };
const NONE = {};
// hose: a part's axis root -> end laid from `from` along an angle, stretched in the shaft only, bowed
const hose = () => ({ rx: 0, ry: 0, ux: 0, uy: 0, L: 1, fx: 0, fy: 0, c: 1, s: 0, stretch: 1, bow: 0 });
const ARM = hose(), SLEEVE = hose();
let wristX, wristY, wrist, endX, endY, ea;
let g0X, g0Y, GX, GY, fistC, fistS;
let t0s, t0c, poleC, poleS, slide, flex, shaftUp;

// the upper body: squash round the hip, the upper part curved by `bend`, then lean and move
function body() {
  const x = pt[0], y = pt[1];
  const h = (hipY - y) / H, c = Math.cos(lean), s = Math.sin(lean);
  const u = (x - hipX) * sx + bend * h * Math.abs(h), v = (y - hipY) * sy;
  put(hipX + bx + u * c - v * s, hipY - by + u * s + v * c);
}
function setHose(h, rx, ry, ex, ey, fx, fy, angle, stretch, bow) {
  const dx = ex - rx, dy = ey - ry, L = Math.hypot(dx, dy);
  h.rx = rx; h.ry = ry; h.L = L; h.ux = dx / L; h.uy = dy / L; h.fx = fx; h.fy = fy;
  h.c = Math.cos(angle); h.s = Math.sin(angle); h.stretch = stretch; h.bow = bow;
}
function alongHose(h) {
  const x = pt[0], y = pt[1];
  const a = ((x - h.rx) * h.ux + (y - h.ry) * h.uy) / h.L;
  const d = -(x - h.rx) * h.uy + (y - h.ry) * h.ux + h.bow * Math.sin(Math.PI * clamp(a / .85));
  const along = a * h.L + (h.stretch - 1) * h.L * clamp(a / .72);
  put(h.fx + h.c * along - h.s * d, h.fy + h.s * along + h.c * d);
}
function foot(L) {
  const x = pt[0], y = pt[1];
  const u = x - L.pvX, v = y - L.pvY;
  put(L.pvX + L.x + u * L.c - v * L.s, L.pvY - L.y + u * L.s + v * L.c - L.sink);
}
function legPoint(L) {
  const x = pt[0], y = pt[1];
  const t = clamp((y - L.h0Y) / (L.a0Y - L.h0Y));
  foot(L); // the bottom is glued to the shoe, turned with it
  put((x + L.dX) * (1 - t) + pt[0] * t + L.bow * Math.sin(Math.PI * t), (y + L.dY) * (1 - t) + pt[1] * t);
}
// head: rides the neck, with its own lag, turn and squash; horns bend from their roots, the face turns a little
function head() {
  const x = pt[0], y = pt[1];
  let qx = x, qy = y;
  for (let i = 0; i < roots.length; i++) {
    // only the horn bends, above its root and out from the crown: the hood between them keeps its round
    const r = roots[i], w = smooth(r[1] + 10, r[1] - 80, y)
      * (roots.length > 1 ? smooth(60, 100, i ? x - mid : mid - x) : smooth(95, 50, Math.abs(x - r[0])));
    const a = ((i ? P.hornR : P.hornL) || 0) * w;
    if (a) {
      const c = Math.cos(a), s = Math.sin(a), u = qx - r[0], v = qy - r[1];
      qx = r[0] + u * c - v * s; qy = r[1] + u * s + v * c;
    }
  }
  if (face) {
    const w = smooth(1.12, .45, len((x - face[0]) / face[2], (y - face[1]) / face[3]));
    qx += (P.lx || 0) * w; qy += (P.ly || 0) * w;
  }
  const u = (qx - neckX) * hsx, v = (qy - neckY) * hsy;
  put(NX + u * hc - v * hs, NY + u * hs + v * hc);
}
// ponytail: tied to the head, the band holds and the rest swings more the further it is
function ponytail() {
  const u = pt[0] - bandX, v = pt[1] - bandY, r = len(u, v) / tailLen;
  const a = (P.tail || 0) * smooth(.12, .5, r) + (P.tailTip || 0) * Math.min(1.2, r * r);
  const c = Math.cos(a), s = Math.sin(a);
  put(bandX + u * c - v * s, bandY + u * s + v * c);
  head();
}
// torso: the hem swings and flares, the collar stays under the head
function torso() {
  const x = pt[0], y = pt[1];
  const low = Math.pow(smooth(top + 55, bottom, y), 1.5), flare = P.flare || 0;
  put(midX + (x - midX) * (1 + flare * low) + (P.hem || 0) * low, y - Math.max(0, flare) * 55 * low * Math.abs(x - midX) / halfW);
  body();
  const collar = smooth(top + 75, top, y);
  pt[0] += (P.hx || 0) * collar; pt[1] += (P.hy || 0) * collar;
}
function armFree() { // the mitten flops round the wrist
  const x = pt[0], y = pt[1];
  const fx = ARM.rx, fy = ARM.ry;
  const a = ((x - fx) * (endX - fx) + (y - fy) * (endY - fy)) / (ea * ea);
  const w = wrist * smooth(.6, .86, a), c = Math.cos(w), s = Math.sin(w), u = x - wristX, v = y - wristY;
  put(wristX + u * c - v * s, wristY + u * s + v * c);
  alongHose(ARM);
}
function fist() { const u = pt[0] - g0X, v = pt[1] - g0Y; put(GX + u * fistC - v * fistS, GY + u * fistS + v * fistC); }
function armHold() { // the hand keeps its shape round the grip, the sleeve takes the stretch
  const x = pt[0], y = pt[1];
  const w = smooth(66, 36, len(x - g0X, y - g0Y));
  if (w >= 1) { fist(); return; }
  alongHose(SLEEVE);
  const ax = pt[0], ay = pt[1];
  put(x, y);
  fist();
  put(ax + (pt[0] - ax) * w, ay + (pt[1] - ay) * w);
}
// the maça turns round the fist, its shaft cut short above it
function pole() {
  const x = pt[0], y = pt[1];
  const cut = CUT * clamp((SHAFT_BOTTOM - y) / (SHAFT_BOTTOM - SHAFT_TOP));
  const qx = x - t0s * cut, qy = y + t0c * cut;
  const up = Math.max(0, g0Y - qy) / shaftUp;
  const u = qx - (g0X - t0s * slide) + flex * up * up, v = qy - (g0Y + t0c * slide);
  put(GX + u * poleC - v * poleS, GY + u * poleS + v * poleC);
}

const FOOT_A = () => foot(LEGS.a), FOOT_B = () => foot(LEGS.b);
const LEG_A = () => legPoint(LEGS.a), LEG_B = () => legPoint(LEGS.b);
// a part's name -> moves its rest point in `pt` to where the prepared pose puts it
export const PARTS = {
  head, head_blink: head, ponytail, torso, foot_a: FOOT_A, foot_b: FOOT_B, leg_a: LEG_A, leg_b: LEG_B,
  arm_free: armFree, arm_hold: armHold, fingers: fist, maca: pole,
};
// parts a pose only moves and turns whole: one quad is enough
export const RIGID = new Set(['foot_a', 'foot_b', 'fingers']);

// Sets the pose every PARTS function then maps with, until the next call
export function prepare(view, name, pose) {
  V = view; P = pose;
  const pc = V.pieces;
  hipX = pc.torso.pivot[0]; hipY = pc.torso.pivot[1]; neckX = pc.head.pivot[0]; neckY = pc.head.pivot[1];
  bx = P.x || 0; by = P.y || 0; lean = P.lean || 0; bend = P.bend || 0;
  sy = P.sy ?? 1; sx = 1 + (1 / sy - 1) * .8; H = hipY - neckY;
  roots = pc.head.horns; face = FACE[name]; mid = roots.length > 1 ? (roots[0][0] + roots[1][0]) / 2 : 0;

  put(neckX, neckY); body(); NX = pt[0] + (P.hx || 0); NY = pt[1] + (P.hy || 0);
  const ha = lean + (P.hr || 0) + Math.atan(2 * bend / H) * .5;
  hc = Math.cos(ha); hs = Math.sin(ha);
  hsy = P.hsy ?? 1 + (sy - 1) * .45; hsx = 1 + (1 / hsy - 1) * .8;
  bandX = pc.ponytail.pivot[0]; bandY = pc.ponytail.pivot[1];
  tailLen = Math.hypot(V.tailEnd[0] - bandX, V.tailEnd[1] - bandY);
  top = pc.torso.y; bottom = top + pc.torso.h; midX = pc.torso.x + pc.torso.w / 2; halfW = pc.torso.w / 2;

  // feet roll round toe or heel; legs are hoses from the hip (on the body) to the shoe
  for (const k of ['a', 'b']) {
    const f = pc[k === 'a' ? 'foot_a' : 'foot_b'], l = pc[k === 'a' ? 'leg_a' : 'leg_b'];
    const L = LEGS[k], Q = (k === 'a' ? P.legA : P.legB) || NONE, roll = Q.roll || 0;
    const base = f.y + f.h, left = f.x + 10, right = f.x + f.w - 10;
    L.pvX = roll > 0 ? left : roll < 0 ? right : f.x + f.w / 2; L.pvY = base;
    L.x = Q.x || 0; L.y = Q.y || 0; L.c = Math.cos(-roll); L.s = Math.sin(-roll); L.sink = 0;
    put(left, base); foot(L); const a = pt[1]; put(right, base); foot(L);
    L.sink = Math.max(0, Math.max(a, pt[1]) - base); // never under its floor
    L.h0X = l.pivot[0]; L.h0Y = l.pivot[1]; L.a0Y = f.pivot[1]; L.bow = Q.bow || 0;
    put(L.h0X, L.h0Y); body(); L.dX = pt[0] - L.h0X; L.dY = pt[1] - L.h0Y;
  }

  const free = pc.arm_free.pivot;
  endX = V.hand[0]; endY = V.hand[1]; ea = Math.hypot(endX - free[0], endY - free[1]);
  wristX = free[0] + (endX - free[0]) * .74; wristY = free[1] + (endY - free[1]) * .74; wrist = P.wrist || 0;
  put(free[0], free[1]); body();
  setHose(ARM, free[0], free[1], endX, endY, pt[0], pt[1], Math.atan2(endY - free[1], endX - free[0]) + lean + (P.arm || 0), P.armLen ?? 1, P.armBow || 0);

  const root = pc.arm_hold.pivot, h = P.hold || NONE, follow = h.follow ?? 1;
  g0X = V.grip[0]; g0Y = V.grip[1];
  put(g0X, g0Y); body();
  const tx = g0X + (pt[0] - g0X) * follow + (h.dx || 0), ty = g0Y + (pt[1] - g0Y) * follow + (h.dy || 0);
  put(root[0], root[1]); body();
  const Sx = pt[0], Sy = pt[1];
  const L0 = Math.hypot(g0X - root[0], g0Y - root[1]), stretch = clamp(Math.hypot(tx - Sx, ty - Sy) / L0, .72, 2.25);
  const ang = Math.atan2(ty - Sy, tx - Sx);
  GX = Sx + Math.cos(ang) * L0 * stretch; GY = Sy + Math.sin(ang) * L0 * stretch; // out of reach: the pole goes with the fist
  const tilt = (P.maca || 0) + Math.sign(V.tilt) * LEAN_OUT;
  // the fist turns with the pole, and a bit with its arm so the wrist does not kink
  const rest = ang - Math.atan2(g0Y - root[1], g0X - root[0]) - lean, swung = Math.atan2(Math.sin(rest), Math.cos(rest));
  fistC = Math.cos(tilt + .3 * swung); fistS = Math.sin(tilt + .3 * swung);
  setHose(SLEEVE, root[0], root[1], g0X, g0Y, Sx, Sy, ang, stretch, P.holdBow || 0);

  // the maça's butt never goes under the floor (the pole runs up through the fist instead)
  const t0 = V.tilt * Math.PI / 180;
  t0s = Math.sin(t0); t0c = Math.cos(t0); poleC = Math.cos(tilt); poleS = Math.sin(tilt);
  shaftUp = g0Y - V.spike[1] - CUT * t0c; flex = P.flex || 0; slide = P.slide || 0;
  put(g0X - Math.tan(t0) * (POLE_FOOT - g0Y), POLE_FOOT); pole();
  if (pt[1] > POLE_FOOT) slide += (pt[1] - POLE_FOOT) / Math.cos(t0 + tilt);
}
export const fistAt = () => [GX, GY], neckAt = () => [NX, NY];
