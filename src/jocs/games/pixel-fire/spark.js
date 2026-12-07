// Mulassa Pixel Fire — a shot as a thrown carretilla (owner's pick of 12 proposals, 7 Dec 2026): a small white-hot ball
// fizzing with sparks in three whirling jets, out of the maça's lit tip (read live as she trots) to the block, shedding
// sparks that hang and fall; on the block a few embers round the block's own pop. One Points buffer for
// every shot, nothing allocated per shot; it only dresses the shot, whose timing is shots.js's.
import * as THREE from 'three';

const SPARK_SHAPE = { glow: 0, ball: 1, ring: 2, wheel: 3, glint: 4, smoke: 5, ember: 6 };

const SPARK_VERT = `attribute vec4 color; attribute float size; attribute vec3 shape; uniform float uPx; varying vec4 vColor; varying vec3 vShape;
  void main() { vColor = color; vShape = shape; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = size * uPx; }`;
// shape: (kind, turn, v). turn: an angle, in rad; v: the kind's own amount (see each)
const SPARK_FRAG = `varying vec4 vColor; varying vec3 vShape;
  void main() {
    vec2 uv = gl_PointCoord * 2. - 1.; uv.y = -uv.y;
    float r = length(uv); if (r > 1.) discard;
    float kind = vShape.x, turn = vShape.y, v = vShape.z, ang = atan(uv.y, uv.x), a = 0., cover = 0.;
    vec3 c = vColor.rgb;
    if (kind < .5) a = exp(-r * r * 4.) * (1. - r * r); // glow
    else if (kind < 1.5) { // ball: toon fire with a licking rim; v its heat: how far out the white core reaches (over 1.4: all white)
      float e = r / (.85 + .07 * sin(ang * 3. + turn) + .045 * sin(ang * 7. - turn * 1.7)), m = r / .85;
      a = cover = 1. - smoothstep(.9, 1., e);
      c = mix(vec3(1., .98, .86), vec3(1., .84, .28), smoothstep(v * .5 - .04, v * .5 + .04, m));
      c = mix(c, vColor.rgb, smoothstep(v * .5 + .2, v * .5 + .28, m));
    } else if (kind < 2.5) { // ring: v its thickness, as a part of the radius
      a = cover = 1. - smoothstep(v * .55, v, abs(r - (1. - v)));
    } else if (kind < 3.5) { // wheel: two arms of fire wound round a hot core; v unwinds it (thinner arms, no core)
      float arm = cos(2. * (ang - turn) + 8.5 * r), edge = mix(-.45, .8, r) + 1.3 * v;
      a = smoothstep(edge, edge + .22, arm) * (1. - smoothstep(.86, 1., r));
      a = cover = max(a, 1. - smoothstep(.2, .27, r / max(.01, 1. - v)));
      c = mix(vec3(1., .97, .8), mix(vec3(1., .8, .22), vColor.rgb, smoothstep(.34, .62, r)), smoothstep(.14, .3, r));
      c = mix(c, vColor.rgb, min(1., 2. * v));
    } else if (kind < 4.5) { // glint: a four-point star
      float cs = cos(turn), sn = sin(turn); vec2 p = abs(vec2(cs * uv.x - sn * uv.y, sn * uv.x + cs * uv.y));
      a = clamp(.085 / (p.x * p.y + .085) - r, 0., 1.); a *= sqrt(a); cover = .9 * a;
      c = mix(c, vec3(1.), a * a * .7);
    } else if (kind < 5.5) { // smoke: a soft lumpy puff
      a = cover = 1. - smoothstep(.4, 1., r / (.87 + .08 * sin(ang * 3. + turn) + .05 * sin(ang * 5. - turn)));
    } else { // ember: a plain hot dot
      a = cover = 1. - smoothstep(.72, 1., r);
      c = mix(min(c * 1.35 + .1, 1.), c, smoothstep(.15, .6, r));
    }
    gl_FragColor = vec4(c * a, cover) * vColor.a;
  }`;

