// «A Cap gros»'s keyed layer: what she does, as per-key tables whose spacing is the easing (anticipation, snap, overshoot,
// settle), and the clips that play them. diableAnim.js adds the follow layer and samples both. Lengths in view px.

// a table sampled at fractional key t (Catmull-Rom; a loop wraps, a one-shot holds its ends)
export function at(tab, t, loop) {
  const n = tab.length, i = Math.floor(t), f = t - i;
  const g = (k) => loop ? tab[((k % n) + n) % n] : tab[Math.max(0, Math.min(n - 1, k))];
  const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
  return p1 + .5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)));
}

const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// per view: m = the maça's side of the screen (on the profile that is also "forward"), tilt = the sign that opens the
// pole away from her, out = the sign that raises the free arm, tail = the way the ponytail points from its band
export const SIDE = {
  front: { m: 1, tilt: 1, out: 1, tail: -1 }, q34: { m: 1, tilt: 1, out: 1, tail: -1 },
  side: { m: -1, tilt: 1, out: -1, tail: 1 }, back: { m: -1, tilt: -1, out: -1, tail: .35 },
};

// the free arm eases into its limits: higher, the head or the ponytail covers it and the mitten pokes out like a loose
// bit; lower, it hides behind the skirt and only its outline shows. a > 0 raises it
const ARM = { front: [.43, .09], q34: [.43, .09], side: [.5, .12], back: [.55, .09] };
const freeArm = (view, a) => SIDE[view].out * ARM[view][a > 0 ? 0 : 1] * Math.tanh(a / ARM[view][a > 0 ? 0 : 1]);

// ---- walk: a bouncy skip, 16 keys at 16 a second, a step every 8. Per step: 0 contact, 1 down (squash), 2 passing,
// 3 push (stretch), 4-7 in the air (up, apex, fall). Foot A takes frames 0-3, foot B the same half a cycle later.
export const WALK = {
  y:    [0, -18, -6, 14, 38, 50, 42, 18],
  sy:   [.95, .87, .96, 1.09, 1.1, 1.02, 1, 1.05],
  // foot A (x forward is -): planted it runs back exactly `speed` a frame, then it swings through to the front
  x:    [-21, -7, 7, 21, 31, 37, 36, 28, 18, 6, -8, -20, -30, -35, -34, -28],
  lift: [0, 0, 0, 0, 18, 34, 40, 34, 36, 40, 36, 30, 28, 30, 22, 10],
  roll: [-.16, 0, 0, .32, .62, .72, .55, .32, .16, .04, -.06, -.1, -.16, -.22, -.24, -.2],
  speed: 14,
};
function walkPose(view, t) {
  const V = SIDE[view], side = view === 'side', turned = side || view === 'q34';
  const g = (tab, lag = 0) => at(tab, t - lag, true);
  const y = g(WALK.y), sy = g(WALK.sy);
  const w = Math.sin(TAU * (t + 1) / 16);                   // + while foot A carries her
  const near = view === 'q34' ? 1 : -1;                     // foot A is screen-right on three-quarter, screen-left on front and back
  const foot = (o) => {
    const u = (t + o) % 16, planted = u <= 3;
    const lift = planted ? 0 : clamp(g(WALK.lift, -o), Math.max(0, y - 22), Math.max(4, y + 22));
    const fx = planted ? WALK.x[0] + WALK.speed * u : g(WALK.x, -o);   // linear on the floor, also between keys
    return {
      x: side ? fx + (o ? -12 : 12) : view === 'q34' ? fx * .55 : (o ? 1 : -1) * lift * .22,
      y: lift * (turned ? 1 : .9),
      roll: g(WALK.roll, -o) * (side ? .75 : view === 'q34' ? .45 : 0),
      bow: (side ? -1 : view === 'q34' ? -.6 : (o ? 1 : -1) * .5) * Math.min(14, lift * .4 + Math.max(0, -y) * .5),
    };
  };
  const lean = side ? -.075 - .0016 * (y - 20) : view === 'q34' ? .055 * w - .025 : -.09 * w;
  const swing = Math.cos(TAU * (t - 1) / 16);               // forward with foot A
  const hop = Math.max(0, g(WALK.y, 1)) / 50;
  return {
    x: side ? 0 : view === 'q34' ? 9 * w : -17 * w, y, sy, lean,
    bend: side ? -8 - 10 * Math.sin(TAU * (t - 2) / 8) : near * -13 * w,
    hr: (side ? .05 * Math.sin(TAU * (t - 2.5) / 8) - .5 * lean : -.35 * lean + near * -.05 * Math.sin(TAU * (t - 2) / 16)),
    lx: turned ? 0 : 4 * Math.sin(TAU * (t - 2) / 16),
    legA: foot(0), legB: foot(8),
    arm: freeArm(view, side ? .3 - .45 * swing : view === 'q34' ? .12 + .42 * hop + .24 * swing : .08 + .62 * hop - near * .16 * w),
    hold: { dx: V.m * (8 + (side ? 12 * swing : 6 * hop)), dy: -34 - .3 * (g(WALK.y, 2) - y) },
    maca: V.tilt * (side ? .09 : .075) * Math.sin(TAU * (t - 2.5) / 8), slide: 12,
  };
}

