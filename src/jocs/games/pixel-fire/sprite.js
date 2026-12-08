// The diable noia (kawaii «C1») animated live: the 2D cut-out rig (diableRig.js, clips in diableAnim.js) bends one mesh
// per diable every rendered frame, from continuous time, so it is as smooth as the screen. All of them share one texture
// of the parts and its suit mask (public/jocs/pixel-fire/sprites/, packed by tools/dev/diable-sprites/tools/bake.mjs … a)
// and each is one draw call. The mesh stands with her feet on the floor, facing the camera; the view comes from the way
// the game turns her on screen, the clip from the move (idle, walk, trot, jump, shoot, lift), the red suit takes the
// tint. The game keeps moving its own group (g, body); follow() copies that onto the mesh each frame. shoot() plays the
// throw and resolves when the spark leaves the maça.
import * as THREE from 'three';
import { VIEWS, BODY, GROUND, PARTS, RIGID, pt, prepare } from './diableRig.js';
import { CHANNELS, THROW_KEYS, buildTables, walkSpeed } from './diableAnim.js';

const VERT = `attribute vec2 aShift; uniform float uBlink; varying vec2 vUv;
  void main() { vUv = uv + aShift * uBlink; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
// The texture is premultiplied sRGB and goes out as it is (no tone mapping: in the game's darker night she keeps her full
// light, as the blocks do). The suit (the mask: no skin, hair, shoes or maça) takes the colour, keeping its shading (the
// red channel), worked in linear light. The mask runs over the line art too, so no red rim is left at its edges; only
// pixels that are still red and not near black take the colour, so the face's lines and the hair beside them stay as drawn
const FRAG = `uniform sampler2D uMap, uMask; uniform vec3 uTint; uniform float uTinted, uFade;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uMap, vUv, -.4);
    if (c.a < .02) discard;
    if (uTinted > .5) {
      float m = min(1., texture2D(uMask, vUv, -.4).r / c.a);
      if (m > 0.) {
        vec3 s = c.rgb / c.a, l = mix(s / 12.92, pow((s + .055) / 1.055, vec3(2.4)), step(.04045, s));
        l = mix(l, uTint * l.r * 1.15, m * smoothstep(.025, .12, l.r) * (1. - smoothstep(.08, .2, l.g / max(l.r, .001))));
        c.rgb = linearToOutputTexel(vec4(l, 1.)).rgb * c.a;
      }
    }
    gl_FragColor = c * uFade;
  }`;
// A faded diable first lays down her nearest part's depth alone, so her parts never show through one another
const DEPTH_FRAG = `uniform sampler2D uMap; varying vec2 vUv;
  void main() { if (texture2D(uMap, vUv, -.4).a < .5) discard; gl_FragColor = vec4(0.); }`;
const RED = '#e8261c';   // the suit as drawn: this colour needs no tint
// the levels' black would sink into the dark ground: her suit wears a charcoal (owner, 8 Dec 2026), the blocks stay black
const SUIT = { '#2a1d18': '#4e4b55' };
// grid step per part (view px): only as fine as its bend needs at phone size; the pole only bends along its length
const CELL = { head: [34, 34], torso: [26, 26], ponytail: [22, 22], leg_a: [16, 14], leg_b: [16, 14], arm_free: [18, 18], arm_hold: [15, 15], maca: [200, 30] };
const EDGE = 4;          // view px of the parts' empty margin the grids take in, for the filtering
// The ammo count hangs from this height (view px): actors.js puts it 1.6 × as far under her feet as this is over them.
// A fixed height, not a point of the drawing, so a new drawing leaves the count where it is
const COUNT_FROM = 619;
const DEPTH = .004;      // each part this much nearer than the one under it (of 1.5 tall), so the depth test keeps the order
// on the profile, which arm is nearer is only the drawing order: the maça's arm and pole in front of her body, but under
// her head, as the wind-up swings the pole across the face (it never goes over it, the owner's rule)
const NEAR = ['ponytail', 'foot_b', 'leg_b', 'foot_a', 'leg_a', 'arm_free', 'torso', 'arm_hold', 'maca', 'fingers', 'head'];

export const glowTex = (() => {   // the carretilla's soft light on the night round her: a gaussian with no edge to read as a ball
  const N = 64, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), img = x.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const r2 = ((i + .5 - N / 2) ** 2 + (j + .5 - N / 2) ** 2) / (N / 2) ** 2, a = Math.exp(-r2 * 5) * (1 - Math.min(1, r2));
    img.data.set([255, 140 + 80 * Math.exp(-r2 * 12), 60, 255 * a], (j * N + i) * 4);
  }
  x.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
})();

// A view's grids in drawing order: rest points, uvs (and the shift to the closed eyes), triangles
function template(J, view, order) {
  const V = J.views[view], [W, H] = J.size, rest = [], uv = [], shift = [], index = [], parts = [];
  order.forEach((name, layer) => {
    const p = V.pieces[name], shut = name === 'head' && V.pieces.head_blink;
    const w = p.w + 2 * EDGE, h = p.h + 2 * EDGE, cell = RIGID.has(name) ? [1e4, 1e4] : CELL[name];
    const nx = Math.ceil(w / cell[0]), ny = Math.ceil(h / cell[1]), first = rest.length / 2;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = -EDGE + w * i / nx, y = -EDGE + h * j / ny;
      rest.push(p.x + x, p.y + y);
      uv.push((p.a[0] + x * J.scale) / W, (p.a[1] + y * J.scale) / H);
      shift.push(shut ? (shut.a[0] - p.a[0]) / W : 0, shut ? (shut.a[1] - p.a[1]) / H : 0);
      if (i < nx && j < ny) { const a = first + j * (nx + 1) + i, b = a + nx + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    parts.push({ map: PARTS[name], end: rest.length / 2, z: layer * DEPTH });
  });
  return { view, V, parts, rest: new Float32Array(rest), uv: new Float32Array(uv), shift: new Float32Array(shift), index: new Uint16Array(index) };
}

// The pose being drawn, one object for every diable: sample() fills it from a clip's table
const POSE = { legA: {}, legB: {}, hold: {} };
const TARGET = CHANNELS.map((c) => (c.includes('.') ? POSE[c.split('.')[0]] : POSE)), KEY = CHANNELS.map((c) => c.split('.').pop());
const N = CHANNELS.length;
// the table's row at sample s (fractional), interpolated into `row`
function sample(T, s, row) {
  const last = T.n - 1;
  let i = Math.floor(s), j = i + 1, f = s - i;
  if (T.loop) { i %= T.n; j %= T.n; } else { if (i >= last) { i = j = last; f = 0; } else if (i < 0) { i = j = 0; f = 0; } }
  const d = T.data;
  for (let c = 0; c < N; c++) row[c] = d[i * N + c] + (d[j * N + c] - d[i * N + c]) * f;
}
function apply(row) {
  for (let c = 0; c < N; c++) TARGET[c][KEY[c]] = row[c];
  POSE.blink = POSE.blink > .5;
}

export async function loadDiableSprite(base) {
  const J = await (await fetch(new URL('parts.json', base))).json();
  const tl = new THREE.TextureLoader();
  const [map, mask] = await Promise.all(['parts.webp', 'parts_m.webp'].map((f) => tl.loadAsync(new URL(f, base).href)));
  map.premultiplyAlpha = true; mask.format = THREE.RedFormat;   // the mask: one byte a pixel, no colour
  for (const t of [map, mask]) { t.flipY = false; t.anisotropy = 4; }
  const templates = Object.fromEntries(VIEWS.map((v) => [v, template(J, v, J.views[v].order)]));
  templates.sideNear = template(J, 'side', NEAR);
  const tables = Object.fromEntries(VIEWS.map((v) => [v, buildTables(v)]));
  const shared = { map, mask, templates, tables };
  return (height, tint) => build(shared, height, tint);
}

// Her heading on screen (0 towards the camera, + to the right, π away) → the view and its mirror. The drawing's side and
// three-quarter look to screen-left, so a heading to the right mirrors; back diagonals use the back (no back three-quarter).
// On the rotllana the maça is always in her left hand, the one towards its centre (the owner, 7 Dec 2026; she trots
// anticlockwise). Face on, from behind and in the left-facing drawings that is as drawn, with the profile's arm in front as
// it is the near one. The profile mirrored to walk right keeps that arm behind, the far one; a mirrored three-quarter
// would swap hands, so it is not used.
export function viewFor(phi, belt = false) {
  const a = Math.abs(phi) * 180 / Math.PI;
  let v = a < 25 ? 'front' : a < 65 ? 'q34' : a < 120 ? 'side' : 'back';
  if (belt && v === 'q34' && phi > 0) v = a < 45 ? 'front' : 'side';
  const flip = (v === 'q34' || v === 'side') && phi > 0;
  return { v, flip, near: belt && !flip && v === 'side' };
}

const _q = new THREE.Quaternion(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3();
function build({ map, mask, templates, tables }, height, tint) {
  const u = height / BODY;   // units per view px
  const all = Object.values(templates), verts = Math.max(...all.map((t) => t.rest.length / 2)), tris = Math.max(...all.map((t) => t.index.length));
  const geo = new THREE.BufferGeometry();
  const attr = (array, size) => new THREE.BufferAttribute(array, size);
  const position = attr(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage), uv = attr(new Float32Array(verts * 2), 2), shift = attr(new Float32Array(verts * 2), 2);
  const index = attr(new Uint16Array(tris), 1);
  geo.setAttribute('position', position); geo.setAttribute('uv', uv); geo.setAttribute('aShift', shift); geo.setIndex(index);
  const uniforms = { uMap: { value: map }, uMask: { value: mask }, uTint: { value: new THREE.Color() }, uTinted: { value: 0 }, uBlink: { value: 0 }, uFade: { value: 1 } };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, side: THREE.DoubleSide, forceSinglePass: true });
  const depthMat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: DEPTH_FRAG, colorWrite: false, transparent: true, side: THREE.DoubleSide, forceSinglePass: true });
  const depthOnly = new THREE.Mesh(geo, depthMat); // created before the mesh: same depth, so it draws first
  depthOnly.frustumCulled = false; depthOnly.visible = false;
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;   // its points move every frame
  const root = new THREE.Group(), inner = new THREE.Group(), tip = new THREE.Object3D();
  root.add(inner); inner.add(depthOnly, mesh); inner.add(tip);
  const countAt = new THREE.Object3D();
  countAt.position.y = (GROUND - COUNT_FROM) * u;   // as at rest, before her first frame
  inner.add(countAt);
  // the carretilla's light: a small glow at the maça's tip, no sparks (they cluttered the rotllana at phone size)
  const umb = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
  umb.visible = false;
  let lit = false;
  // the throw on the rotllana: asked for (a shot since the last one fired) and the trot key it is on
  let asked = false, throwAt = null;
  let t = Math.random() * 12, wt = 0, jumpT = 0, mode = 'stand', blinkT = 9, nextBlink = 2 + Math.random() * 3, clip = null, shown = null;
  // the pose drawn last, and the one a change of move or clip blends from, so nothing pops
  const row = new Float32Array(N), from = new Float32Array(N);
  let doing = '', blend = 1;
  const prev = new THREE.Vector3(), seen = { ok: false };
  const setTint = (colour) => { const hex = SUIT[colour] ?? colour; uniforms.uTinted.value = hex && hex !== RED ? 1 : 0; if (hex) uniforms.uTint.value.set(hex); };
  setTint(tint);
  const use = (T) => {
    if (shown === T) return;
    shown = T;
    for (const [a, data] of [[uv, T.uv], [shift, T.shift], [index, T.index]]) { a.array.set(data); a.needsUpdate = true; }
    geo.setDrawRange(0, T.index.length);
  };
  // bends the view's grids with the pose in POSE
  const bend = (T) => {
    prepare(T.V, T.view, POSE);
    const rest = T.rest, p = position.array, hip = T.V.pieces.torso.pivot[0];
    let i = 0;
    for (let k = 0; k < T.parts.length; k++) {
      const { map: point, end, z } = T.parts[k];
      for (; i < end; i++) {
        pt[0] = rest[2 * i]; pt[1] = rest[2 * i + 1];
        point();
        p[3 * i] = (pt[0] - hip) * u; p[3 * i + 1] = (GROUND - pt[1]) * u; p[3 * i + 2] = z;
      }
    }
    position.needsUpdate = true;
    pt[0] = T.V.spike[0]; pt[1] = T.V.spike[1];
    PARTS.maca();
    tip.position.set((pt[0] - hip) * u * mesh.scale.x, (GROUND - pt[1]) * u, .05);
    pt[0] = hip; pt[1] = COUNT_FROM;   // it rides the torso
    PARTS.torso();
    countAt.position.set((pt[0] - hip) * u * mesh.scale.x, (GROUND - pt[1]) * u, .05);
  };
  // a one-shot clip (shoot, lift), off the belt. A shot asked while the clip plays (faster than it lasts) waits for its fire
  // key, or goes at once if that has passed; the clip starts again once it ends. A different clip cuts the last short,
  // resolving its waiting promise so no shot is lost
  const play = (name) => {
    if (clip?.name === name) return clip.fired ? Promise.resolve() : clip.p;
    if (clip && !clip.fired) clip.fire();
    clip = { name, t: 0, fired: false };
    clip.p = new Promise((r) => (clip.fire = () => { clip.fired = true; r(); }));
    return clip.p;
  };
  return {
    root, tip, setTint,
    // a diable behind the head of her queue, out of reach: see-through as her count (owner, 8 Dec 2026)
    fade(on) { uniforms.uFade.value = on ? .45 : 1; depthOnly.visible = on; },
    // the world point the ammo count hangs from (root's matrix up to date)
    chest(out) { return countAt.getWorldPosition(out); },
    umbrella(on) { lit = on; },
    // standing: resolves on the shoot clip's fire key. On the rotllana the throw rides on the trot and the spark has gone
    shoot() { if (mode !== 'trot') return play('shoot'); asked = true; return Promise.resolve(); },
    lift() { play('lift'); },   // the maça up, the carretilla spraying while it is held
    dispose() { geo.dispose(); material.dispose(); depthMat.dispose(); umb.material.dispose(); root.removeFromParent(); umb.removeFromParent(); },
    // g: the game's group (where she stands, which way she faces, her size); body: its squash and bob; move: 'stand', 'walk',
    // 'belt' (trotting round the rotllana) or 'jump' (jumpLen: how long the game's jump lasts)
    follow(g, body, move, dt, camera, jumpLen = .93) {
      dt = Math.max(0, dt);   // a first frame can come with a negative step
      const belt = move === 'belt'; if (belt) move = 'trot';
      if (root.parent !== g.parent) (g.parent ?? root.parent)?.add(root);   // beside her group: its squashed scale would shear a tilted mesh
      root.visible = g.visible && !!g.parent;
      if (!root.visible) { umb.visible = false; seen.ok = false; doing = ''; return; }
      if (move !== mode) { mode = move; jumpT = 0; }
      // a shot can land before her first frame on the belt: that one rides on the trot too
      if (mode === 'trot' && clip?.name === 'shoot') { clip.fire(); clip = null; asked = true; }
      if (mode !== 'trot') { asked = false; throwAt = null; }
      t += dt; blinkT += dt; nextBlink -= dt;
      // which way she faces on screen, from the group's turn
      _f.set(0, 0, 1).applyQuaternion(g.getWorldQuaternion(_q));
      _r.set(1, 0, 0).applyQuaternion(camera.quaternion); _b.set(0, 0, 1).applyQuaternion(camera.quaternion).setY(0);
      let phi = Math.atan2(_f.dot(_r), _f.dot(_b));
      if (belt) phi -= Math.PI / 2;   // on the rotllana the game turns her to the board: she walks a quarter turn to its left
      const view = viewFor(Math.atan2(Math.sin(phi), Math.cos(phi)), belt);
      const T = templates[view.near ? 'sideNear' : view.v], A = tables[view.v];
      if (shown && shown.view !== T.view) blend = 1;   // another drawing: nothing to blend from
      // how fast she crosses the screen, in view px/s: the walk's or trot's rate follows it so a planted foot stays put
      _p.copy(g.position);
      let v = 0;
      if (seen.ok && dt > 0) { _p.sub(prev); v = Math.hypot(_p.dot(_r), _p.dot(_b.set(0, 1, 0).applyQuaternion(camera.quaternion))) / dt / (u * g.scale.x); }
      prev.copy(g.position); seen.ok = true;
      const ws = walkSpeed(view.v, mode === 'trot' ? 'trot' : 'walk');
      wt += dt * (ws > 0 ? Math.min(2.5, Math.max(.5, v / ws)) : 1);
      let tab, s, hold = false, now = mode;
      if (clip) {
        clip.t += dt;
        tab = A[clip.name]; now = clip.name;
        const k = clip.t * tab.fps;
        if (!clip.fired && tab.fire != null && k >= tab.fire) clip.fire();
        hold = clip.name === 'lift' && k >= tab.hold[0] - 1 && k <= tab.hold[1] + 1;
        s = k * tab.perKey;
        if (clip.t >= (tab.keys + 2) / tab.fps) { clip.fire(); clip = null; }   // a short hold after the last key
      } else if (mode === 'jump') {
        jumpT += dt; tab = A.jump; s = Math.min(1, jumpT / jumpLen) * tab.keys * tab.perKey;
      } else if (mode === 'trot') {
        // the trot's own clock drives both, so the legs never jump; the throw waits for its next start in the stride, with
        // a key of wind-up before it
        const { len, every, fire } = THROW_KEYS, k = wt * A.trot.fps;
        if (throwAt != null && k >= throwAt + len) throwAt = null;
        if (asked && throwAt == null) { throwAt = Math.ceil((k + 1) / every) * every; asked = false; }
        if (throwAt != null && k < throwAt + fire) asked = false;   // a shot before the fire key is this throw
        if (throwAt != null && k >= throwAt - 1) { tab = A.throws[(throwAt % A.trot.keys) / every]; s = (k - throwAt + 1) * tab.perKey; }
        else { tab = A.trot; s = k * tab.perKey; }
      } else if (mode === 'walk') { tab = A.walk; s = wt * tab.fps * tab.perKey; }
      else { tab = A.idle; s = t * tab.fps * tab.perKey; }
      if (now !== doing) { from.set(row); blend = doing ? 0 : 1; doing = now; }
      sample(tab, s, row);
      if (blend < 1) {
        blend = Math.min(1, blend + dt / .1);
        // from the last drawn pose towards the new clip's
        for (let c = 0; c < N; c++) row[c] = from[c] + (row[c] - from[c]) * blend;
      }
      apply(row);
      if (nextBlink < 0) { blinkT = 0; nextBlink = 2 + Math.random() * 3; }
      uniforms.uBlink.value = POSE.blink || (mode === 'stand' && !clip && blinkT < .14) ? 1 : 0;
      use(T);
      mesh.scale.x = view.flip ? -1 : 1;
      bend(T);
      // stand where the group stands, at its size, with its bob and squash; face the camera square on
      root.position.copy(g.position); root.position.y += body.position.y * g.scale.y;
      root.scale.setScalar(g.scale.x);
      inner.scale.set(body.scale.x, body.scale.y, 1);
      root.parent.getWorldQuaternion(_q).invert();
      root.quaternion.copy(_q.multiply(camera.quaternion));
      // the carretilla's light, at the maça's tip, level in the world
      if (umb.parent !== root.parent) root.parent.add(umb);
      const on = lit || hold; umb.visible = on;
      if (on) {
        root.updateMatrixWorld(true); tip.getWorldPosition(_f); root.parent.worldToLocal(umb.position.copy(_f));
        const size = height * root.scale.x;
        umb.scale.setScalar(size * (1 + .12 * Math.sin(t * 17) * Math.sin(t * 9.1))); umb.material.opacity = .75 + .15 * Math.sin(t * 37) * Math.sin(t * 23.3);   // breathes and flickers
      }
    },
  };
}
