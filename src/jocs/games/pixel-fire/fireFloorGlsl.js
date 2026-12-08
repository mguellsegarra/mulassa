// The ground every screen of Pixel Fire stands on: an indigo felt, with no fire and no setts (the owner's pick of twelve
// smooth grounds, Gemini's «feltre indi», 8 Dec 2026: tiles fought with the board's blocks). Only the shaders live here,
// so the home draws them with bare WebGL (fireFloor.js, no three.js before the board loads) and the board inside its own
// scene (night.js). Laid out in a 768×1344 reference, scaled by the screen's height. uRes: the drawing buffer's size in
// pixels. The board alone defines BELT: a soft shadow along the belt.
const FLOOR_COMMON = /* glsl */`
precision highp float;
uniform vec2 uRes;
const vec2 REF = vec2(768., 1344.);
// reference pixels per screen pixel: by height, so a wide screen shows more floor instead of a bigger weave
float scaleOf() { return max(uRes.y / REF.y, uRes.x / 2400.); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
`;
export const FLOOR_VERT = 'attribute vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }';
export const FLOOR_FRAG = FLOOR_COMMON + /* glsl */`
#ifdef BELT
uniform vec4 uBelt; uniform vec2 uBeltR; // the belt's centre and half size, its corner radius and half width: screen heights
#endif
const float VIGNETTE = .42; // the corners' darkening (the owner's «marcada», 8 Dec 2026)
void main() {
  float sc = scaleOf();
  vec2 p = vec2((gl_FragCoord.x - uRes.x * .5) / sc + REF.x * .5, REF.y - gl_FragCoord.y / sc);
  // the felt: an even nap, fine fibres brushed two ways, and a soft light over the board
  float nap = fbm(p * .018 + vec2(2.8, 6.4));
  float f1 = vnoise(p * vec2(1.15, .24) + nap * .9), f2 = vnoise(p * vec2(.24, 1.15) - nap * .9);
  float fiber = (f1 * .5 + f2 * .5 - .5) * .055;
  float spot = .84 + .26 * exp(-length((p - vec2(384., 560.)) * vec2(.9, .62)) / 580.);
  vec3 col = mix(vec3(.145, .185, .265), vec3(.175, .215, .30), nap) * spot + fiber + (hash2(gl_FragCoord.xy) - .5) * .01;
#ifdef BELT
  // a soft shadow along the belt, fading out 2.4 half belt widths away from its line (owner's pick of five, 8 Dec 2026)
  vec2 bq = abs((gl_FragCoord.xy - uRes * .5) / uRes.y - uBelt.xy) - uBelt.zw + uBeltR.x;
  float d = abs((length(max(bq, 0.)) + min(max(bq.x, bq.y), 0.) - uBeltR.x) / uBeltR.y);
  col *= 1. - .45 * smoothstep(2.4, .6, d);
#endif
  // a little darker under the top and bottom buttons, never to black
  float v = gl_FragCoord.y / uRes.y; // 0 bottom, 1 top
  col *= 1. - .3 * smoothstep(.86, 1., v) - .2 * smoothstep(.12, 0., v);
  // the vignette: the corners sink, the middle where the board sits keeps its light
  vec2 vu = (gl_FragCoord.xy - uRes * .5) / uRes.y;
  col *= 1. - VIGNETTE * smoothstep(.22, .62, length(vu * vec2(1.3, 1.)));
  gl_FragColor = vec4(col, 1.);
}`;