// ---- trot: her gait on the rotllana, ~12 times the walk's ground speed: 12 frames at 24 fps, a step every 6, a long
// bounding stride that is mostly in the air. Per step: 0 contact, 1 down and push, 2 take off, 3-4 apex, 5 fall.
export const TROT = {
  y:    [-8, -24, 14, 48, 56, 26],
  sy:   [.94, .83, 1.14, 1.1, .99, 1.04],
  // foot A: planted on frames 0-1 it runs back exactly `speed` a frame, kicks up behind and swings through to the front
  x:    [-58, 58, 108, 118, 90, 40, -2, -42, -84, -112, -110, -84],
  lift: [0, 0, 26, 54, 66, 58, 40, 28, 34, 40, 30, 10],
  roll: [-.1, .14, .7, .95, .75, .4, .14, 0, -.1, -.2, -.24, -.18],
  speed: 116,
};
function trotPose(view, t) {
  const V = SIDE[view], side = view === 'side', turned = side || view === 'q34';
  const g = (tab, lag = 0) => at(tab, t - lag, true);
  const y = g(TROT.y), sy = g(TROT.sy);
  const w = Math.sin(TAU * (t + 1) / 12);                   // + while foot A carries her
  const near = view === 'q34' ? 1 : -1;
  const foot = (o) => {
    const u = (t + o) % 12, planted = u <= 1;
    const lift = planted ? 0 : clamp(g(TROT.lift, -o), Math.max(0, y - 22), Math.max(8, y + 30));
    const fx = planted ? TROT.x[0] + TROT.speed * u : g(TROT.x, -o);
    return {
      x: side ? fx + (o ? -12 : 12) : view === 'q34' ? fx * .55 : (o ? 1 : -1) * lift * .22,
      y: lift * (turned ? 1 : .9),
      roll: g(TROT.roll, -o) * (side ? .75 : view === 'q34' ? .45 : 0),
      bow: (side ? -1 : view === 'q34' ? -.6 : (o ? 1 : -1) * .5) * Math.min(18, lift * .4 + Math.max(0, -y) * .5),
    };
  };
  const lean = side ? -.13 - .0012 * (y - 20) : view === 'q34' ? .07 * w - .06 : -.1 * w;
  const swing = Math.cos(TAU * (t - .75) / 12);             // forward with foot A
  const hop = Math.max(0, g(TROT.y, .8)) / 56;
  return {
    x: side ? 0 : view === 'q34' ? 9 * w : -17 * w, y, sy, lean,
    bend: side ? -12 - 14 * Math.sin(TAU * (t - 1.5) / 6) : near * -15 * w,
    hr: side ? .07 * Math.sin(TAU * (t - 2) / 6) - .6 * lean : -.35 * lean + near * -.06 * Math.sin(TAU * (t - 1.5) / 12),
    lx: turned ? 0 : 4 * Math.sin(TAU * (t - 1.5) / 12),
    legA: foot(0), legB: foot(6),
    arm: freeArm(view, side ? .3 - .65 * swing : view === 'q34' ? .14 + .5 * hop + .3 * swing : .1 + .75 * hop - near * .2 * w),
    armLen: 1.08,
    // on the profile she carries the pole out in front of her face: short as it is, behind the head it would vanish
    hold: { dx: V.m * (side ? 40 + 12 * swing : 8 + 7 * hop), dy: -10 - .2 * (g(TROT.y, 1.5) - y) },
    maca: V.tilt * (side ? -.22 + .07 * Math.sin(TAU * (t - 2) / 6) : .1 * Math.sin(TAU * (t - 2) / 6)),
    slide: 0,
  };
}

