// Study page for the Ball de Diables' diable noia (dev only): Tripo's smart mesh with its Mixamo rig (no ponytail: the
// simplest mesh), the originals' prints and face projected on as decals, and her maça's carretilla lit in a correfoc night.
// Drag to orbit; the buttons pose and frame her.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addDecals, eyeLids } from './decals.js';
import { createMotion } from './motion.js';
import { createMaca } from './maca.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// what is going on, on the page itself: loading, or the error that stopped it (a phone has no console)
const msg = document.getElementById('msg'), say = t => { msg.textContent = t; msg.hidden = !t; };
addEventListener('error', e => say('Error: ' + e.message));
addEventListener('unhandledrejection', e => say('Error: ' + (e.reason?.message ?? e.reason)));
say('Carregant…');

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
// correfoc night: the game's NIGHT_BLUE (src/figures/common/night.js, which needs the game's stage) with a cold moon;
// the warm light is the carretilla's own (maca.js)
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0b0d1c'); scene.fog = new THREE.Fog('#0b0d1c', 3, 9);
scene.add(new THREE.HemisphereLight('#2a3058', '#2a2030', 1.8));
const moon = new THREE.DirectionalLight('#8ea2ff', 1); moon.position.set(-1.5, 3, -2); scene.add(moon);
// a soft warm fill from the front (the correfoc's other fires): with the carretilla's light alone, overhead, her face goes black
const fill = new THREE.DirectionalLight('#ffb27a', .7); fill.position.set(.5, 1, 3); scene.add(fill);
const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshStandardMaterial({ color: '#4a3c30', roughness: .95 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -.002; scene.add(floor);
const camera = new THREE.PerspectiveCamera(30, 1, .02, 40);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.minDistance = .3; controls.maxDistance = 8;

const VIEWS = { front: [[0, .7, 3.2], [0, .58, 0]], back: [[0, .6, -2.6], [0, .48, 0]], side: [[2.6, .55, .2], [0, .48, 0]],
  face: [[0, .62, .75], [0, .58, 0]] };
// views sit round where she stands now; each move picks its own view, and the camera then follows her over the floor
const root = new THREE.Group(); scene.add(root);
const view = v => {
  const [p, t] = VIEWS[v], at = new THREE.Vector3(root.position.x, 0, root.position.z);
  camera.position.set(...p).add(at); controls.target.set(...t).add(at);
};
const MOVE_VIEW = { stand: 'front', walk: 'walk', jump: 'jump' };
VIEWS.walk = [[1.9, 1, 2.2], [0, .45, 0]]; VIEWS.jump = [[3.2, .75, .3], [0, .62, 0]];   // room above her for the jump
view(new URLSearchParams(location.search).get('v') ?? 'front');
const followed = new THREE.Vector3();

// bloom so the sparks and the light burn, then a grade: warm shadows and a vignette (grain read as noise on her)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .45, .72); composer.addPass(bloom);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c += vec3(.012, .004, 0.) * (1. - dot(c, vec3(.33)));                       // warm the darks
      vec2 q = vUv - .5; c *= 1. - .55 * dot(q, q) * 2.2;                          // vignette
      gl_FragColor = vec4(c, 1.);
    }`,
});
composer.addPass(grade); composer.addPass(new OutputPass());

// the buttons work from the start; what they drive arrives with the models
let motion, lids, blinkT = 9, nextBlink = 2.5, maca;
const bar = document.getElementById('bar');
bar.addEventListener('click', e => {
  const btn = e.target.closest('button'); if (!btn) return;
  const m = btn.dataset.m, v = btn.dataset.v;
  if (btn.id === 'blink') blinkT = 0;
  if (btn.id === 'fire' && maca) { maca.lit = !maca.lit; btn.setAttribute('aria-pressed', maca.lit); }
  if (v) view(v);
  if (!motion) return say('Encara carrega el model');
  if (m) { motion.set(m); view(MOVE_VIEW[m]); for (const b of bar.querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', b === btn); }
});
const gltf = await new GLTFLoader().loadAsync(new URL('./diable_noia.glb', import.meta.url).href);
root.add(gltf.scene);
let body; gltf.scene.traverse(o => { if (o.isSkinnedMesh) body = o; });
gltf.scene.updateMatrixWorld(true);
const deco = await addDecals(body, new URL('./decals.json', import.meta.url).href);
lids = eyeLids(deco.layers.eyes, deco.eyeLine);
motion = createMotion(root, body.skeleton);
maca = createMaca(scene);
say('');

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
const clock = new THREE.Clock();
window.__diable = { motion, lids, deco, camera, controls, body, root, maca };
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta();
  motion.update(dt);
  if (motion.mode === 'stand') for (const b of bar.querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', b.dataset.m === 'stand');
  // follow her across the floor (not up into the jump), keeping whatever angle the viewer orbited to
  const dx = root.position.x - followed.x, dz = root.position.z - followed.z;
  camera.position.x += dx; camera.position.z += dz; controls.target.x += dx; controls.target.z += dz;
  followed.set(root.position.x, 0, root.position.z);
  root.updateMatrixWorld(true);
  maca.update(dt, motion.grip, renderer.domElement.height);
  // blink: shut in 70 ms, open in 110 ms, every 2-5 s
  blinkT += dt; nextBlink -= dt;
  if (nextBlink < 0) { blinkT = 0; nextBlink = 2 + Math.random() * 3; }
  lids(blinkT < .07 ? 1 - blinkT / .07 : blinkT < .18 ? (blinkT - .07) / .11 : 1);
  controls.update();
  composer.render();
});
