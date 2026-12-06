// The animations as poses over time (declarative: no frame is drawn by hand). Pose keys are read by rig.js.
// Each clip is a table of key values per frame; a channel can lag the body by sampling its table a frame or two earlier
// (the head, the free hand and the maça arrive late: overlapping action). Lengths in sheet px (the body is ~455 px tall),
// angles in rad. Views share the timing; per view only the amounts change (the side walks across the floor, the front and
// back waddle over the planted foot).
const TAU = Math.PI * 2;

// a table sampled at fractional frame t (Catmull-Rom; a loop wraps, a one-shot holds its ends)
function at(tab, t, loop) {
  const n = tab.length, i = Math.floor(t), f = t - i;
  const g = (k) => loop ? tab[((k % n) + n) % n] : tab[Math.max(0, Math.min(n - 1, k))];
  const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
  return p1 + .5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
}
const half = (h) => [...h, ...h];                         // a skip on one foot, then the same on the other
const shift = (tab, k) => tab.map((_, i) => tab[(i + k) % tab.length]);
const V = (view, o) => o[view] ?? o.front;                 // a per-view amount (back falls back to front)

// ---- walk: skip-hop, 16 frames at 14 fps. Per half: 0 step onto the foot, 1 down (squash), 2 push, 3-5 the hop in the
// air (rise, hang, fall), 6 land on the same foot (squash), 7 pass onto the other foot. Body heights follow a ballistic arc.
const WALK = {
  hipY: half([-12, -18, 0, 26, 42, 31, -8, 0]),
  sy:   half([.94, .9, 1.06, 1.05, 1, 1.04, .92, 1.01]),
  lean: half([-.07, -.11, -.12, -.08, -.05, -.04, -.09, -.07]),   // side: always tipped forward, deepest on the push
  air:  half([0, 0, 0, 1, 1, 1, 0, 0]),
  // foot A: x from the rest ankle (forward is -x on the side views), rel = how far it is lifted above riding with the hop,
  // roll: heel up (+) on the push and toe-off, toe up (-) reaching. Foot B is foot A half a cycle later.
  ax:   [-20, -11, -2, 3, 6, 6, 0, 9, 18, 14, 2, -14, -24, -28, -26, -23],
  arel: [0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 24, 34, 34, 26, 14, 4],
  aroll:[0, 0, .3, .55, .4, .15, 0, .15, .5, .7, .4, .1, -.05, -.15, -.15, -.08],
  speed: 9,                                                 // sheet px per frame the floor runs under her (side view)
};
const walkPose = (view, t) => {
  const g = (tab, lag = 0) => at(tab, t - lag, true), ph = (t) => TAU * t / 16;
  const side = view === 'side' || view === 'q34', s34 = view === 'q34';
  const kx = V(view, { side: 1, q34: .55, front: 0 }), kRel = V(view, { side: 1, q34: .85, front: .6 }), kRoll = V(view, { side: 1, q34: .7, front: .15 });
  const foot = (k) => {   // k: 0 for A, 8 for B
    const tt = t + k, air = at(WALK.air, t, true) > .5 ? at(WALK.hipY, t, true) + 2 : 0;
    const outX = view === 'side' || view === 'q34' ? 0 : (k ? 1 : -1) * Math.max(0, at(WALK.arel, tt, true)) * .08;   // the front's lifted foot splays a touch
    return { x: at(WALK.ax, tt, true) * kx + outX, y: Math.max(0, air + at(WALK.arel, tt, true) * kRel), roll: at(WALK.aroll, tt, true) * kRoll };
  };
  const waddle = Math.sin(TAU * (t + .5) / 16);            // + while foot A (screen-left on front and back) carries her
  const hipY = g(WALK.hipY) * V(view, { side: 1, q34: .95, front: .85 });
  const sy = 1 + (g(WALK.sy) - 1) * V(view, { side: 1, q34: .9, front: .85 });
  const lean = side ? g(WALK.lean) * (s34 ? .6 : 1) - (s34 ? .05 * waddle : 0) : -.06 * waddle;
  const swing = -Math.cos(ph(t - 1.2));                    // the free arm: back while her near foot steps forward
  const leanLag = side ? g(WALK.lean, 2) * (s34 ? .6 : 1) : -.06 * Math.sin(TAU * (t - 1.5) / 16);
  return {
    hipX: side ? (s34 ? -5 * waddle : 0) : -9 * waddle, hipY, sy, sx: 1 + (1 - sy) * .7, lean,
    hy: .26 * (g(WALK.hipY) - g(WALK.hipY, 1.5)), hr: -.6 * (lean - leanLag) + (side ? 0 : .05 * Math.sin(TAU * (t - 2) / 16)),
    legA: foot(0), legB: foot(8),
    arm: { swing: swing * V(view, { side: .5, q34: .32, front: .1, back: -.1 }), reach: .93 - .06 * Math.max(0, swing) - .04 * at(WALK.air, t - 1, true),
      wrist: .45 * (Math.cos(ph(t - 2.7)) - Math.cos(ph(t - 1.2))) * V(view, { side: 1, q34: .7, front: .3, back: -.3 }) },
    grip: { follow: 1, lift: 16, rot: .025 * Math.sin(ph(2 * (t - 2))) }, shY: 0,
    maca: .045 * Math.sin(ph(2 * (t - 2.2))) * V(view, { side: 1, q34: .8, front: .5 }),   // the pole rocks with each hop, two frames late
  };
};

