// Procedural moves to try the rig and the ponytail's spring: stand, walk round a circle, jump. Poses are small turns
// on top of each Mixamo bone's rest, about the body's own axes (Tripo's bones each carry a different local frame).
import * as THREE from 'three';

const NAMES = ['Hips', 'Spine', 'Spine1', 'Head', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot',
  'LeftArm', 'RightArm', 'LeftForeArm', 'RightForeArm', 'RightHand',
  ...['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'].flatMap(f => [1, 2, 3].map(k => `RightHand${f}${k}`))];
// body axes at rest: swing (her left; + tips a limb back), raise (forward; + lifts the left arm), up
const AXIS = { swing: new THREE.Vector3(1, 0, 0), raise: new THREE.Vector3(0, 0, 1), up: new THREE.Vector3(0, 1, 0) };
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Vector3(), _w = new THREE.Quaternion();
// the right arm lifting the long maça (maca.js) high and upright, the carretilla well over her horns (directions in her
// own frame: +X her left, +Z forward); out to the side: her hood is 0.18 m wide each side, so the fist stays out past 0.23 m
const STICK = new THREE.Vector3(-.03, 1, 0).normalize();   // the maça's pole in her frame: straight up
const HOLD = { RightArm: new THREE.Vector3(-1, .15, .05).normalize(), RightForeArm: new THREE.Vector3(-.55, .83, .05).normalize() };

