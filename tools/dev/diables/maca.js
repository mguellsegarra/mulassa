// The diable's maça: a wooden club with a metal spike on top, and on the spike a carretilla that spins and throws its
// sparks out round her as an umbrella of fire. The sparks are the Drac's carretilla jets (src/figures/common/fire.js),
// two of its five fire points used: the tube's two mouths, tangent to the spin and a little down. A warm light flickers
// with it. The maça is not parented to the hand bone: it follows the fist's grip point and handle direction (motion.js),
// so it never inherits the rig's bone frames.
import * as THREE from 'three';
import { createFire } from '../../../src/figures/common/fire.js';

// as Codex drew it for her (artifact «Diable noia per a Tripo», maca.png): a long dark pole standing on the ground, a
// wooden head across it near the top and a thin spike above; she holds it at half its height, lifted up
const LEN = 1.15, GRIP = .52;          // metres: the whole maça, and how far up from its foot the hand holds it
export const TIP = 1.1;                // the carretilla on the spike, up from the foot
const SPIN = 7 * Math.PI * 2;          // radians a second: the carretilla's turn on the spike
const ARM = .055, TILT = -.35;         // the tube's half length; its mouths' dip below the tangent
const SPARK = .03;
const UP = new THREE.Vector3(0, 1, 0);                     // fire.js's nominal size: its jets' speed scales with its square root (the Drac's is 0.27)

export function createMaca(scene) {
  const wood = new THREE.MeshStandardMaterial({ color: '#3a2417', roughness: .8 });
  const head = new THREE.MeshStandardMaterial({ color: '#4a2d1c', roughness: .85 });
  const metal = new THREE.MeshStandardMaterial({ color: '#9a9aa2', roughness: .35, metalness: .8 });
  const paper = new THREE.MeshStandardMaterial({ color: '#c9a66b', roughness: .9 });
  const g = new THREE.Group(); g.name = 'maca';
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
  add(new THREE.CylinderGeometry(.009, .01, .99, 12), wood, .495);                              // the pole
  add(new THREE.CylinderGeometry(.03, .03, .12, 20), head, 1.01).rotation.z = Math.PI / 2;      // the head, across it
  add(new THREE.ConeGeometry(.005, LEN - 1.04, 8), metal, (1.04 + LEN) / 2);                    // the spike
  const car = new THREE.Group(); car.position.y = TIP; g.add(car);                              // spins on the spike
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, ARM * 2, 10), paper);
  tube.rotation.z = Math.PI / 2; car.add(tube);
  for (const s of [-1, 1]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(.006, .009, .012, 10), metal); cap.rotation.z = -s * Math.PI / 2; cap.position.x = s * ARM; car.add(cap); }
  g.traverse(o => { o.castShadow = false; });
  scene.add(g);

  const fire = createFire(scene, { jets: 1200, grain: .16 });
  const light = new THREE.PointLight('#ff9a3c', 0, 4, 2); scene.add(light);
  const E = new Float32Array(40), m = new THREE.Vector3(), d = new THREE.Vector3(), top = new THREE.Vector3();
  let t = 0, lit = true;
  return {
    group: g,
    get lit() { return lit; }, set lit(v) { lit = v; },
    // grip: where her fist holds the handle and the handle's direction (world, from motion.js); viewH: the canvas height in px
    update(dt, grip, viewH) {
      t += dt;
      g.quaternion.setFromUnitVectors(UP, grip.dir);
      g.position.copy(grip.point).addScaledVector(grip.dir, -GRIP);
      car.rotation.y += SPIN * dt * (lit ? 1 : 0);
      g.updateMatrixWorld(true);
      E.fill(0);
      if (lit) for (let k = 0; k < 2; k++) {
        const s = k ? 1 : -1;
        m.set(s * ARM, 0, 0).applyMatrix4(car.matrixWorld);                                     // the mouth
        d.set(0, 0, -s).transformDirection(car.matrixWorld); d.y += TILT; d.normalize();         // tangent to the spin, dipped
        E.set([m.x, m.y, m.z, d.x, d.y, d.z, 1.4, SPARK], k * 8);
      }
      fire.update(dt, t, E, viewH);
      car.getWorldPosition(top);
      light.position.copy(top);
      light.intensity = lit ? 1.6 + .5 * Math.sin(t * 37) * Math.sin(t * 23.3) + .3 * Math.random() : 0;   // flicker
    },
  };
}