// ---- idle: 40 keys at 5 a second (8 s): two slow breaths and one small weight shift, nothing that reads as bobbing (the
// owner, 7 Dec 2026). Key 0 is the approved drawing (the blink stands on it). The pole stays planted
function idlePose(view, t) {
  const V = SIDE[view], side = view === 'side';
  const breath = .5 - .5 * Math.cos(TAU * t / 20), shift = .5 - .5 * Math.cos(TAU * t / 40);
  return {
    x: (side ? -1.5 : -3) * shift, sy: 1 + .012 * breath, lean: -.005 * shift,
    hy: -1.5 * breath, arm: V.out * .02 * breath,
    hold: { follow: 0, dx: 0, dy: -1.5 * breath }, maca: V.tilt * .003 * shift,
  };
}

// ---- one-shot clips. up: the fist raised; out: away from her (front, three-quarter, back); fwd: forward on the profile
// (it also says how far the pole has swung back there); tilt / ptilt: the pole's top opened away (+) or swung in; lat: the
// body's counterweight; bk: the profile's lean back (+); arm / parm: the free arm raised; look: the head tipped up;
// fy: the feet off the floor; shut: eyes squeezed
const LIFT = {   // 18 frames at 15 fps: 1-3 crouch, 4-6 heave up, 7 overshoot, 8-9 settle, 10-13 held, 14-17 down and thud
  y:    [0, -12, -24, -26, -6, 22, 32, 28, 12, 15, 18, 15, 18, 15, 8, -8, -16, 0],
  sy:   [1, .92, .84, .83, 1.02, 1.15, 1.13, 1.06, .95, 1.01, 1.035, 1.01, 1.035, 1.01, 1, .97, .87, 1],
  up:   [0, -14, -22, -24, 10, 76, 122, 140, 106, 118, 122, 117, 122, 117, 84, 34, -8, 0],
  out:  [0, -2, -4, -4, 36, 50, 60, 68, 52, 56, 56, 56, 56, 56, 42, 20, 2, 0],
  fwd:  [0, 36, 52, 56, 82, 104, 114, 120, 108, 112, 112, 112, 112, 112, 96, 64, 20, 0],
  slide:[0, 0, 0, 0, 6, 24, 42, 56, 42, 48, 50, 47, 50, 47, 32, 12, 0, 0],
  tilt: [0, .07, .13, .14, .02, -.12, -.08, .12, .01, .06, .07, .04, .07, .04, .02, .05, -.03, 0],
  ptilt:[0, 0, .02, .02, -.06, -.18, -.22, -.08, -.18, -.14, -.13, -.15, -.13, -.15, -.09, -.04, .02, 0],
  lat:  [0, -.03, -.065, -.07, 0, .07, .11, .135, .09, .105, .105, .1, .105, .1, .065, .02, -.035, 0],
  bk:   [0, .01, -.02, -.025, .02, .09, .14, .165, .11, .13, .13, .125, .13, .125, .08, .02, -.04, 0],
  arm:  [0, .12, .24, .27, .05, .3, .55, .62, .3, .34, .36, .3, .36, .3, .2, .06, -.1, 0],
  look: [0, -.04, -.08, -.09, -.02, .08, .13, .15, .09, .11, .11, .105, .11, .105, .06, .01, -.05, 0],
};
const SHOOT = {  // 16 frames at 18 fps: 1-4 wind up, 5-6 spring and whip, 7 fire, 8 kick back, 9-10 fall, 11 land, 12-15 settle
  y:    [0, -14, -27, -33, -32, 6, 36, 46, 34, 26, 6, -26, 6, 3, -2, 0],
  sy:   [1, .9, .82, .79, .8, 1.1, 1.2, 1.12, .92, 1, 1.07, .81, 1.09, .96, 1.01, 1],
  up:   [0, -12, -18, -20, -18, 46, 108, 138, 112, 96, 64, 16, 14, 4, 0, 0],
  out:  [0, 10, 24, 30, 30, 46, 58, 60, 42, 36, 24, 8, 4, 0, 0, 0],
  fwd:  [0, 40, 56, 62, 64, 96, 116, 126, 108, 100, 76, 44, 20, 6, 0, 0],
  slide:[0, 0, 0, 0, 0, 10, 34, 52, 40, 32, 20, 6, 0, 0, 0, 0],
  tilt: [0, .14, .28, .35, .37, .2, -.08, -.24, .06, -.1, -.07, -.02, .05, -.02, 0, 0],
  ptilt:[0, .02, .05, .07, .07, -.14, -.34, -.48, -.26, -.32, -.22, -.1, .02, -.01, 0, 0],
  lat:  [0, -.05, -.1, -.125, -.125, -.02, .085, .13, -.03, .02, .015, -.035, .02, 0, 0, 0],
  bk:   [0, .05, .11, .15, .16, .02, -.07, -.1, .14, .09, .03, -.05, .04, -.01, 0, 0],
  arm:  [0, .12, .26, .32, .34, .25, .9, 1.3, .75, .62, .45, .4, .1, -.03, 0, 0],
  look: [0, -.04, -.09, -.11, -.11, 0, .08, .12, .17, .09, .02, -.08, .035, 0, 0, 0],
  fy:   [0, 0, 0, 0, 0, 0, 26, 40, 36, 26, 8, 0, 0, 0, 0, 0],
  shut: [0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
};
const JUMP = {   // 16 frames at 18 fps: 1-3 crouch, 4-5 spring, 6-7 rise, 8-9 hang, 10-11 fall, 12-13 splat, 14-15 settle
  y:    [0, -16, -28, -31, 6, 36, 60, 72, 76, 71, 52, 26, -28, -18, 9, 0],
  sy:   [1, .89, .79, .77, 1.15, 1.21, 1.11, 1.02, .97, 1, 1.07, 1.14, .74, .86, 1.08, 1],
  up:   [0, -12, -22, -24, 22, 64, 96, 112, 118, 110, 84, 46, -18, -10, 8, 0],
  out:  [0, 2, 4, 4, 36, 46, 54, 58, 60, 56, 46, 30, 12, 10, 12, 0],
  fwd:  [0, 28, 46, 50, 78, 100, 112, 118, 120, 116, 104, 82, 44, 28, 8, 0],
  slide:[0, 0, 0, 0, 6, 18, 28, 32, 32, 30, 22, 10, 0, 0, 0, 0],
  tilt: [0, .08, .15, .17, -.04, -.1, -.04, .06, .12, .14, .16, .1, -.05, -.02, .03, 0],
  ptilt:[0, 0, .02, .02, -.1, -.18, -.18, -.12, -.06, -.04, -.06, -.1, .02, .01, 0, 0],
  lat:  [0, -.015, -.03, -.035, .02, .035, .045, .05, .055, .045, .03, .01, -.03, -.015, .01, 0],
  bk:   [0, -.01, -.03, -.035, .03, .06, .08, .1, .11, .09, .02, -.03, -.05, -.02, .02, 0],
  arm:  [0, .15, .28, .3, .35, .95, 1.3, 1.45, 1.5, 1.4, 1.15, 1.35, .55, .25, .05, 0],
  look: [0, -.04, -.07, -.08, .02, .08, .11, .12, .12, .09, .02, -.03, -.08, -.05, .03, 0],
  fy:   [0, 0, 0, 0, 0, 32, 66, 86, 92, 84, 58, 26, 0, 0, 0, 0],
  shut: [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 0, 0],
};
function keyed(C, view, t) {
  const V = SIDE[view], side = view === 'side', turned = side || view === 'q34';
  // a channel's lag fades out over the last frame, so a clip ends on the drawing
  const last = C.y.length - 1, late = clamp(last - t, 0, 1);
  const g = (k, lag = 0) => (C[k] ? at(C[k], t - lag * late, false) : 0);
  const y = g('y'), sy = g('sy'), fy = g('fy'), up = g('up');
  const tuck = clamp(fy / 90, 0, 1);
  const foot = (k) => {   // k: -1 foot A, 1 foot B; in the air they open on the face-on views and scissor on the others
    const lift = clamp(fy * (turned && k > 0 ? .8 : 1), Math.max(0, y - 22), Math.max(0, y + 22));
    const spread = view === 'q34' ? -k : k;
    return {
      x: side ? k * fy * .34 : view === 'q34' ? spread * fy * .22 : k * fy * .3,
      y: lift,
      roll: tuck * (side ? .32 : view === 'q34' ? .22 : 0),
      bow: (side ? -1 : view === 'q34' ? -k * .7 : k) * Math.min(14, tuck * 14 + Math.max(0, -y) * .4),
    };
  };
  const lean = side ? g('bk') : view === 'q34' ? .5 * g('bk') - .5 * V.m * g('lat') : -V.m * g('lat');
  const gaze = clamp(up / 120, -.2, 1);
  const raise = g('arm', .6);
  // the profile's one-shots swing the pole back, behind the head (the head is drawn over it), so the face stays clear
  const back = side ? clamp(g('fwd') / 80, 0, 1) : 0;
  return {
    y, sy, lean, bend: side ? 70 * g('bk', .8) : -V.m * 130 * g('lat', .8),
    hr: (side ? 1 : -V.m) * g('look', 1.2),
    lx: side ? 0 : V.m * 6 * gaze, ly: side ? 0 : -6 * gaze,
    legA: foot(-1), legB: foot(1),
    arm: freeArm(view, raise), armLen: 1 + .16 * clamp(raise, 0, 1.3),
    // on the profile the face is where a raised fist would go: it stays near the body (the arm at most ~1.2× its length)
    // and the pole climbs through it instead
    hold: side ? { dx: V.m * g('fwd') * .22, dy: -up * (up > 0 ? .1 : .2) } : { dx: V.m * g('out'), dy: -up },
    maca: V.tilt * (side ? .92 * back + .5 * g('ptilt') : g('tilt')),
    // 150: any higher and the pole's butt leaves the fist
    slide: side ? Math.min(150, g('slide') + .8 * Math.max(0, up) + 90 * back) : g('slide'),
    blink: g('shut') > .5,
  };
}

// ---- trotShoot: the throw on the rotllana. Hips, legs and feet are the trot's, frame for frame; only what is above them
// throws, as offsets on the trot's carry. A shot can come at any point of the stride, so the 9-frame throw is baked four
// times, starting on trot frames 0, 3, 6 and 9: the game waits for the next of those (2 trot frames at most) and goes
// back to the trot 9 frames on, which is another of them. Per frame: 0-1 wind up, 2 fire, 3 overshoot, 4 kick, 5-8 settle.
// The first 0 is the trot just before the throw.
export const THROW = { len: 9, every: 3, fire: 2 };
export const TOSS = {
  up:    [0, -8, -18, 40, 58, 42, 28, 16, 7, 2],
  out:   [0, 13, 30, 52, 62, 44, 28, 16, 7, 2],
  tilt:  [0, .17, .34, -.1, -.24, .08, -.07, -.03, .01, 0],
  lat:   [0, -.06, -.09, .07, .1, -.025, .015, .01, 0, 0],
  // the profile: the fist stays in front and the pole flicks forward, so the face stays clear
  fwd:   [0, -10, -18, 24, 38, 16, 8, 3, 1, 0],
  rise:  [0, -5, -10, 20, 28, 18, 11, 5, 2, 0],
  ptilt: [0, .08, .16, -.36, -.44, .08, -.1, -.05, -.02, 0],
  slide: [0, -8, -12, 26, 30, 20, 12, 7, 3, 0],
  bk:    [0, .06, .09, -.07, -.1, .05, .035, .015, .005, 0],
  arm:   [0, .26, .36, .9, 1.2, .7, .4, .2, .08, 0],   // the free arm's raise, blended in by w
  w:     [0, .7, 1, 1, 1, .85, .6, .35, .18, .06],
  look:  [0, -.07, -.1, .07, .11, .1, .05, .02, 0, 0],
  shut:  [0, 1, 1, 0, 0, 0, 0, 0, 0, 0],
};
// u: frames into the throw (below -1 it has not started), t: the trot's frame
export function trotThrow(view, t, u) {
  const V = SIDE[view], side = view === 'side';
  const g = (k, lag = 0) => (u > -1 ? at(TOSS[k], u + 1 - lag, false) : 0);
  const P = trotPose(view, t), w = g('w');
  const lean = side ? g('bk') : view === 'q34' ? .5 * g('bk') - .5 * V.m * g('lat') : -V.m * g('lat');
  P.lean += .7 * lean;
  P.bend += side ? 70 * g('bk', .6) : -V.m * 130 * g('lat', .6);
  P.hr += (side ? 1 : -V.m) * g('look', .8);
  P.arm += (freeArm(view, g('arm', .5)) - P.arm) * w;
  P.armLen += .08 * w;
  P.hold = side ? { dx: P.hold.dx + V.m * g('fwd'), dy: P.hold.dy - g('rise') }
    : { dx: P.hold.dx + V.m * g('out'), dy: P.hold.dy - g('up') };
  P.maca += V.tilt * g(side ? 'ptilt' : 'tilt');
  P.slide = side ? P.slide + .5 * g('slide') : P.slide + .35 * Math.max(0, g('up'));
  if (!side) { P.lx = V.m * 5 * w; P.ly = -4 * w; }
  P.blink = g('shut') > .5;
  return P;
}
// n keys at fps (the tables' rate, which the springs run on); out: frames a second in the atlas
export const CLIP = {
  idle: { n: 40, fps: 5, out: 10, loop: true, pose: idlePose },
  blink: { n: 1, fps: 0, out: 0 },
  walk: { n: 16, fps: 16, out: 30, loop: true, pose: walkPose },
  lift: { n: 18, fps: 15, out: 30, hold: [10, 13], pose: (view, t) => keyed(LIFT, view, t) },
  shoot: { n: 16, fps: 18, out: 30, fire: 7, pose: (view, t) => keyed(SHOOT, view, t) },
  jump: { n: 16, fps: 18, out: 30, pose: (view, t) => keyed(JUMP, view, t) },
  // 32, not 30: a stride is 16 frames, so the throw's four starts (every quarter stride) fall on whole frames
  trot: { n: 12, fps: 24, out: 32, loop: true, pose: trotPose, gait: 'trot' },
  trotShoot: { n: 4 * THROW.len, fps: 24, out: 32, ...THROW, gait: 'trot' },
};
