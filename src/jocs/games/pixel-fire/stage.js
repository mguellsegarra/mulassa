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
// ?ajudes (dev): the helps beside the waiting slots, Desfer on the left and the rest behind a button on the right (owner,
// 8 Dec 2026), on the store Pixel Flow's heights
const AJUDES = import.meta.env?.DEV && new URLSearchParams(location.search).has('ajudes');
// px between the HUD's buttons and the rotllana; 6 with ?ajudes, as high as the store Pixel Flow's (owner, 8 Dec 2026)
const HUD_GAP = AJUDES ? 6 : 16;

export const REF = {
  aspect: 1440 / 3040, beltHalfW: 0.431, beltHalfH: 0.2354, beltMidY: 0.3496, corner: 0.08, track: 0.102,
  // queueStep: 0.079 in the reference; more room between rows (owner, 7 Dec 2026)
  board: 0.658, pitch: 0.171, queueY: 0.79, queueStep: 0.112, diable: DIABLE, count: COUNT, unit: 0.11,
  speed: 0.667, shot: 2.9,
  // where the ammo count sits, from her feet in feet-to-chest heights: -1.6 under her (owner's pick, 7 Dec 2026), 1 on her chest
  countAt: -1.6,
  // the waiting slots are ours: boxes the standing diable (about 1.2 × 1.5 of DIABLE) fits in, with the same margin all
  // round, between the counter and the queues' heads (widths and heights of the screen's width, slotY of its height)
  slotY: 0.699, slot: 1.6 * DIABLE, slotH: 1.5 * DIABLE + 0.035, slotPitch: 1.6 * DIABLE + 0.012,
};
// ?ajudes (dev): the store Pixel Flow's rotllana and slots (level 146, 393×852; rendered offsets measured on our own capture),
// diables, counts and rows as in the game (owner, 8 Dec 2026). The
// slots narrow so a help button fits on each side of them
if (AJUDES) Object.assign(REF, { beltHalfW: 0.456, beltMidY: 0.2849, beltHalfH: 0.2407, slotY: 0.643, queueY: 0.704, slot: 0.13, slotPitch: 0.14 });

// The square's sizes for a W×H board on this screen, from the reference's layout: the world the game draws in.
export function layoutWorld(W, H) {
  const h = innerHeight, w = Math.min(innerWidth, h * REF.aspect);
  const u = Math.max(W, H) / (REF.board * w);
  const dz = (fy) => ((fy - REF.beltMidY) * h * u) / SIN_E;
  const hx = REF.beltHalfW * w * u, hz = (REF.beltHalfH * h * u) / SIN_E, pitch = REF.pitch * w * u;
  const ds = REF.diable * w * u, sc = (REF.unit * w * u) / 1.3;
  return {
    W, H, sc, ds, u, pitch, aimZ: dz(0.5), bw: 0.95 * sc, corner: REF.corner * w * u,
    slot: REF.slot * w * u, slotH: REF.slotH * w * u, slotPitch: REF.slotPitch * w * u, slotZ: dz(REF.slotY),
    track: REF.track * w * u, xL: -hx, xR: hx, zT: -hz, zB: hz,
    waitZ: dz(REF.slotY) + ((REF.slotH / 2 - 0.0163) * w * u) / SIN_E, // her feet: the same margin under them as over the horns
    colZ: dz(REF.queueY + 0.05), colStep: (REF.queueStep * h * u) / SIN_E,
    speed: REF.speed * w * u, shot: REF.shot * w * u,
  };
}

export function createStage() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.classList.add('board-canvas');
  if (AJUDES) {
    document.getElementById('ajudes').hidden = false;
    const more = document.querySelector('.aid-r'), open = more.querySelector('.aid-open');
    open.addEventListener('click', () => open.setAttribute('aria-expanded', more.classList.toggle('open')));
  }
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
  // beltHalf: the rotllana's half width, for its top edge. A tall phone's notch pushes the HUD down onto the rotllana: the
  // whole board zooms out until that edge clears the buttons by HUD_GAP (owner, 7 Dec 2026); the buttons keep their size.
  function fitCamera(world, beltHalf) {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.top = (h / 2) * world.u; camera.bottom = -camera.top; camera.right = (w / 2) * world.u; camera.left = -camera.right;
    const hud = getComputedStyle(document.getElementById('hud')), btn = getComputedStyle(document.getElementById('pause'));
    // beside a notch the level's number sits under the buttons (style.css), so the board clears whichever is lower
    const clear = Math.max(parseFloat(hud.top) + parseFloat(btn.height), document.getElementById('levelNum').getBoundingClientRect().bottom) + HUD_GAP;
    const edge = h / 2 + ((world.zT - world.aimZ) * SIN_E - beltHalf) / world.u; // the rotllana's top at zoom 1
    camera.zoom = world.zoom = Math.min(1, (h - clear) / (h - edge));
    camera.updateProjectionMatrix();
    // zoomed out about the screen's bottom edge: the queues keep their place and the rotllana comes down from the HUD
    world.viewZ = world.aimZ + (h / 2) * world.u * ROW * (1 - 1 / camera.zoom);
    const aim = new THREE.Vector3(0, 0, world.viewZ);
    camera.position.copy(aim).addScaledVector(new THREE.Vector3(0, SIN_E, COS_E), 400);
    camera.lookAt(aim); camera.updateMatrixWorld();
    if (AJUDES) { // the help buttons sit level with the slots, centred in the room beside them (style.css)
      const v = new THREE.Vector3(2 * world.slotPitch + world.slot / 2, 0, world.slotZ).project(camera);
      document.documentElement.style.setProperty('--slot-y', `${((1 - v.y) / 2) * h}px`);
      document.documentElement.style.setProperty('--slot-side', `${((1 - v.x) / 2) * w}px`);
    }
  }
  return { renderer, scene, camera, fitCamera };
}
