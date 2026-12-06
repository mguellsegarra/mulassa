// The ponytail (Tripo H3.1, its own mesh) in the hood's socket, on the head bone, with a chain of bones driven by a
// spring: it lags, swings and settles when she walks or jumps.
import * as THREE from 'three';

const BONES = 4;          // segments down the ponytail
const LENGTH = .37;       // metres, knot to tip: the back view's 385 px at the body's scale
const STIFF = .06, DAMP = .9, GRAVITY = -9.8;
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _d = new THREE.Vector3(), _r = new THREE.Vector3();

// cuaMesh: the loaded Mesh; head: the body's Head bone; socket: the socket in the body's rest world (metres);
// root: the object the body moves with (its world matrix at rest is identity when this is called).
export function attachCua(cuaMesh, head, socket, scene) {
  const geo = cuaMesh.geometry.clone();
  cuaMesh.updateWorldMatrix(true, false);
  geo.applyMatrix4(cuaMesh.matrixWorld);
  geo.computeBoundingBox();
  const bb = geo.boundingBox, h = bb.max.y - bb.min.y;
  // its reference drawing is seen from behind her, and Tripo puts a model's front on +Z: turn it to face her back
  geo.rotateY(Math.PI);
  geo.scale(LENGTH / h, LENGTH / h, LENGTH / h);
  geo.computeBoundingBox();
  // the knot: the top slice's centre, set into the socket a little
  const p = geo.attributes.position, top = geo.boundingBox.max.y, knot = new THREE.Vector3(); let k = 0;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > top - .02) { knot.x += p.getX(i); knot.y += p.getY(i); knot.z += p.getZ(i); k++; }
  knot.divideScalar(k);
  geo.translate(socket.x - knot.x, socket.y - knot.y, socket.z - knot.z + .012);

  // the chain: slice centres from the knot down
  geo.computeBoundingBox();
  const y0 = geo.boundingBox.max.y, y1 = geo.boundingBox.min.y, pts = [];
  for (let b = 0; b <= BONES; b++) {
    const y = y0 + (y1 - y0) * b / BONES, c = new THREE.Vector3(); let n = 0;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < (y0 - y1) / BONES / 2) { c.x += p.getX(i); c.y += p.getY(i); c.z += p.getZ(i); n++; }
    pts.push(n ? c.divideScalar(n) : new THREE.Vector3(socket.x, y, socket.z));
  }
  pts[0].copy(socket);
  // weights: each vertex between its two nearest bones along the height
  const SI = new Uint16Array(p.count * 4), SW = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const t = THREE.MathUtils.clamp((y0 - p.getY(i)) / (y0 - y1) * BONES, 0, BONES - 1e-4), b = Math.floor(t), f = t - b;
    SI[i * 4] = b; SW[i * 4] = 1 - f; SI[i * 4 + 1] = Math.min(b + 1, BONES); SW[i * 4 + 1] = f;
  }
  // each bone's half thickness toward her back, so the collider keeps the hair's surface out, not just its centre line
  const radii = pts.map(() => .01);
  for (let i = 0; i < p.count; i++) {
    const b = Math.round(THREE.MathUtils.clamp((y0 - p.getY(i)) / (y0 - y1) * BONES, 0, BONES));
    radii[b] = Math.max(radii[b], p.getZ(i) - pts[b].z);
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));

  // bones in world rest, no rotation; the first hangs from the head
  head.updateWorldMatrix(true, false);
  const headRest = head.matrixWorld.clone(), headRestInv = headRest.clone().invert();
  const headRestQ = new THREE.Quaternion(); head.getWorldQuaternion(headRestQ);
  const bones = pts.map(() => new THREE.Bone());
  bones[0].position.copy(pts[0]).applyMatrix4(headRestInv);
  bones[0].quaternion.copy(headRestQ).invert();
  head.add(bones[0]);
  for (let b = 1; b <= BONES; b++) { bones[b].position.subVectors(pts[b], pts[b - 1]); bones[b - 1].add(bones[b]); }
  head.updateWorldMatrix(false, true);
  const mesh = new THREE.SkinnedMesh(geo, cuaMesh.material);
  mesh.frustumCulled = false; mesh.name = 'cua';
  scene.add(mesh);
  mesh.bind(new THREE.Skeleton(bones));

  // the spring: one point per bone below the first, chasing where the head would carry it
  const restLocal = pts.map(v => v.clone().applyMatrix4(headRestInv));
  const lens = pts.map((v, i) => (i ? v.distanceTo(pts[i - 1]) : 0));
  const x = pts.map(v => v.clone()), xp = pts.map(v => v.clone());
  const target = pts.map(() => new THREE.Vector3());
  let first = true;
  return { mesh, bones, radii, update(dt, collide) {
    dt = Math.min(dt, 1 / 30);
    for (let i = 0; i <= BONES; i++) target[i].copy(restLocal[i]).applyMatrix4(head.matrixWorld);
    if (first) { for (let i = 0; i <= BONES; i++) { x[i].copy(target[i]); xp[i].copy(target[i]); } first = false; }
    x[0].copy(target[0]); xp[0].copy(target[0]);
    for (let i = 1; i <= BONES; i++) {
      _v.subVectors(x[i], xp[i]).multiplyScalar(DAMP);
      xp[i].copy(x[i]);
      x[i].add(_v).addScaledVector(_d.subVectors(target[i], x[i]), STIFF);
      x[i].y += GRAVITY * dt * dt * .35;
    }
    for (let it = 0; it < 3; it++) for (let i = 1; i <= BONES; i++) {
      _d.subVectors(x[i], x[i - 1]); x[i].copy(x[i - 1]).addScaledVector(_d.normalize(), lens[i]);
      if (collide) collide(x[i], radii[i]);
    }
    // aim each bone at the next point: the head's own turn, then the bend from the rest direction to the sprung one
    const qh = head.getWorldQuaternion(new THREE.Quaternion()).multiply(_q.copy(headRestQ).invert());
    let parentQ = head.getWorldQuaternion(new THREE.Quaternion());
    for (let i = 0; i < BONES; i++) {
      _r.subVectors(target[i + 1], target[i]).normalize();
      _d.subVectors(x[i + 1], x[i]).normalize();
      const world = new THREE.Quaternion().setFromUnitVectors(_r, _d).multiply(qh);
      bones[i].quaternion.copy(parentQ).invert().multiply(world);
      parentQ = world;
    }
  } };
}

