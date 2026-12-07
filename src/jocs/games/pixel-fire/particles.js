// Debris cubes and additive fire sparks for Mulassa Pixel Fire.
import * as THREE from 'three';

const MAXD = 500;
const MAXS = 900;

export function createParticles(scene) {
  const debris = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), new THREE.MeshLambertMaterial(), MAXD);
  debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  debris.frustumCulled = false;
  scene.add(debris);
  const dParts = [];

  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(MAXS * 3), sparkCol = new Float32Array(MAXS * 3);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparkTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, '#ffd27a'); gr.addColorStop(1, '#ff600000');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    size: 0.38, map: sparkTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  const sParts = [];
  // the carretilla's umbrella as she trots round: sparks thrown up and out of the maça's tip that arc down. A pool of
  // fixed slots (nothing allocated per spark), in screen pixels (the camera is orthographic: `sparks`' 0.38 is under one)
  const MAXE = 384, emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(MAXE * 3), emberCol = new Float32Array(MAXE * 3);
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3).setUsage(THREE.DynamicDrawUsage));
  emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCol, 3).setUsage(THREE.DynamicDrawUsage));
  const embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({
    size: 4, sizeAttenuation: false, map: sparkTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  embers.frustumCulled = false;
  scene.add(embers);
  const eSlots = Array.from({ length: MAXE }, () => ({ at: null, p: new THREE.Vector3(), v: new THREE.Vector3(), g: 0, life: 0, max: 1 }));
  let eNext = 0;
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpC = new THREE.Color();

  function spark(p, v, life = 0.6, hot = 1, smoke = false) {
    if (sParts.length >= MAXS) sParts.shift();
    sParts.push({ p: p.clone(), v, life, max: life, hot, smoke });
  }
  // the umbrella's sparks for dt seconds at the tip `at` of a diable of size ds: about 40 a second, thrown up and out on
  // every side and falling past the tip's height as they cool, the ribs of an umbrella. They ride the tip (at is read each frame, so it
  // must stay the same vector), an umbrella she carries, not a trail; the oldest slot is reused
  function umbrella(at, ds, dt) {
    for (let n = Math.floor(dt * 40 + Math.random()); n > 0; n--) {
      const e = eSlots[eNext], a = Math.random() * Math.PI * 2, r = ds * (0.9 + 0.5 * Math.random());
      eNext = (eNext + 1) % MAXE;
      // sideways mostly across the screen: depth reads as up and down on this 45° camera
      e.at = at; e.p.set(0, 0, 0); e.v.set(Math.cos(a) * r, ds * (2.9 + 0.8 * Math.random()), Math.sin(a) * r * 0.35);
      e.g = 8 * ds; e.life = e.max = 0.85 + 0.3 * Math.random();
    }
  }
  // A flat ring of dust (a landing) and a grey puff that drifts up (a spent diable leaving); both ride the spark pool
  function ring(p, n = 10, speed = 3) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      spark(p, new THREE.Vector3(Math.cos(a) * speed, 0.15, Math.sin(a) * speed * 0.8), 0.3, 0, true);
    }
  }
  function smoke(p, n = 6) {
    for (let i = 0; i < n; i++) spark(p, new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.2 + Math.random(), (Math.random() - 0.5) * 1.2), 0.5 + Math.random() * 0.3, 0, true);
  }
  function burstSparks(p, n, speed = 4) {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.4 + Math.random()));
      spark(p, v, 0.4 + Math.random() * 0.5);
    }
  }
  function burstDebris(p, hex, n = 7, up = 3.5) {
    for (let i = 0; i < n; i++) {
      if (dParts.length >= MAXD) dParts.shift();
      dParts.push({
        p: p.clone(),
        v: new THREE.Vector3((Math.random() - 0.5) * 4, up * (0.6 + Math.random() * 0.6), (Math.random() - 0.5) * 4),
        r: new THREE.Euler(Math.random() * 3, Math.random() * 3, 0),
        w: (Math.random() - 0.5) * 12,
        life: 0.9, max: 0.9, col: new THREE.Color(hex),
      });
    }
  }
  function step(dt) {
    for (let i = dParts.length - 1; i >= 0; i--) {
      const d = dParts[i];
      d.life -= dt;
      d.v.y -= 14 * dt;
      d.p.addScaledVector(d.v, dt);
      if (d.p.y < 0.1) { d.p.y = 0.1; d.v.y *= -0.35; d.v.x *= 0.6; d.v.z *= 0.6; }
      d.r.x += d.w * dt; d.r.y += d.w * dt;
      if (d.life <= 0) dParts.splice(i, 1);
    }
    dParts.forEach((d, i) => {
      tmpS.setScalar(Math.min(1, d.life / (d.max * 0.5)));
      tmpM.compose(d.p, tmpQ.setFromEuler(d.r), tmpS);
      debris.setMatrixAt(i, tmpM);
      debris.setColorAt(i, d.col);
    });
    debris.count = dParts.length;
    debris.instanceMatrix.needsUpdate = true;
    if (debris.instanceColor) debris.instanceColor.needsUpdate = true;
    for (let i = sParts.length - 1; i >= 0; i--) {
      const s = sParts[i];
      s.life -= dt;
      s.v.y -= 6 * dt;
      s.v.multiplyScalar(1 - 1.5 * dt);
      s.p.addScaledVector(s.v, dt);
      if (s.life <= 0) sParts.splice(i, 1);
    }
    sParts.forEach((s, i) => {
      const k = s.life / s.max;
      sparkPos.set([s.p.x, s.p.y, s.p.z], i * 3);
      if (s.smoke) tmpC.setScalar(0.42 * k); else tmpC.setRGB(1, 0.45 + 0.55 * k * s.hot, 0.15 * k).multiplyScalar(k);
      sparkCol.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
    });
    sparkGeo.setDrawRange(0, sParts.length);
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;
    let n = 0;
    for (const e of eSlots) {
      if (e.life <= 0) continue;
      e.life -= dt; e.v.y -= e.g * dt; e.p.addScaledVector(e.v, dt);
      const k = Math.max(0, e.life / e.max), j = 3 * n++;
      emberPos[j] = e.at.x + e.p.x; emberPos[j + 1] = e.at.y + e.p.y; emberPos[j + 2] = e.at.z + e.p.z;
      emberCol[j] = k; emberCol[j + 1] = (0.45 + 0.55 * k) * k; emberCol[j + 2] = 0.15 * k * k; // white-gold, cooling to ember red
    }
    emberGeo.setDrawRange(0, n);
    emberGeo.attributes.position.needsUpdate = true;
    emberGeo.attributes.color.needsUpdate = true;
  }
  function clear() { dParts.length = sParts.length = 0; for (const e of eSlots) e.life = 0; }

  return { debris, sparks, embers, spark, umbrella, ring, smoke, burstSparks, burstDebris, step, clear };
}
