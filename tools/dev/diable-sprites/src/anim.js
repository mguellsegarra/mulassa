// The animations as poses over time (declarative: no frame is drawn by hand). Pose keys are read by rig.js.
// Each clip is a table of key values per frame; a channel can lag the body by sampling its table a frame or two earlier
// (the head, the free hand and the maça arrive late: overlapping action). Lengths in sheet px (the body is ~455 px tall),
// angles in rad. Views share the timing; per view only the amounts change (the side walks across the floor, the front and
// back waddle over the planted foot).
import { at } from '../../../../src/jocs/games/pixel-fire/diableAnim.js';
const TAU = Math.PI * 2;

export { at };
const half = (h) => [...h, ...h];                         // a skip on one foot, then the same on the other
const shift = (tab, k) => tab.map((_, i) => tab[(i + k) % tab.length]);
const V = (view, o) => o[view] ?? o.front;                 // a per-view amount (back falls back to front)

// ---- walk: skip-hop, 16 frames at 14 fps. Per half: 0 step onto the foot, 1 down (squash), 2 push, 3-5 the hop in the
// air (rise, hang, fall), 6 land on the same foot (squash), 7 pass onto the other foot. Body heights follow a ballistic arc.
const WALK = {
  hipY: half([-6, -10, -3, 14, 25, 19, 2, -8]),           // the head moves at most ~27 px a frame (no drop-and-pop)
  sy:   half([.97, .95, 1, 1.03, 1, 1.02, 1, .96]),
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
  const swing = Math.cos(ph(t - 1.2));                     // the free arm (her right): back while her right foot steps forward
  const leanLag = side ? g(WALK.lean, 2) * (s34 ? .6 : 1) : -.06 * Math.sin(TAU * (t - 1.5) / 16);
  return {
    hipX: side ? (s34 ? -5 * waddle : 0) : -9 * waddle, hipY, sy, sx: 1 + (1 - sy) * .7, lean,
    hy: .26 * (g(WALK.hipY) - g(WALK.hipY, 1.5)), hr: -.6 * (lean - leanLag) + (side ? 0 : .05 * Math.sin(TAU * (t - 2) / 16)),
    legA: foot(0), legB: foot(8),
    arm: { swing: swing * V(view, { side: .5, q34: .32, front: -.1, back: .1 }), reach: .93 - .06 * Math.max(0, swing) - .04 * at(WALK.air, t - 1, true),
      wrist: .45 * (Math.cos(ph(t - 1.2)) - Math.cos(ph(t - 2.7))) * V(view, { side: 1, q34: .7, front: -.3, back: .3 }) },
    grip: { follow: 1, lift: 26, rot: .025 * Math.sin(ph(2 * (t - 2))) }, shY: 0,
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
  hipY: [0, -5, -10, -4, 6, 9, 5, 6.5, 5, 3.5, -4, -6, 0],
  sy:   [1, .97, .94, .98, 1.04, 1.06, 1.03, 1.04, 1.03, 1.02, .98, .97, 1],
  lean: { front: [0, -.03, -.06, .03, .07, .09, .075, .085, .075, .065, 0, -.03, 0], side: [0, -.05, -.1, .02, .07, .1, .085, .095, .085, .075, -.02, -.05, 0] },
  shY:  [0, 3, 5, -6, -11, -13, -11, -12, -11, -10, -2, 2, 0],
  lift: [0, -4, -8, 40, 90, 120, 116, 119, 116, 113, 60, 10, 0],
  gdx:  { front: [0, 0, 0, -6, -10, -11, -10, -10, -10, -10, -4, 0, 0], side: [0, 3, 5, -16, -27, -31, -29, -30, -29, -29, -13, 2, 0] },   // side: the fist well in front of the face
  grot: [0, .02, .04, -.06, -.1, -.08, -.08, -.085, -.08, -.075, -.03, .02, 0],
  maca: [0, .015, .03, .02, -.02, -.045, -.02, .01, .02, .01, -.03, .03, 0],
  hy:   [0, 3, 7, 3, -3, -6, -5, -5.5, -5, -4.5, 2, 4, 0],
  hr:   { front: [0, .02, .05, 0, -.05, -.08, -.07, -.075, -.07, -.065, 0, .03, 0], side: [0, .04, .07, .02, -.06, -.1, -.09, -.095, -.09, -.085, 0, .04, 0] },
  swing:{ front: [0, .05, .1, -.05, -.16, -.2, -.17, -.18, -.17, -.16, -.05, .04, 0], side: [0, .1, .18, -.1, -.3, -.36, -.32, -.33, -.32, -.3, -.08, .08, 0] },
  reach:[1, .97, .94, .9, .86, .85, .86, .855, .86, .865, .93, .98, 1],
  wrist:[0, .05, .1, -.05, -.15, -.25, -.2, -.22, -.2, -.18, -.05, .05, 0],
  roll: [0, 0, 0, .15, .3, .25, .2, .22, .2, .18, 0, 0, 0],
};
const SHOOT = {   // 14 frames at 14 fps: 1-2 crouch, 3-4 unfold and spring, 5 top, 6 fire (recoil), 7-8 fall, 9 land, 10-13 settle
  n: 14, fps: 14, fire: 6,
  hipY: [0, -7, -14, -4, 8, 24, 32, 24, 6, -8, -2, 2, 0, 0],
  sy:   [1, .96, .93, .975, 1.025, 1.05, 1.04, 1.02, 1, .95, .99, 1.01, 1, 1],
  lean: { front: [0, -.03, -.05, -.02, .02, .05, .07, .05, .02, -.03, .01, 0, 0, 0], side: [0, -.06, -.12, -.08, 0, .06, .1, .07, .03, -.06, .01, .01, 0, 0] },
  shY:  [0, 3, 6, 0, -8, -12, -10, -6, -2, 3, 1, 0, 0, 0],
  lift: [0, -6, -12, 30, 80, 115, 124, 100, 60, 30, 10, 4, 0, 0],
  gdx:  { front: [0, 0, 0, -2, -6, -8, -6, -4, -2, 0, 0, 0, 0, 0], side: [0, 4, 8, -8, -24, -32, -26, -16, -8, -2, 0, 0, 0, 0] },
  grot: [0, .03, .06, 0, -.07, -.1, -.06, -.03, 0, .02, 0, 0, 0, 0],
  maca: { front: [0, .02, .04, .01, -.03, -.05, .04, .03, .01, .02, -.01, .005, 0, 0], side: [0, .03, .06, .01, -.05, -.08, .05, .04, .02, .03, -.015, .005, 0, 0] },
  hy:   [0, 4, 8, 6, 0, -5, -8, -5, 0, 6, 8, 2, 0, 0],
  hr:   [0, .03, .06, .03, -.03, -.06, -.1, -.06, 0, .05, .06, 0, 0, 0],
  swing:{ front: [0, .05, .1, 0, -.15, -.25, -.3, -.22, -.1, -.02, .05, .01, 0, 0], side: [0, -.2, -.4, -.1, .3, .5, .55, .35, .1, -.1, -.15, -.03, 0, 0] },
  reach:[1, .95, .9, .91, .9, .88, .86, .9, .93, .95, .98, 1, 1, 1],
  wrist:[0, .1, .18, .05, -.1, -.2, -.3, -.2, -.05, .05, .1, .02, 0, 0],
  // feet: on the toes as she springs, tucked up in the air, flat again on landing
  fy:   [0, 0, 0, 0, 10, 30, 40, 28, 8, 0, 0, 0, 0, 0],
  roll: [0, 0, 0, .4, .5, .35, .25, .2, .1, 0, 0, 0, 0, 0],
  fxA:  [0, 0, 0, 0, -3, -6, -8, -5, -2, 0, 0, 0, 0, 0], fxB: [0, 0, 0, 0, 4, 8, 10, 6, 2, 0, 0, 0, 0, 0],
};
const JUMP = {   // 12 frames at 14 fps: a happy hop, the maça up a little and the free arm thrown up; 1-2 dip, 3-4 spring,
  n: 12, fps: 14,  // 5-6 the top, 7-8 fall, 9 land, 10-11 settle
  hipY: [0, -7, -14, -2, 12, 28, 36, 26, 6, -8, -2, 0],
  sy:   [1, .96, .92, .98, 1.03, 1.04, 1.01, 1.02, 1, .95, .99, 1],
  lean: { front: [0, -.02, -.03, .01, .03, .04, .05, .03, .01, -.02, .01, 0], side: [0, -.05, -.09, -.03, .02, .04, .05, .02, -.02, -.06, -.01, 0] },
  shY:  [0, 3, 5, -2, -7, -9, -10, -7, -2, 2, 0, 0],
  lift: [0, -6, -10, 30, 62, 74, 78, 60, 24, 8, 2, 0],
  gdx:  { front: [0, 0, 0, -2, -4, -5, -5, -4, -1, 0, 0, 0], side: [0, 3, 5, -8, -16, -20, -20, -15, -4, 0, 0, 0] },
  grot: [0, .02, .03, -.02, -.04, -.05, -.05, -.04, .01, .02, 0, 0],
  maca: [0, .02, .03, -.01, -.03, -.04, -.02, .02, .04, .02, -.01, 0],
  hy:   [0, 3, 5, 3, -2, -5, -6, -3, 2, 7, 2, 0],
  hr:   [0, .02, .04, .01, -.03, -.05, -.06, -.03, .02, .05, .01, 0],
  // front: out and up a little (a wide swing flattens the sleeve)
  swing:{ front: [0, .05, .1, -.1, -.3, -.45, -.52, -.38, -.15, -.02, .04, 0], side: [0, -.15, -.3, .3, .8, 1.2, 1.35, .95, .4, .05, -.05, 0] },
  reach:[1, .96, .93, .9, .86, .83, .82, .87, .93, .97, 1, 1],
  wrist:[0, .08, .12, -.05, -.25, -.35, -.3, -.1, .1, .15, .05, 0],
  fy:   [0, 0, 0, 0, 14, 40, 52, 36, 6, 0, 0, 0],
  roll: [0, 0, .2, .5, .4, .3, .2, .15, 0, 0, 0, 0],
  fxA:  [0, 0, 0, 0, -2, -4, -6, -4, -1, 0, 0, 0], fxB: [0, 0, 0, 0, 3, 5, 8, 5, 1, 0, 0, 0],
};
// a one-shot table clip as a pose: per-view tables where given (q34 mixes front and side), lags for head, hand and maça.
// The tables were keyed with the maça in her right hand (screen-left on the front); it is in her left now, so the
// sideways channels (lean, head roll, fist, maça, free arm) run mirrored on the front and in the front's share of the
// three-quarter mix. The back, mirror image of the front, now runs them as keyed.
const LATERAL = new Set(['lean', 'hr', 'gdx', 'grot', 'maca', 'swing', 'wrist']);
function keyed(C, view, t) {
  const pick = (k) => { const o = C[k], m = LATERAL.has(k) ? -1 : 1; if (!o || Array.isArray(o)) return (t) => at(o ?? [0], t, false) * (view === 'front' ? m : 1);
    if (view === 'q34') return (t) => .5 * m * at(o.front, t, false) + .5 * at(o.side, t, false);
    return (t) => at(V(view, o), t, false) * (view === 'front' ? m : 1); };
  const g = (k, lag = 0) => pick(k)(t - lag);
  const sy = g('sy'), side = view === 'side' || view === 'q34';
  const fy = C.fy ? g('fy') : 0, roll = g('roll') * (side ? 1 : .2);
  const kx = view === 'side' ? 1 : view === 'q34' ? .6 : 0;
  return {
    hipY: g('hipY'), sy, sx: 1 + (1 - sy) * .72, lean: g('lean'), shY: g('shY'),
    hy: g('hy', 1), hr: g('hr', 1),
    grip: { follow: 1, lift: g('lift'), dx: g('gdx'), rot: g('grot') }, maca: g('maca', 1),
    arm: { swing: g('swing', 1), reach: g('reach', 1), wrist: g('wrist', 2) },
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