// Her back as a height profile (the hood, the jacket), read from the body at rest: for each centimetre of height, how
// far back the body reaches near the middle. collide(p, r) pushes a point that far plus r behind it, in the hips' frame,
// so it follows her when she twists, bobs or squats.
export function backCollider(body, hips) {
  body.updateWorldMatrix(true, false); hips.updateWorldMatrix(true, false);
  const P = body.geometry.attributes.position, v = new THREE.Vector3(), STEP = .01, MID = .09;
  let lo = Infinity, hi = -Infinity; const pts = [];
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(body.matrixWorld);
    if (Math.abs(v.x) < MID) { pts.push(v.y, v.z); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
  }
  const back = new Float32Array(Math.ceil((hi - lo) / STEP) + 1).fill(Infinity);
  for (let k = 0; k < pts.length; k += 2) { const b = Math.floor((pts[k] - lo) / STEP); back[b] = Math.min(back[b], pts[k + 1]); }
  const rest = hips.matrixWorld.clone(), toRest = new THREE.Matrix4(), toNow = new THREE.Matrix4();
  return (p, r = 0) => {
    toNow.multiplyMatrices(hips.matrixWorld, rest.clone().invert()); toRest.copy(toNow).invert();
    v.copy(p).applyMatrix4(toRest);
    const b = Math.floor((v.y - lo) / STEP);
    if (b < 0 || b >= back.length || Math.abs(v.x) > MID + r) return;
    const z = back[b] - r;
    if (v.z > z) { v.z = z; p.copy(v.applyMatrix4(toNow)); }
  };
}
