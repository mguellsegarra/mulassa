// «A Cap gros»'s clips, in two layers (the game's diable, and tools/dev/diable-sprites imports this same file). The keyed
// layer is what she does: per-key tables, the spacing is the easing (anticipation, snap, overshoot, settle). The follow
// layer is what hangs off her: the head, ponytail, horns, hem, hands and the maça's head are springs chasing the keyed
// layer, so each arrives at its own time and nothing moves in lockstep. Times are in each clip's keys (fps a second).
// The game samples every clip once into dense tables (buildTables) and interpolates them each rendered frame; the
// viewer's bake samples the same curves at `out`. Pose keys are read by diableRig.js; lengths in view px (she is ~690
// px tall, so ~12 px are 1 px on a phone). The keyed layer's tables are in diableKeys.js.
import { at, clamp, SIDE, CLIP, WALK, TROT, THROW, TOSS, trotThrow } from './diableKeys.js';

export { at }; // the viewer's anim.js samples its own tables with it

// atlas frames of a clip, and the key each one samples; a one-shot's last frame is never past its last key
const count = (C) => (!C.fps ? 1 : C.loop || C.len ? (C.n * C.out) / C.fps : Math.floor(((C.n - 1) * C.out) / C.fps) + 1);
const time = (C, k) => (k * C.fps) / C.out;
const times = (C) => Array.from({ length: count(C) }, (_, k) => time(C, k));

// ---- the follow layer: damped springs, stepped at 240 Hz along a clip, chasing points of the keyed pose
// name: [what it chases, how stiff (rad/s), damping (1 = no wobble)]
const SPRINGS = {
  headX: ['x', 26, .55], headY: ['y', 22, .45], headA: ['a', 17, .35],
  tailX: ['x', 15, .24], tailY: ['y', 15, .24], tipX: ['x', 11, .2], tipY: ['y', 11, .2],
  hornX: ['x', 24, .2], hornY: ['y', 24, .2], hemX: ['x', 17, .28], hemY: ['y', 20, .35],
  fist: ['f', 19, .2], arm: ['r', 17, .3],
};
// where the neck is (screen px, y down), how the head is turned, the fist with the pole's angle, the free arm's angle
function points(P) {
  return {
    x: (P.x || 0) + 165 * Math.sin(P.lean || 0) + (P.bend || 0),
    y: -(P.y || 0) + 165 * (1 - (P.sy ?? 1)),
    a: (P.lean || 0) + (P.hr || 0),
    f: (P.hold?.dx || 0) + 260 * (P.maca || 0),
    r: P.arm || 0,
  };
}
// ts: the keys to read the lags at, in order
function follow(C, view, ts) {
  const dt = 1 / 240, step = C.fps * dt;     // frames per physics step
  const length = C.loop ? C.n : 0, runs = C.loop ? 4 : 1;   // a loop settles over three turns first
  const first = points(C.pose(view, 0));
  const S = Object.fromEntries(Object.entries(SPRINGS).map(([k, [c]]) => [k, { z: first[c], v: 0 }]));
  const out = [];
  let next = 0;
  for (let i = 0; next < ts.length; i++) {
    const t = i * step - (runs - 1) * length;
    const now = points(C.pose(view, C.loop ? ((t % C.n) + C.n) % C.n : Math.max(0, t)));
    const lag = {};
    for (const [k, [c, w, z]] of Object.entries(SPRINGS)) {
      const s = S[k];
      s.v += (w * w * (now[c] - s.z) - 2 * z * w * s.v) * dt;
      s.z += s.v * dt;
      lag[k] = s.z - now[c];
    }
    if (t >= ts[next] - step / 2) { out.push(lag); next++; }
  }
  return out;
}
// what the springs' lags move
function secondary(view, lag, P) {
  const V = SIDE[view];
  const tail = (x, y, k) => clamp(k * (V.tail * y * .0055 - x * .006), -.34, .34);
  const horn = (s) => clamp(s * lag.hornY * .0062 + lag.hornX * .0045, -.2, .2);
  return {
    hx: clamp(lag.headX * .4, -9, 9), hy: (P.hy || 0) + clamp(lag.headY * .5, -10, 16),
    hr: (P.hr || 0) + clamp(lag.headA * .5, -.1, .1),
    tail: clamp(tail(lag.tailX, lag.tailY, 1) - lag.headA * .4, -.4, .4), tailTip: tail(lag.tipX, lag.tipY, 1.1),
    hornL: horn(-1), hornR: horn(1),
    hem: clamp(lag.hemX * .6 + lag.hemY * .08 * V.m, -15, 15), flare: clamp(-lag.hemY * .0042, -.05, .17),
    flex: clamp(lag.fist * .3 + lag.hemY * .12 * V.m, -17, 17),
    armBow: (P.armBow || 0) + clamp(V.out * (lag.arm * 26 + lag.hemY * .2), -13, 13),
    wrist: (P.wrist || 0) + clamp(lag.arm * .9 - V.out * lag.hemY * .008, -.45, .45),
    holdBow: clamp(V.m * lag.headY * .22, -9, 9),
  };
}

