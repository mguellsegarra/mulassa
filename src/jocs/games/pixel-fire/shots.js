// Shots (each drawn as a spark, spark.js), voxel pop animation and burnout exit for Mulassa Pixel Fire.
import * as THREE from 'three';
import { createSparks } from './spark.js';
import { haptic } from '#plassa/haptics.js';
import { popSound } from './sfx.js';

const POP = {
  dur: 12 / 60,
  tall: 1.23,
  wide: [1, 1.1, 1.15, 1.2, 1.2, 1.2, 1.24, 1.29, 1.34, 1.24, 1.05, 0.64, 0],
  lift: [0, 0.24, 0.34, 0.4, 0.44, 0.45, 0.48, 0.49, 0.44, 0.4, 0.28, 0.13, 0.05],
};
const popAt = (v, f) => v[Math.floor(f)] + (v[Math.min(12, Math.floor(f) + 1)] - v[Math.floor(f)]) * (f % 1);

export function createShots({ scene, camera, blocks, particles, cosE, tween, ease, getState, updateHud, onWin }) {
  const tipWorld = new THREE.Vector3();
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpV = new THREE.Vector3();
  const sparks = createSparks({ scene, camera });
  let popSeq = 0;

  function explodeVoxel(c, r, hex, lastOfColour) {
    const { board, world, voxelIndex, voxelEdge } = getState();
    const front = 2 + (popSeq++ % 8) * 0.45;
    const [m, i, e] = voxelIndex[r * world.W + c];
    const pos = blocks.blockPos(world, c, r);
    blocks.drawBlockShadow(board, world);
    // Embers: sparks of the block's own colour plus fire sparks; the colour's last block gets a bigger burst.
    tmpV.copy(pos); tmpV.y += 0.5;
    particles.burstColour(tmpV, hex, lastOfColour ? 14 : 7);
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
    a.label.sprite.visible = false; // she flies off the screen; a count nudged back on it would stay alone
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
    const { board, world, pal, voxelIndex } = getState();
    // sim.js has already taken the block off the board and the shot off the diable's count; this only draws it
    const lastOfColour = !board.cells.some((row) => row.includes(a.color));
    a.pending++;
    a.label.draw(a.ammo);
    if (a.ammo === 0) a.state = 'burning';
    // the throw clip only dresses the shot: the spark leaves at once, as the belt's rate needs (waiting for its fire frame bunched the hits)
    // no squash on the whole body: the recoil is in the clip, and scaling her would slide her feet on the belt
    a.sp.shoot();
    a.tip.getWorldPosition(tipWorld);
    const to = blocks.blockPos(world, c, r);
    // the flight lasts as along its lane: half way sideways from the maça to the block
    if (/left|right/.test(side)) tipWorld.z = (tipWorld.z + to.z) / 2; else tipWorld.x = (tipWorld.x + to.x) / 2;
    const dur = Math.max(2 / 60, tipWorld.distanceTo(to) / world.shot);
    sparks.fire(a, to, dur);
    await tween(dur, () => {});
    haptic('shoot'); // the reference puzzle's shoot haptic, on the block it pops
    popSound();
    if (!voxelIndex.hz.impact(e, { tween, ease, particles })) { explodeVoxel(c, r, pal[a.color], lastOfColour); jiggle(c, r); }
    a.pending--;
    // whichever spark lands last, not the last one thrown: a nearer block's flight is shorter, so the last throw can land first
    if (a.ammo === 0 && a.pending === 0) burnOut(a);
    if (board.left === 0 && !getState().over) onWin();
  }

  return { shoot, step: sparks.step, clear: sparks.clear };
}
