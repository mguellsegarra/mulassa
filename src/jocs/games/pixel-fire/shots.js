// Projectile shots, voxel pop animation and burnout exit for Mulassa Pixel Fire.
import * as THREE from 'three';

const bulletGeo = new THREE.SphereGeometry(0.48, 16, 10);
const bulletTailGeo = new THREE.CylinderGeometry(0.46, 0.48, 3, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -1.5);
{
  const z = bulletTailGeo.attributes.position;
  const rgba = new Float32Array(z.count * 4).fill(1);
  for (let i = 0; i < z.count; i++) rgba[i * 4 + 3] = 1 + z.getZ(i) / 3;
  bulletTailGeo.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
}
const fireBallMat = new THREE.MeshStandardMaterial({ color: '#ffb02e', emissive: '#ff5a00', emissiveIntensity: 0.7, roughness: 0.45, toneMapped: false });
const fireTailMat = new THREE.MeshBasicMaterial({ visible: false });

const POP = {
  dur: 12 / 60,
  tall: 1.23,
  wide: [1, 1.1, 1.15, 1.2, 1.2, 1.2, 1.24, 1.29, 1.34, 1.24, 1.05, 0.64, 0],
  lift: [0, 0.24, 0.34, 0.4, 0.44, 0.45, 0.48, 0.49, 0.44, 0.4, 0.28, 0.13, 0.05],
};
const popAt = (v, f) => v[Math.floor(f)] + (v[Math.min(12, Math.floor(f) + 1)] - v[Math.floor(f)]) * (f % 1);

