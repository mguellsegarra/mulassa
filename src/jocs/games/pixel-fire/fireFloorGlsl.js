// The night square every screen of Pixel Fire stands on: dark slabs seen from above, a fire in each bottom corner, embers
// and their light. Only the shaders live here, so the home draws them with bare WebGL (fireFloor.js, no three.js before
// the board loads) and the board inside its own scene (night.js). Laid out in a 768×1344 reference, scaled by the
// screen's height: a wide screen shows more floor, never bigger slabs; the fires stay at the screen's edges.
// uRes: the drawing buffer's size in pixels; uT: seconds.
const FLOOR_COMMON = /* glsl */`
precision highp float;
uniform vec2 uRes; uniform float uT;
const vec2 REF = vec2(768., 1344.);
// reference pixels per screen pixel: by height, so a wide screen shows more floor instead of bigger stones
float scaleOf() { return max(uRes.y / REF.y, uRes.x / 2400.); }
// how far the screen's edge sits beyond the reference's, so the fires and embers stay at the edge
float edgeShift() { return max(0., uRes.x * .5 / scaleOf() - REF.x * .5); }
float hash1(float n) { return fract(sin(n) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
// the fire's breathing: two slow sines and a little noise, never a jump
float flick(float seed) { return 1. + .045 * sin(uT * 2.1 + seed) + .03 * sin(uT * 3.7 + seed * 2.3) + .05 * (vnoise(vec2(uT * 1.3, seed)) - .5); }
`;
export const FLOOR_VERT = 'attribute vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }';
export const FLOOR_FRAG = FLOOR_COMMON + /* glsl */`
// one fire rooted at the bottom edge: x0 its centre, w its half width, h its height (reference pixels)
float flame(vec2 p, float x0, float w, float h, float seed) {
  vec2 s = vec2((p.x - x0) / w, (REF.y - p.y) / h);
  if (s.y < 0. || s.y > 1.5 || abs(s.x) > 2.6) return 0.;
  float sway = (fbm(vec2(s.y * 2. - uT * .8, seed)) - .5) * 1.7 * s.y;
  float sx = s.x + sway;
  float n = fbm(vec2(sx * 1.9 + seed, s.y * 1.25 - uT * 1.25));         // tall streaks that climb
  float n2 = fbm(vec2(sx * 4. - seed, s.y * 3.2 - uT * 2.2));           // finer licks
  float shape = clamp(1. - abs(sx) / (1.15 - .6 * s.y), 0., 1.);
  return 1. - exp(-shape * max(0., n * 3.1 - .68) * (.6 + .8 * n2) * max(0., 1. - s.y) * (2.6 + 2.6 * pow(max(0., 1. - s.y), 2.))); // soft ceiling: no flat yellow patches
}
vec3 fireRamp(float f) {
  vec3 c = mix(vec3(.6, .2, .02), vec3(.95, .45, .06), smoothstep(.0, .3, f));
  c = mix(c, vec3(1., .6, .12), smoothstep(.35, .8, f));
  return mix(c, vec3(1., .86, .38), smoothstep(.82, 1., f));
}
void main() {
  float sc = scaleOf(), sh = edgeShift();
  vec2 p = vec2((gl_FragCoord.x - uRes.x * .5) / sc + REF.x * .5, REF.y - gl_FragCoord.y / sc);
  vec2 pl = p + vec2(sh, 0.), pr = p - vec2(sh, 0.);            // the same point as each corner fire sees it

  // the floor, seen from above: slabs twice as long as deep, each row shifted half a slab
  const float SLAB = 144.;                                         // a slab's length in reference pixels
  const float DEEP = .37;                                          // the game's camera tilt squashes a 2:1 slab
  float rowf = (REF.y - p.y) / (SLAB * DEEP) + .35, row = floor(rowf), fy = fract(rowf);
  float x = (p.x - 384.) / SLAB + .5 * mod(row, 2.) + .25, i = floor(x);
  float id = hash2(vec2(i * 3.7, row * 1.9));
  vec2 l = vec2(x - i - .5, (fy - .5) * DEEP);             // stone-local, y up the screen
  vec2 half_ = vec2(.5 - .006, DEEP * .5 - .006), r = vec2(.048 + .048 * id);
  vec2 qd = abs(l) - half_ + r;
  float wob = (fbm(vec2(x * 4.5, rowf * 4.5) + id * 9.) - .5) * .06 + (fbm(vec2(x * 15., rowf * 15.)) - .5) * .02;          // hand-cut edges
  float sd = length(max(qd, 0.)) + min(max(qd.x, qd.y), 0.) - r.x + wob; // <0 inside the stone
  vec2 n2 = qd.x > 0. && qd.y > 0. ? normalize(qd) : (qd.x > qd.y ? vec2(1, 0) : vec2(0, 1));
  n2 *= sign(l);
  float aa = 1.2 / (SLAB * sc);                                       // one screen pixel in stone units
  float inside = 1. - smoothstep(-aa, aa, sd);
  float bevel = smoothstep(-.075, -.015, sd) * inside;               // the thin worn edge
  float dome = smoothstep(0., -.16, sd);                            // 0 at the edge, 1 on the flat top

  // light (fitted to the reference): the floor's foot glows, each corner fire adds its own pool
  float fl = flick(1.), fr = flick(4.);
  vec2 LL = vec2(30., 1330.), LR = vec2(760., 1340.);
  float iL = fl * 1.16 * exp(-length((pl - LL) * vec2(1., .8)) / 140.), iR = fr * .3 * exp(-length((pr - LR) * vec2(1., .9)) / 200.);
  float foot = .5 * (fl + fr) * .15 * exp((p.y - 1240.) / 205.) * (1. + .6 * min(1., sh / 500.)); // a wide floor keeps its middle lit
  float A = foot + iL + iR;

  float grain = fbm(vec2(x * 3.1, rowf * 3.1) + id * 40.), fine = fbm(vec2(x * 23., rowf * 23.) + 5.);
  float pit = smoothstep(.56, .7, fbm(vec2(x * 9., rowf * 9.) + 31.));                       // shallow worn hollows
  float tex = (.78 + .44 * grain) * (.86 + .28 * fine) * (.82 + .36 * id) * (1. - .16 * pit);
  vec3 tint = vec3(1., .41, .03);
  vec3 stone = vec3(.078, .084, .10) * tex * (.75 + .25 * dome) + tint * A * tex * (.6 + .3 * dome);
  // rims: the worn edges that face down the screen or towards a fire catch the light; the far edge sits in shadow
  vec2 toL = normalize((LL - pl) * vec2(1., -1.)), toR = normalize((LR - pr) * vec2(1., -1.));
  float rim = max(0., dot(n2, vec2(0., -1.))) * foot * 1.5 + max(0., dot(n2, toL)) * iL * 2.2 + max(0., dot(n2, toR)) * iR * 2.4;
  stone += vec3(1., .5, .1) * rim * bevel * (.7 + .6 * fine);
  stone *= 1. - .22 * bevel * max(0., dot(n2, vec2(0., 1.)));
  vec3 joint = vec3(.03, .028, .034) + tint * A * .22;
  vec3 col = mix(joint, stone, inside);

  // away from the fires the slabs stay there, as dark as the night square's floor always was
  vec3 far = mix(vec3(.043, .043, .063), vec3(.066, .063, .086) * tex, inside);
  col = mix(far, col, smoothstep(470., 940., p.y));
  // smoke-lit haze over each fire
  col += vec3(.5, .2, .04) * (fl * .75 * exp(-length((pl - vec2(0., 1250.)) * vec2(1.6, .55)) / 190.) + fr * .4 * exp(-length((pr - vec2(768., 1300.)) * vec2(1.6, .6)) / 150.));

  float f = max(max(flame(pl, 5., 120., 440., 1.), flame(pl, 85., 85., 290., 2.7)), max(.7 * flame(pl, 190., 120., 85., 5.1), flame(pr, 778., 88., 290., 8.3)));
  f = max(f, .7 * flame(pr, 700., 70., 75., 11.));
  col = mix(col, fireRamp(f), smoothstep(.0, .8, f) * .9) + fireRamp(f) * f * .18;

  // darker towards the top and the foot, where the screens put their buttons
  float v = gl_FragCoord.y / uRes.y; // 0 bottom, 1 top
  vec4 vg = v > .8 ? mix(vec4(10., 6., 14., .22), vec4(10., 6., 14., .82), (v - .8) / .2)
    : v > .28 ? mix(vec4(10., 6., 14., .18), vec4(10., 6., 14., .22), (v - .28) / .52)
    : mix(vec4(20., 4., 4., .78), vec4(10., 6., 14., .18), v / .28);
  col = mix(col, vg.rgb / 255., vg.a);
  gl_FragColor = vec4(col, 1.);
}`;
// embers: sparks that rise along both sides, each on its own loop; aSeed: four random numbers per spark
export const EMBER_VERT = FLOOR_COMMON + /* glsl */`
attribute vec4 aSeed; varying float vA;
void main() {
  float sc = scaleOf();
  float side = aSeed.x < .68 ? -1. : 1.;                       // more of them over the bigger fire
  float life = fract(aSeed.y + uT * (.03 + .05 * aSeed.z));   // 0 at the fire, 1 gone
  float edge = pow(aSeed.w, 2.5) * (aSeed.z > .95 ? 260. : 105.);                      // crowded against the screen's edge
  float px = 384. + side * (384. + edgeShift() - edge) + sin(uT * (.6 + aSeed.z) + aSeed.w * 40.) * 14. + life * 30. * (aSeed.x - .5);
  float py = 1250. - life * (650. + 450. * aSeed.z);
  vec2 s = vec2((px - REF.x * .5) * sc + uRes.x * .5, (REF.y - py) * sc);
  gl_Position = vec4(s / uRes * 2. - 1., 0., 1.);
  gl_PointSize = (9. + 22. * aSeed.x * aSeed.z) * sc * (1. - .3 * life);
  vA = smoothstep(0., .08, life) * min(1., 2.2 * (1. - life)) * (.55 + .45 * sin(uT * (3. + 5. * aSeed.x) + aSeed.y * 30.));
}`;
export const EMBER_FRAG = /* glsl */`
precision highp float;
varying float vA;
void main() {
  float r = length(gl_PointCoord - .5) * 2., a = smoothstep(1., 0., r);
  gl_FragColor = vec4(vec3(1., .42, .06) * a * a * vA * .9 + vec3(1., .6, .16) * smoothstep(.6, .25, r) * vA, 1.);
}`;
export const EMBERS = 90;
export function emberSeeds() {
  let s = 20261207; // seeded: the same sparks on the home's canvas and the board's
  return Float32Array.from({ length: EMBERS * 4 }, () => (s = (s * 16807) % 2147483647) / 2147483647);
}