export function createMotion(root, skeleton) {
  const b = {}, rest = {}, toLocal = {};
  root.updateMatrixWorld(true);
  for (const n of NAMES) {
    const bone = skeleton.bones.find(x => x.name.replace(/^mixamorig:?/, '') === n);
    if (bone) { b[n] = bone; rest[n] = bone.quaternion.clone(); toLocal[n] = bone.getWorldQuaternion(new THREE.Quaternion()).invert(); }
  }
  const hipsY = b.Hips.position.y;
  // the right fist round the maça's handle, from the rest hand: fingers curl about the line across the knuckles, toward
  // the palm; the handle then runs along that line, through the fist
  const wp = n => b[n].getWorldPosition(new THREE.Vector3());
  const across = wp('RightHandIndex1').sub(wp('RightHandPinky1')).normalize();
  const along = wp('RightHandMiddle2').sub(wp('RightHandMiddle1')).normalize();
  const palm = new THREE.Vector3().crossVectors(along, across); if (palm.y > 0) palm.negate();   // Tripo's A-pose: palms down
  const curl = new THREE.Vector3().crossVectors(along, palm).normalize();
  const grip = { point: new THREE.Vector3(), dir: new THREE.Vector3() };
  const turn = (n, axis, a) => { if (b[n]) b[n].quaternion.multiply(_q.setFromAxisAngle(_a.copy(axis).applyQuaternion(toLocal[n]), a)); };
  let mode = 'stand', t = 0, jumpT = -1, angle = 0;
  const R = .8, SPEED = .55, HOPS = 2.5;   // metres, metres per second, hops per second
  const api = {
    hold: true,    // the right arm up with the maça
    armDown: .1,   // radians down from Tripo's A-pose: more puts the hands into her jacket (3 cm at .3, 5 cm at .55)
    stride: 1,     // the walk's swing of legs and arms and its bob: the sprite bake draws them bigger, to read from above
    swing: 0,      // radians the maça arm swings down to throw (the correfoc throws to 1.1)
    swingAxis: 'raise',   // 'raise': out to her side, round her forward axis (seen from the front); 'swing': forward (seen side on)
    bones: b,
    grip,   // where the fist holds the handle, and the handle's direction (world), after update()
    set(m) { mode = m; if (m === 'jump') jumpT = 0; },
    get mode() { return mode; },
    update(dt) {
      t += dt;
      for (const n in b) b[n].quaternion.copy(rest[n]);
      b.Hips.position.y = hipsY;
      let lift = 0;
      // a little breathing and a look round, always
      turn('Spine1', AXIS.swing, Math.sin(t * 1.6) * .02);
      turn('Head', AXIS.up, Math.sin(t * .7) * .15);
      // arms down from the A-pose
      turn('LeftArm', AXIS.raise, -api.armDown); turn('RightArm', AXIS.raise, api.armDown);
      if (mode === 'walk' || mode === 'jump') {
        if (mode === 'walk') {
          angle += SPEED / R * dt;
          root.position.set(Math.sin(angle) * R, 0, Math.cos(angle) * R);
          root.rotation.y = angle + Math.PI / 2;
          // the devils' skip round the rotllana: a hop on one foot with the other knee up, then the other foot
          const k = api.stride, u = (t * HOPS) % 1, up = Math.sin(u * Math.PI);   // u: through one hop
          const [hop, lift] = Math.floor(t * HOPS) % 2 ? ['Left', 'Right'] : ['Right', 'Left'];
          turn(`${lift}UpLeg`, AXIS.swing, -(.45 + .55 * up) * k); turn(`${lift}Leg`, AXIS.swing, (.6 + .6 * up) * k);
          turn(`${hop}UpLeg`, AXIS.swing, .12 * up * k); turn(`${hop}Foot`, AXIS.swing, .3 * up);   // pushes off its toes
          turn('LeftArm', AXIS.swing, (lift === 'Right' ? -.4 : .3) * up * k); if (!api.hold) turn('RightArm', AXIS.swing, (lift === 'Left' ? -.4 : .3) * up * k);
          b.Hips.position.y = hipsY + up * .1 * k;   // the hop in the bones, not the root: the sprite bake's camera rides the root
          turn('Hips', AXIS.up, (lift === 'Left' ? 1 : -1) * .08);
        }
      }
      if (jumpT >= 0) {
        jumpT += dt;
        const crouch = .18, air = .55;
        if (jumpT < crouch) { const k = Math.sin(jumpT / crouch * Math.PI / 2); squat(k); }
        else if (jumpT < crouch + air) { const u = (jumpT - crouch) / air; lift = 4 * .28 * u * (1 - u); tuck(Math.sin(u * Math.PI)); }
        else if (jumpT < crouch + air + .2) squat(Math.sin((1 - (jumpT - crouch - air) / .2) * Math.PI / 2) * .8);
        else { jumpT = -1; if (mode === 'jump') mode = 'stand'; }
      }
      root.position.y = lift;
      if (api.hold) {
        root.updateMatrixWorld(true); aim('RightArm', 'RightForeArm'); aim('RightForeArm', 'RightHand');
        for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (const k of [1, 2, 3]) turn(`RightHand${f}${k}`, curl, k === 1 ? 1.3 : 1.2);
        turn('RightHandThumb1', along, .5); turn('RightHandThumb2', curl, .6); turn('RightHandThumb3', curl, .5);
        // turn the fist so the handle stands up, leaning out from her hood
        const h = b.RightHand; h.updateWorldMatrix(true, true);
        const now = across.clone().applyQuaternion(_w.copy(h.getWorldQuaternion(_w)).multiply(toLocal.RightHand));
        _q.setFromUnitVectors(now, _a.copy(STICK).applyAxisAngle(AXIS[api.swingAxis], api.swing).applyQuaternion(root.quaternion));
        h.getWorldQuaternion(_w).premultiply(_q);
        h.quaternion.copy(h.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(_w));
        h.updateWorldMatrix(false, true);
        // the handle passes between the palm and the curled fingertips
        grip.point.set(0, 0, 0); for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) grip.point.add(wp(`RightHand${f}1`)).add(wp(`RightHand${f}3`));
        grip.point.multiplyScalar(1 / 8); grip.dir.copy(across).applyQuaternion(h.getWorldQuaternion(_w).multiply(toLocal.RightHand));
      }
      // turn a bone so its child lies along HOLD[n] in her frame, whatever the moves above did to it
      function aim(n, child) {
        const bone = b[n]; bone.updateWorldMatrix(true, true);
        bone.getWorldPosition(_p); b[child].getWorldPosition(_c);
        _q.setFromUnitVectors(_c.sub(_p).normalize(), _a.copy(HOLD[n]).applyAxisAngle(AXIS[api.swingAxis], api.swing).applyQuaternion(root.quaternion));
        bone.getWorldQuaternion(_w).premultiply(_q);
        bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(_w));
      }
      function squat(k) {
        turn('LeftUpLeg', AXIS.swing, -k * .5); turn('RightUpLeg', AXIS.swing, -k * .5);
        turn('LeftLeg', AXIS.swing, k * .9); turn('RightLeg', AXIS.swing, k * .9);
        turn('LeftFoot', AXIS.swing, -k * .4); turn('RightFoot', AXIS.swing, -k * .4);
        b.Hips.position.y = hipsY - k * .045;
      }
      function tuck(k) {
        turn('LeftUpLeg', AXIS.swing, -k * .35); turn('RightUpLeg', AXIS.swing, -k * .35);
        turn('LeftLeg', AXIS.swing, k * .7); turn('RightLeg', AXIS.swing, k * .7);
        turn('LeftArm', AXIS.raise, k * 1.2); turn('RightArm', AXIS.raise, -k * 1.2);
      }
    },
  };
  return api;
}
