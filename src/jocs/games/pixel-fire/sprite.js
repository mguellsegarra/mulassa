// The diable noia as sprite frames baked from her 3D model (wip/fire-devils study: tools/dev/diables/sprites.js writes
// jocs/diables/sprites/): a quad facing the camera with her feet on the floor, drawn facing the way the game turns her
// (towards the camera, right, away, left), the frame picked by the move and the time; the suit's mask takes the colour.
// The game keeps moving its own group (g, body, arm); follow() copies that onto the quad each frame.
import * as THREE from 'three';

const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG = `uniform sampler2D uMap, uMask; uniform vec4 uCell; uniform vec3 uTint; uniform float uTinted;
  varying vec2 vUv;
  void main() {
    vec2 uv = uCell.xy + vUv * uCell.zw;
    vec4 c = texture2D(uMap, uv);
    if (c.a < .02) discard;
    // the suit takes the colour, keeping the baked shading (its red channel)
    if (uTinted > .5) c.rgb = mix(c.rgb, uTint * c.r * 1.15, texture2D(uMask, uv).r);
    gl_FragColor = c;   // no tone mapping: in the game's darker night she keeps her full light, as the blocks do
    #include <colorspace_fragment>
  }`;
const RED = '#e8261c';   // the suit as baked: this colour needs no tint
// the carretilla's umbrella: small sparks thrown out round the spike, arcing down, drawn in the diable's own frame so
// they go with her and leave no trail. Under an orthographic camera a point's size is in pixels.
const SPARKS = 60, SPARK_LIFE = .45;
const sparkTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#fff'); g.addColorStop(.45, '#ffe08a'); g.addColorStop(.6, '#ffb04000'); g.addColorStop(1, '#ff600000');   // a crisp dot, hardly any glow
  x.fillStyle = g; x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
})();
const glowTex = (() => {   // the carretilla's soft light on the night round her: a gaussian with no edge to read as a ball
  const N = 64, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), img = x.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const r2 = ((i + .5 - N / 2) ** 2 + (j + .5 - N / 2) ** 2) / (N / 2) ** 2, a = Math.exp(-r2 * 5) * (1 - Math.min(1, r2));
    img.data.set([255, 140 + 80 * Math.exp(-r2 * 12), 60, 255 * a], (j * N + i) * 4);
  }
  x.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
})();

export async function loadDiableSprite(base) {
  const S = await (await fetch(new URL('diable.json', base))).json();
  const tl = new THREE.TextureLoader();
  const [map, mask] = await Promise.all(['diable.png', 'diable_mask.png'].map((f) => tl.loadAsync(new URL(f, base).href)));
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, mask]) { t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; }
  return (height, tint) => build(S, map, mask, height, tint);
}

