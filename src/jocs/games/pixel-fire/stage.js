// Mulassa Pixel Fire — renderer, scene, lights and the 45° orthographic camera, laid out on the reference's phone screen.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const CAM_ELEV = THREE.MathUtils.degToRad(45);
export const SIN_E = Math.sin(CAM_ELEV), COS_E = Math.cos(CAM_ELEV), ROW = 1 / SIN_E;
// The diables' size, the one number: they stand 1.5 × this of the screen's width; the waiting slots, counts and tap boxes
// follow it. ?mida=0.09 (dev) compares sizes on the same board
const DIABLE = (import.meta.env?.DEV && +new URLSearchParams(location.search).get('mida')) || 0.09;
// the ammo count's size on a diable, a factor of its first one (1.5×, owner's pick 7 Dec 2026); ?xifra=2 (dev) compares sizes
const COUNT = (import.meta.env?.DEV && +new URLSearchParams(location.search).get('xifra')) || 1.5;
// the reference's layout, as fractions of its 1440×3040 screen. unit: the square's own scale (its stones, slabs and balls)
export const REF = {
  aspect: 1440 / 3040, beltHalfW: 0.431, beltHalfH: 0.2354, beltMidY: 0.3496, corner: 0.08, track: 0.102,
  // queueStep: 0.079 in the reference; more room between rows (owner, 7 Dec 2026)
  board: 0.658, pitch: 0.171, queueY: 0.79, queueStep: 0.112, diable: DIABLE, count: COUNT, unit: 0.11,
  speed: 0.667, shot: 2.9,
  // the waiting slots are ours: boxes the standing diable (about 1.2 × 1.5 of DIABLE) fits in, with the same margin all
  // round, between the counter and the queues' heads (widths and heights of the screen's width, slotY of its height)
  slotY: 0.699, slot: 1.6 * DIABLE, slotH: 1.5 * DIABLE + 0.035, slotPitch: 1.6 * DIABLE + 0.012,
};

export function createStage() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.classList.add('board-canvas');
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0c0f22');
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  scene.add(new THREE.HemisphereLight('#ffffff', '#ff6a10', 1.2));
  const sun = new THREE.DirectionalLight('#ffffff', 1.4);
  sun.position.set(0, 8, 5.5);
  scene.add(sun);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000);
  function fitCamera(world) {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.top = (h / 2) * world.u; camera.bottom = -camera.top; camera.right = (w / 2) * world.u; camera.left = -camera.right;
    camera.updateProjectionMatrix();
    const aim = new THREE.Vector3(0, 0, world.aimZ);
    camera.position.copy(aim).addScaledVector(new THREE.Vector3(0, SIN_E, COS_E), 400);
    camera.lookAt(aim); camera.updateMatrixWorld();
  }
  return { renderer, scene, camera, fitCamera };
}