const cache = {};
function pose(name, view, k, C = CLIP[name]) {
  const t = time(C, k);
  const lags = (cache[name + view + C.out] ??= follow(C, view, times(C)));
  let lag = lags[k];
  // a one-shot starts and ends on the approved drawing; the held keys of a lift only tremble, so they loop
  let w = C.loop ? 1 : clamp((C.n - 1 - t) / 3, 0, 1);
  const held = C.hold && t >= C.hold[0] && t < C.hold[1] + 1;
  if (C.hold) {
    const [a, b] = C.hold;
    w *= held ? 0 : t < a ? at([1, .7, .35, 0], clamp(t - a + 3, 0, 3), false) : Math.min(1, (t - b - 1) / 2);
  }
  lag = Object.fromEntries(Object.entries(lag).map(([key, v]) => [key, v * w]));
  const P = C.pose(view, t), s = secondary(view, lag, P);
  if (held) {
    const x = (t - C.hold[0]) * (Math.PI / 2), t2 = Math.sin(x), tremble = Math.cos(x), m = SIDE[view].m;
    const env = clamp(Math.min(t - C.hold[0], C.hold[1] + 1 - t), 0, 1);
    const aim = {
      tail: .13 * t2, tailTip: .17 * tremble, hornL: -.045 * tremble, hornR: .045 * tremble, flex: 7 * t2 * m, hem: 5 * tremble,
      wrist: .14 * t2,
    };
    for (const [key, v] of Object.entries(aim)) s[key] += (v - s[key]) * env;
  }
  // face on, a one-shot brings the ponytail down on the free hand: as the body works, the tail swings up and the hand stays low
  if (!C.loop && (view === 'front' || view === 'q34')) {
    const busy = clamp(Math.max(Math.abs(P.hold.dx) / 36, -P.hold.dy / 60), 0, 1);
    s.tail += .55 * busy; P.arm = Math.min(P.arm, .5 - .59 * busy);
  }
  return { ...P, ...s };
}

// k counts samples at C.out a second: `i` into the throw that starts on the trot's key `s`; u and t are keys
function trotShootPose(C, view, k) {
  const step = C.fps / C.out, len = THROW.len / step, i = k % len;
  const s = Math.floor(k / len) * THROW.every;
  return throwPose(view, s, i * step, step, len, i);
}
// u: keys into the throw that starts on the trot's key s (from -1, its wind-up), i: u's sample in a table of `step` keys
function throwPose(view, s, u, step, len, i, from = 0) {
  const t = (((s + u) % 12) + 12) % 12, PRE = 36;
  // the springs run three strides of trot and then the throw, so the ponytail, horns and hem react to it from where the
  // trot had them; towards the last key they fade back onto the trot's own
  const lags = (cache['throw' + s + view + step + from] ??= follow({ fps: 24,
    pose: (v, x) => trotThrow(v, (((s + x - PRE) % 12) + 12) % 12, x - PRE) }, view, Array.from({ length: len }, (_, j) => PRE + from + j * step)));
  const trot = { ...CLIP.trot, out: 24 / step };
  const base = (cache['trot' + view + step] ??= follow(trot, view, times(trot)))[Math.round(t / step) % count(trot)];
  const fade = Math.max(0, Math.min(1, (THROW.len - u) / 4));
  const lag = Object.fromEntries(Object.entries(lags[i]).map(([key, v]) => [key, base[key] + (v - base[key]) * fade]));
  const P = trotThrow(view, t, u), q = secondary(view, lag, P);
  // face on, the ponytail comes down on the free hand: it swings up while the throw works, as in the standing one
  if (view === 'front' || view === 'q34') { const busy = u > -1 ? at(TOSS.w, u + 1, false) : 0; q.tail += .4 * busy; P.arm = Math.min(P.arm, .5 - .45 * busy); }
  return { ...P, ...q };
}