// `look`: { after: s the burst lasts, per: points a shot needs at most, ball: the ball's radius in her heights (the curve
// clears her face by it), curve: { bulge: [lo, hi], lift, wiggle: [lo, hi] } in her heights, draw(s, fx) }
function createSparkPool({ scene, camera }, { shots = 128, per, after, ball = 0.25, curve, draw }) {
  const MAX = shots * per;
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 4), size = new Float32Array(MAX), shape = new Float32Array(MAX * 3);
  const geo = new THREE.BufferGeometry();
  for (const [name, array, n] of [['position', pos, 3], ['color', col, 4], ['size', size, 1], ['shape', shape, 3]]) {
    geo.setAttribute(name, new THREE.BufferAttribute(array, n).setUsage(THREE.DynamicDrawUsage));
  }
  geo.setDrawRange(0, 0);
  const uniforms = { uPx: { value: 1 } };
  // no depth test: the curve keeps it off her face, not the depth; under the ammo counts (renderOrder 10)
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.renderOrder = 5;
  const buffer = new THREE.Vector2();
  points.onBeforeRender = (renderer) => { uniforms.uPx.value = (renderer.getDrawingBufferSize(buffer).y * camera.zoom) / (camera.top - camera.bottom); };
  scene.add(points);

  const v = () => new THREE.Vector3();
  const slots = Array.from({ length: shots }, () => ({ live: false, a: null, age: 0, dur: 1, h: 1, amp: 0, phase: 0, seed: 0, spin: 1, fresh: false, tip: v(), to: v(), c1: v(), c2: v(), n: v() }));
  const R = v(), U = v(), head = v(), d = v(), p = v();

  // the path at k (0 the tip, 1 the block): a cubic whose controls ride with the tip, plus a wiggle that dies at both ends
  function at(s, k, out) {
    const m = 1 - k, a = 3 * m * m * k, b = 3 * m * k * k, w = s.amp * Math.sin(Math.PI * k) * Math.sin(3 * Math.PI * k + s.phase);
    return out.copy(s.tip).multiplyScalar(1 - k * k * k).addScaledVector(s.c1, a).addScaledVector(s.c2, b).addScaledVector(s.to, k * k * k).addScaledVector(s.n, w);
  }
  // the ball leaves the tip small and is whole a quarter of the way: so is the room it needs round her face
  const grown = (k) => Math.min(1, 0.35 + 2.6 * k);
  const crossesHead = (s) => {
    for (let i = 1; i < 24; i++) {
      at(s, i / 24, p).sub(head);
      const x = p.dot(R), y = p.dot(U), room = (0.24 + ball * grown(i / 24)) * s.h;
      if (x * x + y * y < room * room) return true;
    }
    return false;
  };

  // `a`: the diable (its tip and sprite root); `to`: the block's point; `dur`: the shot's flight, in s
  function fire(a, to, dur) {
    let s = slots[0];
    for (const o of slots) { if (!o.live) { s = o; break; } if (o.age > s.age) s = o; }
    s.live = s.fresh = true; s.a = a; s.age = 0; s.dur = dur; s.to.copy(to);
    const h = (s.h = 1.5 * a.sp.root.scale.x);
    a.tip.getWorldPosition(s.tip);
    R.set(1, 0, 0).applyQuaternion(camera.quaternion); U.set(0, 1, 0).applyQuaternion(camera.quaternion);
    head.copy(a.sp.root.position).addScaledVector(U, 0.56 * h);
    d.subVectors(to, s.tip);
    const dx = d.dot(R), dy = d.dot(U);
    // sideways to the shot, on the side away from her head
    s.n.copy(R).multiplyScalar(-dy).addScaledVector(U, dx).normalize();
    if (p.subVectors(s.tip, head).dot(s.n) < 0) s.n.negate();
    const { bulge: b, lift, wiggle: w } = curve;
    const bulge = (b[0] + (b[1] - b[0]) * Math.random()) * h, out = p.dot(R) < 0 ? -1 : 1;
    s.amp = (w[0] + (w[1] - w[0]) * Math.random()) * h; s.phase = Math.random() * 6.3; s.seed = Math.random(); s.spin = Math.random() < 0.5 ? -1 : 1;
    s.c1.copy(d).multiplyScalar(0.25).addScaledVector(s.n, bulge).addScaledVector(U, lift * h);
    s.c2.copy(d).multiplyScalar(0.7).addScaledVector(s.n, 0.6 * bulge).addScaledVector(U, 0.5 * lift * h);
    // a block past her face: out sideways from the maça first, further each try, and round
    for (let j = 1; j < 6 && crossesHead(s); j++) {
      s.c1.copy(R).multiplyScalar(out * 0.35 * j * h).addScaledVector(U, 0.4 * h);
      s.c2.copy(R).multiplyScalar(out * 0.4 * j * h).addScaledVector(U, 0.75 * dy);
      s.amp *= 0.5;
    }
  }

  let n = 0;
  // one point: where, how wide (world units), its colour and alpha, its shape, the shape's turn and amount
  function put(at3, wide, r, g, b, alpha = 1, kind = 0, turn = 0, amount = 0) {
    if (n >= MAX || alpha <= 0 || wide <= 0) return;
    pos[3 * n] = at3.x; pos[3 * n + 1] = at3.y; pos[3 * n + 2] = at3.z;
    col[4 * n] = r; col[4 * n + 1] = g; col[4 * n + 2] = b; col[4 * n + 3] = Math.min(1, alpha);
    shape[3 * n] = kind; shape[3 * n + 1] = turn; shape[3 * n + 2] = amount;
    size[n++] = wide;
  }
  const fx = { put, at, grown, R, U, q: v(), o: v() };

  // after the diables are posed, so the tip read is this frame's
  function step(dt) {
    const had = n; n = 0;
    R.set(1, 0, 0).applyQuaternion(camera.quaternion); U.set(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const s of slots) {
      if (!s.live) continue;
      if (s.fresh) s.fresh = false; else s.age += dt; // as the shot's tween counts it
      if (s.age >= s.dur + after) { s.live = false; s.a = null; continue; }
      if (s.age < s.dur) s.a.tip.getWorldPosition(s.tip); // after the hit she may be spinning away: the start stays put
      draw(s, fx);
    }
    geo.setDrawRange(0, n);
    if (n || had) for (const name in geo.attributes) geo.attributes[name].needsUpdate = true;
  }
  function clear() { for (const s of slots) { s.live = false; s.a = null; } n = 0; geo.setDrawRange(0, 0); }

  return { fire, step, clear };
}


