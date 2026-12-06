// Mulassa Pixel Fire — renderer, scene, lights and the 45° orthographic camera, laid out on the reference's phone screen.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const CAM_ELEV = THREE.MathUtils.degToRad(45);
export const SIN_E = Math.sin(CAM_ELEV), COS_E = Math.cos(CAM_ELEV), ROW = 1 / SIN_E;
// the reference's layout, as fractions of its 1440×3040 screen
export const REF = {
  aspect: 1440 / 3040, beltHalfW: 0.431, beltHalfH: 0.2354, beltMidY: 0.3496, corner: 0.08, track: 0.102,
  board: 0.658, slotY: 0.7075, slot: 0.151, pitch: 0.171, queueY: 0.779, queueStep: 0.079, diable: 0.11,
  speed: 0.667, shot: 2.9, countX: 0.102, countY: 0.633,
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