// the clips as the atlas has them: every frame number here is an atlas frame; dur (s) and keyFps keep the keyed timing
const atlasClip = (C) => {
  const r = C.fps ? C.out / C.fps : 0;
  return {
    ...C, n: count(C), fps: C.out, dur: r && C.n / C.fps, keyFps: C.fps,
    ...(C.hold && { hold: [C.hold[0] * r, (C.hold[1] + 1) * r - 1] }),
    ...(C.fire != null && { fire: Math.ceil(C.fire * r) }),
    ...(C.len && { len: C.len * r, every: C.every * r }),
  };
};
export const ANIMS = Object.fromEntries(Object.entries(CLIP).map(([name, C]) => [name, {
  ...atlasClip(C),
  // blink: idle's first frame with the eyes shut (front and three-quarter have a closed-eyes head)
  pose: name === 'blink' ? (view) => ({ ...pose('idle', view, 0), blink: true })
    : name === 'trotShoot' ? (view, k) => trotShootPose(C, view, k) : (view, k) => pose(name, view, k),
}]));
export const ANIM_ORDER = ['idle', 'blink', 'walk', 'lift', 'shoot', 'jump', 'trot', 'trotShoot'];
export const poseAt = (name, view, k) => ANIMS[name].pose(view, k);
// ground speed (view px per second) a game moves her at during a gait so a planted foot stays put on the floor
const SPEED = { walk: WALK.speed, trot: TROT.speed };
export const walkSpeed = (view, clip = 'walk') => SPEED[clip] * (view === 'side' ? 1 : view === 'q34' ? .55 : 0) * CLIP[clip].fps;

// ---- the game's tables: every clip of every view sampled `rate` times a second into plain arrays, once, so a frame only
// interpolates two rows (no springs, no garbage). The channels, in a row's order; the ones with another rest than 0 say so
export const CHANNELS = ['x', 'y', 'lean', 'bend', 'sy', 'hem', 'flare', 'hx', 'hy', 'hr', 'hsy', 'lx', 'ly', 'hornL', 'hornR', 'tail', 'tailTip',
  'legA.x', 'legA.y', 'legA.roll', 'legA.bow', 'legB.x', 'legB.y', 'legB.roll', 'legB.bow', 'arm', 'armLen', 'armBow', 'wrist',
  'hold.follow', 'hold.dx', 'hold.dy', 'holdBow', 'maca', 'slide', 'flex', 'blink'];
const PATHS = CHANNELS.map((c) => c.split('.'));
function row(out, at0, P) {
  PATHS.forEach(([a, b], i) => {
    let v = b ? P[a]?.[b] : P[a];
    v ??= a === 'sy' || a === 'armLen' || b === 'follow' ? 1 : a === 'hsy' ? 1 + ((P.sy ?? 1) - 1) * .45 : 0;
    out[at0 + i] = +v;
  });
}
const table = (n, poseOf) => {
  const data = new Float32Array(n * CHANNELS.length);
  for (let k = 0; k < n; k++) row(data, k * CHANNELS.length, poseOf(k));
  return data;
};
// Per view: each clip's { data, n, perKey (samples a key), fps (keys a second), keys, loop, fire, hold }; `throws`: the
// four starts of the trot's throw, each sampled from key -1 (its wind-up) to THROW.len
export function buildTables(view, rate = 120) {
  const T = {};
  for (const name of ['idle', 'walk', 'lift', 'shoot', 'jump', 'trot']) {
    const C = { ...CLIP[name], out: rate }, n = count(C);
    T[name] = { data: table(n, (k) => pose(name, view, k, C)), n, perKey: rate / C.fps, fps: C.fps, keys: C.n, loop: !!C.loop, fire: C.fire, hold: C.hold };
  }
  const step = 24 / rate, len = Math.round((THROW.len + 1) / step) + 1;
  T.throws = [0, 3, 6, 9].map((s) => ({ data: table(len, (i) => throwPose(view, s, i * step - 1, step, len, i, -1)), n: len, perKey: rate / 24, loop: false }));
  return T;
}
export const THROW_KEYS = THROW;
