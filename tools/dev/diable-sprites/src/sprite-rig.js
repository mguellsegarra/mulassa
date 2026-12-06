// The rig's baked atlas as a billboard in the three.js game (same API as ../../sprite.js, plus the view picked from
// where she walks): a quad with her feet on the floor, the frame chosen by view x move x time; the red cloth takes the tint.
// Views are front / three-quarter / side / back of the sheet; right-facing ones are the left-facing frames mirrored.
// facing: her heading in the game (rotation.y; 0 faces the camera). shoot() resolves when the fireball leaves the carretilla.
import * as THREE from 'three';

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = `uniform sampler2D uMap, uMask; uniform vec4 uCell; uniform vec3 uTint, uAmb; uniform float uTinted, uFlip;
  varying vec2 vUv;
  void main() {
    vec2 uv = uCell.xy + vec2(uFlip > .5 ? 1. - vUv.x : vUv.x, vUv.y) * uCell.zw;
    vec4 c = texture2D(uMap, uv);
    if (c.a < .02) discard;
    if (uTinted > .5) c.rgb = mix(c.rgb, uTint * c.r * 1.15, texture2D(uMask, uv).r);
    gl_FragColor = vec4(c.rgb * uAmb, c.a);
    #include <colorspace_fragment>
  }`;

export async function loadDiableRig(base) {
  const S = await (await fetch(new URL('diable.json', base))).json();
  const tl = new THREE.TextureLoader();
  const [map, mask] = await Promise.all(['diable.png', 'diable_mask.png'].map(f => tl.loadAsync(new URL(f, base).href)));
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, mask]) { t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; }
  return (height, opts) => build(S, map, mask, height, opts);
}

// heading (rotation.y, 0 = towards the camera) -> view and mirror. Back diagonals use the back (no back three-quarter on the sheet).
export function viewFor(facing) {
  const f = Math.atan2(Math.sin(facing), Math.cos(facing)), a = Math.abs(f) * 180 / Math.PI;
  const v = a < 25 ? 0 : a < 65 ? 1 : a < 120 ? 2 : 3;
  return { v, flip: f > 0 && v > 0 && v < 3 };   // the sheet's side and three-quarter look to screen-left: heading to screen-right mirrors
}

const _q = new THREE.Quaternion();
function build(S, map, mask, height, { tint = null, amb = [1, 1, 1] } = {}) {
  const [cw, ch] = S.cell, rows = S.rows, u = height / (S.sheetHeight * S.pxPerSheet);   // world units per px
  const uniforms = {
    uMap: { value: map }, uMask: { value: mask }, uCell: { value: new THREE.Vector4(0, 0, 1 / S.cols, 1 / rows) },
    uTint: { value: new THREE.Color(tint ?? '#ffffff') }, uTinted: { value: tint ? 1 : 0 }, uAmb: { value: new THREE.Vector3(...amb) }, uFlip: { value: 0 },
  };
  const geo = new THREE.PlaneGeometry(cw * u, ch * u);
  geo.translate((cw / 2 - S.feet[0]) * u, (S.feet[1] - ch / 2) * u, 0);   // her feet at the origin
  const quad = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true }));
  const root = new THREE.Group(), inner = new THREE.Group(), tip = new THREE.Object3D();
  root.add(inner); inner.add(quad); quad.add(tip);
  let mode = 'stand', t = 0, jumpT = 0, jumpLen = .42, blinkT = 9, nextBlink = 2 + Math.random() * 3, clip = null, view = { v: 0, flip: false };
  const A = S.anims;
  const show = (i) => {
    uniforms.uCell.value.x = (i % S.cols) / S.cols;
    uniforms.uCell.value.y = 1 - (Math.floor(i / S.cols) + 1) / rows;   // the atlas's rows run down; uv's v runs up
    uniforms.uFlip.value = view.flip ? 1 : 0;
    const [x, y] = S.tip[i], dx = (x - S.feet[0]) * (view.flip ? -1 : 1);
    tip.position.set(dx * u, (S.feet[1] - y) * u, .01);
  };
  const at = (name, k) => view.v * S.per + A[name].start + k;
  const loop = (name, time) => at(name, Math.floor(time * A[name].fps) % A[name].n);
  const api = {
    root, inner, tip, swing: 0, facing: 0,
    set(m, len) { mode = m; if (m === 'jump') { jumpT = 0; jumpLen = len ?? .42; } },
    get mode() { return mode; },
    // the throw: the shoot clip plays; the promise resolves on its fire frame (the fireball leaves the tip then)
    shoot() {
      if (clip) return clip.p;
      clip = { t: 0, fired: false }; clip.p = new Promise(r => (clip.fire = r)); return clip.p;
    },
    update(dt, camera) {
      inner.position.set(0, 0, 0); inner.scale.set(1, 1, 1);   // the game's squash and lift go on top, each frame
      dt = Math.max(0, dt);
      t += dt; blinkT += dt; nextBlink -= dt;
      if (nextBlink < 0) { blinkT = 0; nextBlink = 2 + Math.random() * 3; }
      view = viewFor(api.facing);
      let i;
      if (clip) {
        clip.t += dt;
        const k = Math.min(A.shoot.n - 1, Math.floor(clip.t * A.shoot.fps));
        if (!clip.fired && k >= A.shoot.fire) { clip.fired = true; clip.fire(); }
        i = at('shoot', k);
        if (clip.t * A.shoot.fps >= A.shoot.n + 2) clip = null;   // a short hold after the last frame
      } else if (mode === 'jump') { jumpT += dt; i = at('lift', Math.min(A.lift.n - 1, Math.floor(jumpT / jumpLen * A.lift.n))); }   // up in the air with the maça rising
      else if (mode === 'walk') i = loop('walk', t);
      else i = blinkT < .13 ? at('blink', 0) : loop('idle', t);
      show(i);
      root.parent?.getWorldQuaternion(_q).invert() ?? _q.identity();
      root.quaternion.copy(_q.multiply(camera.quaternion));
      root.updateMatrixWorld(true);
    },
  };
  return api;
}