const CARR_AFTER = 0.46, CARR_SHED = 8, CARR_JETS = 3, CARR_FIZZ = 15, CARR_RAIN = 10;
const fizz = (i, frame) => { const x = Math.sin(i * 12.9898 + frame * 78.233) * 43758.5453; return x - Math.floor(x); }; // 0..1, new each frame

function drawCarretilla(s, { put, at, grown, R, U, q, o }) {
  const { age, dur, h } = s, hit = age - dur, turn = s.spin * (s.phase + 36 * age), frame = Math.floor(age * 60 + 97 * s.seed);
  // the sparks it sheds stay where they left it, fall and twinkle; they outlive the flight
  for (let j = 0; j < CARR_SHED; j++) {
    const born = (dur * (j + 0.5)) / CARR_SHED, life = (age - born) / 0.34;
    if (life < 0 || life >= 1) continue;
    at(s, born / dur, q).addScaledVector(R, Math.sin(s.phase + j * 2.4) * 0.3 * h * life).addScaledVector(U, (0.14 * Math.cos(s.phase + j * 4.1) * life - 0.7 * life * life) * h);
    put(q, (0.36 - 0.16 * life) * h * (0.7 + 0.3 * Math.sin(age * 60 + j * 1.7)), 1, 0.85 - 0.45 * life, 0.45 - 0.4 * life, 1 - life * life, SPARK_SHAPE.glint, j + age * 8);
  }
  if (age < 0.07) put(s.tip, (0.7 - 4 * age) * h, 1, 0.6, 0.18, 1 - age / 0.07, SPARK_SHAPE.glow); // the flash on the maça
  if (hit <= 0) {
    const g = grown(age / dur);
    at(s, age / dur, q);
    put(q, 1.0 * h * g, 1, 0.5, 0.1, 0.55, SPARK_SHAPE.glow);
    for (let i = 0; i < CARR_FIZZ; i++) { // its sparks: three whirling jets, bent back, thrown afresh every frame so they fizz
      const far = fizz(i, frame), ang = turn + (i % CARR_JETS) * ((Math.PI * 2) / CARR_JETS) + fizz(i + 31, frame) - s.spin * 1.6 * far, reach = (0.12 + 0.3 * far) * h * g;
      o.copy(q).addScaledVector(R, Math.cos(ang) * reach).addScaledVector(U, Math.sin(ang) * reach);
      if (i % 4) put(o, (0.15 - 0.08 * far) * h * g, 1, 0.9 - 0.4 * far, 0.45 - 0.35 * far, 1, SPARK_SHAPE.ember);
      else put(o, 0.34 * h * g, 1, 0.92, 0.6, 1, SPARK_SHAPE.glint, ang);
    }
    put(q, 0.36 * h * g, 1, 0.62, 0.12, 1, SPARK_SHAPE.ball, turn, 1.1);
    return;
  }
  const k = hit / CARR_AFTER, out = 1 - (1 - k) * (1 - k);
  // on the block only small embers, out and up, then down: the block's own pop is the hit (owner, 7 Dec 2026: no tro star over it)
  for (let j = 0; j < CARR_RAIN; j++) {
    const ang = s.phase + (j / CARR_RAIN) * Math.PI * 2 + 0.3 * Math.sin(j * 5.3), reach = (0.42 + 0.08 * ((j * 7) % 5)) * h * out;
    o.copy(s.to).addScaledVector(R, Math.cos(ang) * reach).addScaledVector(U, 0.8 * Math.sin(ang) * reach + (0.45 * out - 1.1 * k * k) * h);
    put(o, (0.13 - 0.07 * k) * h, 1, 0.8 - 0.45 * k, 0.3 - 0.25 * k, 1 - k * k * k, SPARK_SHAPE.ember);
  }
}

export const createSparks = (stage) => createSparkPool(stage, {
  after: CARR_AFTER, per: 40, ball: 0.33, curve: { bulge: [0.2, 0.5], lift: 0.3, wiggle: [0.03, 0.08] }, draw: drawCarretilla,
});