export function createShots({ blocks, particles, cosE, tween, ease, getState, updateHud, onWin }) {
  const tipWorld = new THREE.Vector3();
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpV = new THREE.Vector3();
  let popSeq = 0;

  function explodeVoxel(c, r, hex, lastOfColour) {
    const { board, world, voxelIndex, voxelEdge } = getState();
    const front = 2 + (popSeq++ % 8) * 0.45;
    const [m, i, e] = voxelIndex[r * world.W + c];
    const pos = blocks.blockPos(world, c, r);
    blocks.drawBlockShadow(board, world);
    // Embers: the block's own colour as debris plus sparks; the colour's last block gets a bigger burst.
    tmpV.copy(pos); tmpV.y += 0.5;
    particles.burstDebris(tmpV, hex, lastOfColour ? 14 : 7);
    particles.burstSparks(tmpV, lastOfColour ? 45 : 8, lastOfColour ? 6 : 4);
    tween(POP.dur, (k) => {
      const f = k * 12;
      const sz = popAt(POP.wide, f);
      const sy = sz * (1 + (POP.tall - 1) * Math.min(1, f));
      const lift = popAt(POP.lift, f);
      tmpV.copy(pos).addScaledVector(blocks.sight, front);
      tmpV.y += (sy - 1) * blocks.blockHeight / 2 + lift / cosE;
      tmpM.compose(tmpV, tmpQ.identity(), tmpS.set(sz, sy, sz));
      m.setMatrixAt(i, tmpM);
      voxelEdge.setMatrixAt(e, tmpM.compose(tmpV.add(blocks.hullBack), tmpQ, tmpS));
      m.instanceMatrix.needsUpdate = voxelEdge.instanceMatrix.needsUpdate = true;
    }, ease.lin);
  }

  // The hit block's four neighbours shudder a hair, so the board feels the impact (skipped once a neighbour has popped itself)
  function jiggle(c, r) {
    const { board, world, voxelIndex, voxelEdge } = getState();
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = c + dc, y = r + dr, v = voxelIndex[y * world.W + x];
      if (!v || x < 0 || x >= world.W || !board.cells[y]?.[x]) continue;
      const base = blocks.blockPos(world, x, y).clone();
      tween(0.16, (k, raw) => {
        if (!board.cells[y][x]) return;
        const w = Math.sin(raw * Math.PI * 3) * (1 - raw) * 0.07;
        tmpV.copy(base); tmpV.x += dc * w; tmpV.z += dr * w; tmpV.y += Math.abs(w) * 0.6;
        tmpM.makeTranslation(tmpV.x, tmpV.y, tmpV.z);
        v[0].setMatrixAt(v[1], tmpM);
        voxelEdge.setMatrixAt(v[2], tmpM.setPosition(tmpV.add(blocks.hullBack)));
        v[0].instanceMatrix.needsUpdate = voxelEdge.instanceMatrix.needsUpdate = true;
      }, ease.lin);
    }
  }

  async function burnOut(a) {
    const { belt, world, level } = getState();
    belt.splice(belt.indexOf(a), 1);
    updateHud();
    const p = a.g.position.clone();
    const out = new THREE.Vector3(-Math.sin(a.g.rotation.y), 0, -Math.cos(a.g.rotation.y)).multiplyScalar(4 * world.ds);
    const r0 = a.g.rotation.y, ds = world.ds;
    particles.smoke(tmpV.copy(p).setY(0.4 * ds), 8);
    // a spent diable spins up and shrinks away, trailing smoke
    await tween(0.28, (k, raw) => {
      a.g.position.copy(p).addScaledVector(out, k);
      a.g.position.y = k * 2 * ds;
      a.g.rotation.y = r0 + k * 9;
      a.g.scale.setScalar(ds * (1 - 0.6 * k));
      if (Math.random() < 0.5) particles.smoke(tmpV.copy(a.g.position).setY(a.g.position.y + 0.3 * ds), 1);
    }, ease.lin);
    particles.burstSparks(tmpV.copy(a.g.position), 10, 3);
    a.state = 'gone';
    level.remove(a.g);
  }

  // `e`: the simulator's shot event, for a mechanic's own look (hazards.js draws a big pixel's hit)
  async function shoot(a, [c, r], side, e = {}) {
    const { board, world, level, pal, voxelIndex } = getState();
    // sim.js has already taken the block off the board and the shot off the diable's count; this only draws it
    const lastOfColour = !board.cells.some((row) => row.includes(a.color));
    a.pending++;
    a.label.draw(a.ammo);
    const last = a.ammo === 0;
    if (last) a.state = 'burning';
    tween(0.16, (k, raw) => (a.arm.rotation.x = -Math.sin(Math.PI * raw) * 1.1), ease.lin);
    // recoil: a stretch-squash that settles (the belt walker keeps its own scale, so this rides the body)
    tween(0.16, (k) => a.body.scale.set(1 + 0.22 * (1 - k), 1 - 0.18 * (1 - k), 1), ease.out);
    a.tip.getWorldPosition(tipWorld);
    const from = tipWorld.clone();
    particles.burstSparks(tipWorld, 7, 3.5); // muzzle flash
    const to = blocks.blockPos(world, c, r);
    const ball = new THREE.Group();
    if (/left|right/.test(side)) from.z = (from.z + to.z) / 2; else from.x = (from.x + to.x) / 2;
    ball.add(
      new THREE.Mesh(bulletGeo, fireBallMat),
      new THREE.Mesh(bulletTailGeo, fireTailMat),
    );
    ball.position.copy(from);
    ball.lookAt(to);
    ball.scale.setScalar(0.29 * world.ds);
    level.add(ball);
    const dist = from.distanceTo(to);
    const tail = ball.children[1];
    const full = (world.shot * 4) / 60 / (3 * ball.scale.x);
    await tween(Math.max(2 / 60, dist / world.shot), (k) => {
      ball.position.lerpVectors(from, to, k);
      tail.scale.z = Math.max(0.05, Math.min(full, (k * dist) / (3 * ball.scale.x)));
    }, ease.lin);
    level.remove(ball);
    if (!voxelIndex.hz.impact(e, { tween, ease, particles })) { explodeVoxel(c, r, pal[a.color], lastOfColour); jiggle(c, r); }
    a.pending--;
    if (last && a.pending === 0) burnOut(a);
    if (board.left === 0 && !getState().over) onWin();
  }

  return { shoot };
}
