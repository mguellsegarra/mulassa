// The night square every screen of Pixel Fire stands on: small dark setts seen from above, a fire in each bottom corner, embers
// and their light. Only the shaders live here, so the home draws them with bare WebGL (fireFloor.js, no three.js before
// the board loads) and the board inside its own scene (night.js). Laid out in a 768×1344 reference, scaled by the
// screen's height: a wide screen shows more floor, never bigger setts; the fires stay at the screen's edges.
// uRes: the drawing buffer's size in pixels; uT: seconds.
// The setts are the rotllana's own size on every screen (the owner's pick for the board, then for the home and the path,
// 7 Dec 2026). The board alone defines BELT: a dark gutter and a kerb line on each side of the belt.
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
#ifdef BELT
uniform vec4 uBelt; uniform vec2 uBeltR; // the belt's centre and half size, its corner radius and half width: screen heights
#endif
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
  vec2 pl = p + vec2(sh, 0.), pr = vec2(REF.x + sh - p.x, p.y); // the same point as each corner fire sees it, the right one mirrored

  // the floor, seen from above: setts twice as long as deep, each row shifted half a sett
  const float SLAB = 34.;                                          // a sett's length in reference pixels
  const float DEEP = .62;
  const float JOINT = .025;
  const float ROUND = .12;                                         // corner radius; the next one varies it stone by stone
  const float ROUND_VAR = .08;
  const float BEVEL = .6;
  const vec2 EDGE = vec2(-.14, -.03);                              // where the worn edge starts and ends
  const float GRAIN = .8;                                          // a finer grain would be smaller than a pixel here
  const float FINE = 5.;
  const float TONE = .9;                                           // the darkest stone's tone; the lightest is 2 - TONE
  float rowf = (REF.y - p.y) / (SLAB * DEEP) + .35, row = floor(rowf), fy = fract(rowf);
  float x = (p.x - 384.) / SLAB + .5 * mod(row, 2.) + .25, i = floor(x);
  float id = hash2(vec2(i * 3.7, row * 1.9));
  vec2 l = vec2(x - i - .5, (fy - .5) * DEEP);             // stone-local, y up the screen
  vec2 half_ = vec2(.5 - JOINT, DEEP * .5 - JOINT), r = vec2(ROUND + ROUND_VAR * id);
  vec2 qd = abs(l) - half_ + r;
  float wob = (fbm(vec2(x * 4.5, rowf * 4.5) + id * 9.) - .5) * .06 + (fbm(vec2(x * 15., rowf * 15.)) - .5) * .02;          // hand-cut edges
  float sd = length(max(qd, 0.)) + min(max(qd.x, qd.y), 0.) - r.x + wob; // <0 inside the stone
  vec2 n2 = qd.x > 0. && qd.y > 0. ? normalize(qd) : (qd.x > qd.y ? vec2(1, 0) : vec2(0, 1));
  n2 *= sign(l);
  float aa = 1.2 / (SLAB * sc);                                       // one screen pixel in stone units
  float inside = 1. - smoothstep(-aa, aa, sd);
  float bevel = BEVEL * smoothstep(EDGE.x, EDGE.y, sd) * inside;     // the thin worn edge
  float dome = smoothstep(0., -.16, sd);                            // 0 at the edge, 1 on the flat top

  // light: the floor's foot glows, each corner fire adds its own pool. The reference's right fire was a third of the left
  // one; the owner wants both alike (7 Dec 2026), so the right is the left's mirror with its own flicker
  float fl = flick(1.), fr = flick(4.);
  vec2 LL = vec2(30., 1330.);
  float iL = fl * 1.16 * exp(-length((pl - LL) * vec2(1., .8)) / 140.), iR = fr * 1.16 * exp(-length((pr - LL) * vec2(1., .8)) / 140.);
  float foot = .5 * (fl + fr) * .15 * exp((p.y - 1240.) / 205.) * (1. + .6 * min(1., sh / 500.)); // a wide floor keeps its middle lit
  float A = foot + iL + iR;

  float grain = fbm(vec2(x * GRAIN, rowf * GRAIN) + id * 40.), fine = fbm(vec2(x * FINE, rowf * FINE) + 5.);
  float tex = (.78 + .44 * grain) * (.86 + .28 * fine) * (TONE + 2. * (1. - TONE) * id);
  vec3 tint = vec3(1., .41, .03);
  vec3 stone = vec3(.078, .084, .10) * tex * (.75 + .25 * dome) + tint * A * tex * (.6 + .3 * dome);
  // rims: the worn edges that face down the screen or towards a fire catch the light; the far edge sits in shadow
  vec2 toL = normalize((LL - pl) * vec2(1., -1.)), toR = normalize((LL - pr) * vec2(-1., -1.)); // toR back in screen x
  float rim = max(0., dot(n2, vec2(0., -1.))) * foot * 1.5 + (max(0., dot(n2, toL)) * iL + max(0., dot(n2, toR)) * iR) * 2.2;
  stone += vec3(1., .5, .1) * rim * bevel * (.7 + .6 * fine);
  stone *= 1. - .22 * bevel * max(0., dot(n2, vec2(0., 1.)));
  vec3 joint = vec3(.03, .028, .034) + tint * A * .22;
  vec3 col = mix(joint, stone, inside);

  // away from the fires the setts stay there, as dark as the night square's floor always was
  vec3 far = mix(vec3(.043, .043, .063), vec3(.066, .063, .086) * tex, inside);
  col = mix(far, col, smoothstep(470., 940., p.y));
#ifdef BELT
  // the gutter, up to 2.4 half belt widths either side of the belt's line, and the two kerb lines at its edges
  vec2 bq = abs((gl_FragCoord.xy - uRes * .5) / uRes.y - uBelt.xy) - uBelt.zw + uBeltR.x;
  float d = abs((length(max(bq, 0.)) + min(max(bq.x, bq.y), 0.) - uBeltR.x) / uBeltR.y), px = 1. / (uRes.y * uBeltR.y);
  vec3 bed = vec3(.036, .03, .037) + tint * A * .12;
  col = mix(bed, col, smoothstep(2.4 - px, 2.4 + px, d));
  float kerb = 1. - smoothstep(.2 - px, .2 + px, abs(d - 2.4));
  col = mix(col, vec3(.2, .13, .09) + tint * A * .4, kerb);
#endif
  // smoke-lit haze over each fire
  vec2 HAZE = vec2(0., 1250.);
  col += vec3(.5, .2, .04) * .75 * (fl * exp(-length((pl - HAZE) * vec2(1.6, .55)) / 190.) + fr * exp(-length((pr - HAZE) * vec2(1.6, .55)) / 190.));

  float f = max(max(flame(pl, 5., 120., 440., 1.), flame(pl, 85., 85., 290., 2.7)), .7 * flame(pl, 190., 120., 85., 5.1));
  f = max(f, max(max(flame(pr, 5., 120., 440., 8.3), flame(pr, 85., 85., 290., 11.)), .7 * flame(pr, 190., 120., 85., 13.9)));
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
  float side = fract(aSeed.y * 97.) < .5 ? -1. : 1.;           // half over each fire; not from aSeed.x, which sets the size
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