// ---- idle: breathing, 12 frames at 10 fps; the chest leads, the free hand follows a frame late, the head two
const idlePose = (view, t) => {
  const b = (lag = 0) => Math.sin(TAU * (t - lag) / 12);
  return {
    hipY: .8 * b(), sy: 1 + .028 * b(), sx: 1 - .014 * b(), lean: .012 * b(1), hipX: view === 'side' ? 0 : 1.2 * Math.sin(TAU * t / 12 + 1),
    hy: 2.2 * (b() - b(2)), hr: .02 * b(2) * (view === 'side' ? -1 : 1),
    arm: { swing: .035 * b(1), reach: 1 - .02 * b(1), wrist: .07 * b(2) },
    grip: { follow: 0 }, shY: -1.2 * b(), legA: {}, legB: {},
  };
};

// ---- one-shot clips as key tables (front amounts; per-view tables override)
const LIFT = {   // 13 frames at 12 fps: 1-2 anticipation (hips first), 3-4 up (body, then fist), 5 overshoot, 6-9 hold, 10-12 down
  n: 13, fps: 12, hold: [6, 9],
  hipY: [0, -8, -18, 4, 10, 7, 4, 5.5, 4, 2.5, -6, -10, 0],
  sy:   [1, .95, .9, 1.07, 1.09, 1.05, 1.03, 1.04, 1.03, 1.02, .97, .95, 1],
  lean: { front: [0, -.03, -.06, .03, .07, .09, .075, .085, .075, .065, 0, -.03, 0], side: [0, -.05, -.1, .02, .07, .1, .085, .095, .085, .075, -.02, -.05, 0] },
  shY:  [0, 3, 5, -6, -11, -13, -11, -12, -11, -10, -2, 2, 0],
  lift: [0, -4, -8, 62, 106, 122, 116, 119, 116, 113, 40, -6, 0],
  gdx:  { front: [0, 0, 0, -6, -10, -11, -10, -10, -10, -10, -4, 0, 0], side: [0, 3, 5, -10, -17, -19, -18, -18, -18, -18, -8, 2, 0] },
  grot: [0, .02, .04, -.06, -.1, -.08, -.08, -.085, -.08, -.075, -.03, .02, 0],
  maca: [0, .015, .03, .02, -.02, -.045, -.02, .01, .02, .01, -.03, .03, 0],
  hy:   [0, 3, 7, 3, -3, -6, -5, -5.5, -5, -4.5, 2, 4, 0],
  hr:   { front: [0, .02, .05, 0, -.05, -.08, -.07, -.075, -.07, -.065, 0, .03, 0], side: [0, .04, .07, .02, -.06, -.1, -.09, -.095, -.09, -.085, 0, .04, 0] },
  swing:{ front: [0, .05, .1, -.05, -.16, -.2, -.17, -.18, -.17, -.16, -.05, .04, 0], side: [0, .1, .18, -.1, -.3, -.36, -.32, -.33, -.32, -.3, -.08, .08, 0] },
  reach:[1, .97, .94, .9, .86, .85, .86, .855, .86, .865, .93, .98, 1],
  wrist:[0, .05, .1, -.05, -.15, -.25, -.2, -.22, -.2, -.18, -.05, .05, 0],
  roll: [0, 0, 0, .15, .3, .25, .2, .22, .2, .18, 0, 0, 0],
};
const SHOOT = {   // 12 frames at 12 fps: 1-2 crouch, 3-4 spring up, 5 fire at the top (recoil), 6 fall, 7 land, 8-11 settle
  n: 12, fps: 12, fire: 5,
  hipY: [0, -14, -26, 14, 34, 40, 22, -20, -6, 2, -1, 0],
  sy:   [1, .92, .86, 1.12, 1.08, 1.04, 1.03, .88, 1.03, 1.01, 1, 1],
  lean: { front: [0, -.03, -.05, .02, .05, .07, .05, -.03, .01, 0, 0, 0], side: [0, -.06, -.12, -.04, .04, .1, .07, -.06, .01, .01, 0, 0] },
  shY:  [0, 4, 7, -8, -12, -10, -6, 4, 1, 0, 0, 0],
  lift: [0, -6, -12, 70, 112, 124, 100, 36, 12, 4, 0, 0],
  gdx:  { front: [0, 0, 0, -4, -8, -6, -4, 0, 0, 0, 0, 0], side: [0, 4, 8, -14, -22, -16, -10, -4, 0, 0, 0, 0] },
  grot: [0, .03, .06, -.05, -.1, -.06, -.03, .02, 0, 0, 0, 0],
  maca: { front: [0, .02, .04, -.02, -.05, .04, .03, .02, -.01, .005, 0, 0], side: [0, .03, .06, -.04, -.08, .05, .03, .03, -.015, .005, 0, 0] },
  hy:   [0, 4, 10, 4, -4, -8, -5, 6, 9, 2, 0, 0],
  hr:   [0, .03, .06, 0, -.06, -.1, -.06, .05, .06, 0, 0, 0],
  swing:{ front: [0, .05, .1, -.1, -.25, -.3, -.22, -.02, .05, .01, 0, 0], side: [0, -.2, -.4, .2, .5, .55, .35, -.1, -.15, -.03, 0, 0] },
  reach:[1, .95, .9, .92, .88, .86, .9, .95, .98, 1, 1, 1],
  wrist:[0, .1, .18, -.05, -.2, -.3, -.2, .05, .1, .02, 0, 0],
  // feet: on the toes as she springs, tucked up in the air, flat again on landing
  fy:   [0, 0, 0, 0, 36, 50, 26, 0, 0, 0, 0, 0],
  roll: [0, 0, 0, .5, .4, .3, .2, 0, 0, 0, 0, 0],
  fxA:  [0, 0, 0, -2, -6, -8, -5, 0, 0, 0, 0, 0], fxB: [0, 0, 0, 4, 8, 10, 6, 0, 0, 0, 0, 0],
};
const JUMP = {   // 10 frames at 12 fps: a happy hop with the maça up a little and the free arm thrown up
  n: 10, fps: 12,
  hipY: [0, -16, 10, 36, 46, 30, -16, 4, -2, 0],
  sy:   [1, .9, 1.1, 1.06, 1, 1.04, .9, 1.03, .99, 1],
  lean: { front: [0, -.02, .02, .04, .05, .03, -.02, .01, 0, 0], side: [0, -.08, -.02, .03, .05, .02, -.06, -.01, 0, 0] },
  shY:  [0, 3, -5, -9, -10, -7, 2, 0, 0, 0],
  lift: [0, -6, 40, 70, 78, 60, 10, 4, 0, 0],
  gdx:  { front: [0, 0, -3, -5, -5, -4, 0, 0, 0, 0], side: [0, 3, -6, -10, -10, -8, 0, 0, 0, 0] },
  grot: [0, .02, -.03, -.05, -.05, -.04, .02, 0, 0, 0],
  maca: [0, .02, -.02, -.04, -.02, .02, .04, -.015, .005, 0],
  hy:   [0, 4, 3, -4, -6, -3, 7, 3, 0, 0],
  hr:   [0, .03, 0, -.04, -.06, -.03, .05, .01, 0, 0],
  swing:{ front: [0, .08, -.22, -.45, -.52, -.38, -.06, .04, 0, 0], side: [0, -.25, .6, 1.2, 1.35, .95, .1, -.05, 0, 0] },   // front: out and up a little (a wide swing flattens the sleeve)
  reach:[1, .95, .9, .85, .82, .88, .96, 1, 1, 1],
  wrist:[0, .1, -.2, -.35, -.3, -.1, .15, .05, 0, 0],
  fy:   [0, 0, 0, 36, 52, 30, 0, 0, 0, 0],
  roll: [0, 0, .5, .3, .2, .15, 0, 0, 0, 0],
  fxA:  [0, 0, 0, -4, -6, -4, 0, 0, 0, 0], fxB: [0, 0, 0, 5, 8, 5, 0, 0, 0, 0],
};
// a one-shot table clip as a pose: per-view tables where given (q34 mixes front and side), lags for head, hand and maça
function keyed(C, view, t) {
  const pick = (k) => { const o = C[k]; if (!o || Array.isArray(o)) return (t) => at(o ?? [0], t, false);
    if (view === 'q34') return (t) => .5 * at(o.front, t, false) + .5 * at(o.side, t, false);
    return (t) => at(V(view, o), t, false); };
  const g = (k, lag = 0) => pick(k)(t - lag);
  const sy = g('sy'), side = view === 'side' || view === 'q34', mirror = view === 'back' ? -1 : 1;
  const fy = C.fy ? g('fy') : 0, roll = g('roll') * (side ? 1 : .2);
  const kx = view === 'side' ? 1 : view === 'q34' ? .6 : 0;
  return {
    hipY: g('hipY'), sy, sx: 1 + (1 - sy) * .72, lean: g('lean') * mirror, shY: g('shY'),
    hy: g('hy', 1), hr: g('hr', 1) * mirror,
    grip: { follow: 1, lift: g('lift'), dx: g('gdx') * mirror, rot: g('grot') * mirror }, maca: g('maca', 1) * mirror,
    arm: { swing: g('swing', 1) * mirror, reach: g('reach', 1), wrist: g('wrist', 2) * mirror },
    legA: { x: (C.fxA ? g('fxA') * kx : 0) - (side ? 0 : fy * .06), y: fy, roll },
    legB: { x: (C.fxB ? g('fxB') * kx : 0) + (side ? 0 : fy * .06), y: fy * (side ? .85 : 1), roll },
  };
}

export const ANIMS = {
  idle: { n: 12, fps: 10, loop: true, pose: idlePose },
  // idle's first frame with the eyes shut: a game shows it in place of idle frames 1-2 (its pose matches them)
  blink: { n: 1, fps: 0, pose: (view) => ({ ...idlePose(view, 0), blink: true }) },
  walk: { n: 16, fps: 14, loop: true, pose: walkPose },
  lift: { n: LIFT.n, fps: LIFT.fps, hold: LIFT.hold, pose: (view, t) => keyed(LIFT, view, t) },
  shoot: { n: SHOOT.n, fps: SHOOT.fps, fire: SHOOT.fire, pose: (view, t) => keyed(SHOOT, view, t) },
  jump: { n: JUMP.n, fps: JUMP.fps, pose: (view, t) => keyed(JUMP, view, t) },
};
export const ANIM_ORDER = ['idle', 'blink', 'walk', 'lift', 'shoot', 'jump'];
export const poseAt = (name, view, k) => ANIMS[name].pose(view, k);
// walk speed (sheet px per second) a game moves her at so a planted foot stays put on the floor
export const walkSpeed = (view) => WALK.speed * (view === 'side' ? 1 : view === 'q34' ? .55 : 0) * ANIMS.walk.fps;
