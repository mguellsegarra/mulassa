// The animations as poses over time (declarative: no frame is drawn by hand). Pose keys are read by rig.js.
// Lengths are sheet pixels, angles radians; lift is 0..1 of a full lift of the maça (rig.js LIFT).
// contact names the foot on the floor ('a', 'b' or 'both'); air lifts her off it.
const TAU = Math.PI * 2;
const REST = { air: 0, contact: 'both', sx: 1, sy: 1, lean: 0, headRot: 0, headDy: 0, lift: 0, armF: 0, legA: {}, legB: {}, blink: false };
const mix = (a, b, k) => a + (b - a) * k;
const key = (arr, k) => arr[Math.min(arr.length - 1, k)];
const ease = (h, a, b) => { const t = Math.min(1, Math.max(0, (h - a) / (b - a))); return t * t * (3 - 2 * t); };

// one skip on the stance foot: land on it, hop on it with the other knee up, then reach the other foot forward
function skip(h) {
  const air = h > .2 && h < .58 ? 12 * Math.sin(Math.PI * (h - .2) / .38) : 0;
  const stance = { rot: .32 - .64 * h, sy: 1 - .03 * (1 - ease(h, 0, .18)) };   // swept back at an even pace: no sliding
  const knee = ease(h, 0, .42) * (1 - ease(h, .55, 1));
  const swing = { rot: mix(-.32, .55, ease(h, 0, .45)) - .23 * ease(h, .5, 1), up: 22 * knee, sy: 1 - .1 * knee };
  const land = 1 - ease(h, 0, .16);
  return { air, stance, swing, sy: 1 - .05 * land + .03 * Math.sin(Math.PI * Math.min(1, Math.max(0, (h - .2) / .38))), land };
}

export const ANIMS = {
  // breathing; the head and the maça settle with it
  idle: { n: 8, fps: 8, loop: true, pose(k) { const s = Math.sin(k / 8 * TAU);
    return { ...REST, sy: 1 + .012 * s, sx: 1 - .006 * s, headDy: -1.2 * s, headRot: .01 * s, lift: .02 + .015 * s, armF: .04 * s }; } },
  // the same pose, eyes shut: a game shows it for a blink
  blink: { n: 1, fps: 0, pose() { return { ...REST, lift: .02, blink: true }; } },
  // skip-hop: step-hop on one foot, step-hop on the other; the free arm swings against the legs
  walk: { n: 12, fps: 12, loop: true, pose(k) {
    const u = k / 12, half = u < .5, h = (u % .5) * 2, s = skip(h), side = half ? 1 : -1;
    const A = half ? s.stance : s.swing, B = half ? s.swing : s.stance;
    return { ...REST, contact: half ? 'a' : 'b', air: s.air, sy: s.sy, sx: 1 + (1 - s.sy) * .6, lean: .035 * side * (1 - s.land * .5),
      headDy: 2 * s.land, headRot: -.02 * side, legA: A, legB: B, armF: -.35 * (A.rot / .45), lift: .03 + .05 * s.air / 12 };
  } },
  // the maça comes up and stands high (frames hold[0]..hold[1] loop while the carretilla sprays), then comes down
  lift: { n: 11, fps: 10, hold: [4, 7], pose(k) {
    return { ...REST, lift: key([0, 0, .35, .8, 1.04, 1, .97, 1, .6, .25, 0], k),
      sy: key([1, .95, 1.02, 1.04, 1.03, 1.02, 1.01, 1.02, 1.01, 1, 1], k), sx: key([1, 1.03, .99, .98, .985, .99, .995, .99, 1, 1, 1], k),
      headDy: key([0, 2, -1, -3, -3, -2, -2, -2, -1, 0, 0], k), armF: key([0, .05, .15, .3, .4, .37, .34, .37, .2, .07, 0], k) };
  } },
  // anticipation (crouch), thrust up with a little jump; the fireball leaves the carretilla at `fire`; recoil and settle
  shoot: { n: 10, fps: 12, fire: 4, pose(k) {
    return { ...REST, lift: key([0, 0, 0, .55, .9, .75, .55, .35, .15, 0], k), air: key([0, 0, 0, 4, 6, 2, 0, 0, 0, 0], k),
      sy: key([1, .94, .91, 1.06, 1.05, .98, 1, 1, 1, 1], k), sx: key([1, 1.03, 1.05, .97, .97, 1.01, 1, 1, 1, 1], k),
      lean: key([0, .02, .03, -.03, -.04, -.01, 0, 0, 0, 0], k), headDy: key([0, 2, 3, -2, -3, -1, 0, 0, 0, 0], k),
      armF: key([0, -.05, -.08, .25, .35, .2, .1, .05, 0, 0], k) };
  } },
};
export const ANIM_ORDER = ['idle', 'blink', 'walk', 'lift', 'shoot'];
export const poseAt = (name, k) => ANIMS[name].pose(k);
// walk speed (sheet px per second) a game moves her at so the stance foot stays put: the stance sweep of .64 rad over a skip
export const walkSpeed = (swing, legLen = 116) => 2 * legLen * Math.sin(.32 * swing) * ANIMS.walk.fps / (ANIMS.walk.n / 2);