const _q = new THREE.Quaternion(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _b = new THREE.Vector3();
function build(S, map, mask, height, tint) {
  const [cw, ch] = S.cell, rows = Math.ceil(S.frames / S.cols), u = height / (S.height * S.pxPerMetre);   // units per px
  const uniforms = {
    uMap: { value: map }, uMask: { value: mask }, uCell: { value: new THREE.Vector4(0, 0, 1 / S.cols, 1 / rows) },
    uTint: { value: new THREE.Color() }, uTinted: { value: 0 },
  };
  const geo = new THREE.PlaneGeometry(cw * u, ch * u);
  geo.translate((cw / 2 - S.feet[0]) * u, (S.feet[1] - ch / 2) * u, 0);   // her feet at the origin
  const quad = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true }));
  const root = new THREE.Group(), inner = new THREE.Group(), tip = new THREE.Object3D();
  root.add(inner); inner.add(quad); quad.add(tip);
  const sk = Array.from({ length: SPARKS }, (_, i) => ({ k: Math.random() * Math.PI * 2, age: i / SPARKS * SPARK_LIFE, r: .8 + Math.random() * .4 }));
  const spos = new Float32Array(SPARKS * 3), scol = new Float32Array(SPARKS * 3), sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute('position', new THREE.BufferAttribute(spos, 3)); sgeo.setAttribute('color', new THREE.BufferAttribute(scol, 3));
  const umbMat = new THREE.PointsMaterial({
    size: 2 * devicePixelRatio, map: sparkTex, vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const umb = new THREE.Points(sgeo, umbMat);
  umb.frustumCulled = false; umb.visible = false;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
  umb.add(glow);
  let lit = false;
  let t = 0, jumpT = 0, mode = 'stand', blinkT = 9, nextBlink = 2 + Math.random() * 3, dir = 0;
  const setTint = (hex) => { uniforms.uTinted.value = hex && hex !== RED ? 1 : 0; if (hex) uniforms.uTint.value.set(hex); };
  setTint(tint);
  const show = (i) => {
    uniforms.uCell.value.x = (i % S.cols) / S.cols;
    uniforms.uCell.value.y = 1 - (Math.floor(i / S.cols) + 1) / rows;   // the atlas's rows run down; uv's v runs up
    const [x, y] = S.tip[i]; tip.position.set((x - S.feet[0]) * u, (S.feet[1] - y) * u, .01);
  };
  const at = (a, d, k) => S.anims[a].start + (S.anims[a].dirs > 1 ? d : 0) * S.anims[a].n + k;
  return {
    root, tip, setTint,
    umbrella(on) { lit = on; },
    // g: the game's group (where she stands, which way she faces, her size); body: its squash and bob; swing: the throw
    // (0 to 1.1); move: 'stand', 'walk', 'belt' (walking the rotllana) or 'jump' (jumpLen: how long the game's jump lasts)
    follow(g, body, swing, move, dt, camera, jumpLen = .93) {
      dt = Math.max(0, dt);   // a first frame can come with a negative step
      const belt = move === 'belt'; if (belt) move = 'walk';
      if (root.parent !== g.parent) (g.parent ?? root.parent)?.add(root);   // beside her group: its squashed scale would shear a tilted quad
      root.visible = g.visible && !!g.parent;
      if (!root.visible) { umb.visible = false; return; }
      if (move !== mode) { mode = move; jumpT = 0; }
      t += dt; blinkT += dt; nextBlink -= dt;
      if (nextBlink < 0) { blinkT = 0; nextBlink = 2 + Math.random() * 3; }
      // which way she faces on screen, from the group's turn: towards the camera, right, away or left
      _f.set(0, 0, 1).applyQuaternion(g.getWorldQuaternion(_q));
      _r.set(1, 0, 0).applyQuaternion(camera.quaternion); _b.set(0, 0, 1).applyQuaternion(camera.quaternion).setY(0);
      dir = ((Math.round(Math.atan2(_f.dot(_r), _f.dot(_b)) / (Math.PI / 2)) % 4) + 4) % 4;
      if (belt) dir = (dir + 3) % 4;   // on the rotllana the game turns her to the board: she walks a quarter turn to its left
      let i;
      if (swing > .05 && S.anims.throw) i = at('throw', dir, Math.min(S.anims.throw.n - 1, Math.round(swing / 1.1 * (S.anims.throw.n - 1))));
      else if (mode === 'jump') { jumpT += dt; i = at('jump', dir, Math.min(S.anims.jump.n - 1, Math.floor(jumpT / jumpLen * S.anims.jump.n))); }
      else if (mode === 'walk' || dir) i = at('walk', dir, mode === 'walk' ? Math.floor(t * S.anims.walk.fps) % S.anims.walk.n : 0);
      else i = blinkT < .07 || (blinkT > .11 && blinkT < .18) ? at('blink', 0, blinkT < .07 ? 1 : 0) : at('stand', 0, Math.floor(t * S.anims.stand.fps) % S.anims.stand.n);
      show(i);
      // stand where the group stands, at its size, with its bob and squash; face the camera square on (the frames were drawn
      // from its height)
      root.position.copy(g.position); root.position.y += body.position.y * g.scale.y;
      root.scale.setScalar(g.scale.x);
      inner.scale.set(body.scale.x, body.scale.y, 1);
      root.parent.getWorldQuaternion(_q).invert();
      root.quaternion.copy(_q.multiply(camera.quaternion));
      // the umbrella, round the carretilla, level in the world: about her height across
      if (umb.parent !== root.parent) root.parent.add(umb);
      umb.visible = lit;
      if (lit) {
        root.updateMatrixWorld(true); tip.getWorldPosition(_f); root.parent.worldToLocal(umb.position.copy(_f));
        const s = height * root.scale.x;
        glow.scale.setScalar(s * (1.9 + .12 * Math.sin(t * 17) * Math.sin(t * 9.1))); glow.material.opacity = .75 + .15 * Math.sin(t * 37) * Math.sin(t * 23.3);   // breathes and flickers
        sk.forEach((p, i) => {
          p.age += dt; if (p.age > SPARK_LIFE) { p.age -= SPARK_LIFE; p.k = Math.random() * Math.PI * 2; }
          const u = p.age / SPARK_LIFE, out = s * .55 * p.r * Math.sqrt(u);
          spos.set([Math.cos(p.k) * out, s * (.12 * u - .45 * u * u), Math.sin(p.k) * out], i * 3);
          const f = 1 - u; scol.set([f, f * (.5 + .5 * f), f * f * .3], i * 3);
        });
        sgeo.attributes.position.needsUpdate = sgeo.attributes.color.needsUpdate = true;
      }
    },
  };
}
