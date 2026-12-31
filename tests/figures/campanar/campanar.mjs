// Pure-voxel Gegant del Campanar model & generic giant choreography contract.
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildCampanar, vallsClockMinutes } from '../../../src/figures/campanar/campanar.js';
import { GIANT_VOCAB } from '../../../src/figures/common/giant-vocab.js';
import { createChoreo, newChoreoPose } from '../../../src/game/choreo/planner.js';
import medleySong from '../../../src/song-medley-nadalenc.json' with { type: 'json' };

const rig = buildCampanar();
rig.root.updateMatrixWorld(true);
const box = new THREE.Box3().setFromObject(rig.root);
const height = box.max.y - box.min.y;
assert.ok(height > 5.2 && height < 5.8, `tall slender giant proportions (${height.toFixed(2)} m)`);
assert.equal(rig.skirtTiers.length, 7, '7 articulated voxel skirt tiers');
assert.equal(rig.arms.length, 2, 'two flying arms');
assert.equal(rig.feet.length, 2, 'two carrier feet');

// Mobile-GPU polygon & draw-call budget: lighter than the Drac (6228 tris, 26 meshes)
let meshes = 0, tris = 0;
rig.root.traverse(o => {
  if (!o.isMesh || !o.geometry) return;
  meshes++;
  const g = o.geometry;
  tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
});
assert.ok(meshes <= 24, `draw-call budget (${meshes} meshes)`);
assert.ok(tris <= 5500, `triangle budget (${tris} tris)`);

// Skirt deformation & night clock toggle stay finite and reversible
rig.deform(1, 0.6, 2.5);
assert.ok(rig.skirtTiers[6].g.scale.x > 1.8, 'dramatic bottom-hem bell expansion on spin');
assert.equal(rig.skirtTiers[0].g.scale.x, 1, 'upper waist tier stays rigid around viewing window');
const dayMat = rig.clockMesh.material;
rig.setNight(true);
assert.notEqual(rig.clockMesh.material, dayMat, 'night mode switches clock to self-lit material');
rig.setNight(false);
assert.equal(rig.clockMesh.material, dayMat, 'day mode restores original clock material');

// Real Valls clock (Europe/Madrid CET/CEST) and clockwise hand angles
assert.equal(vallsClockMinutes(Date.UTC(2026, 0, 15, 10, 30)), 11 * 60 + 30, 'winter CET is UTC+1');
assert.equal(vallsClockMinutes(Date.UTC(2026, 2, 29, 0, 59)), 1 * 60 + 59, '1 min before March DST switch stays CET');
assert.equal(vallsClockMinutes(Date.UTC(2026, 2, 29, 1, 0)), 3 * 60, 'March last Sunday 01:00 UTC jumps to 03:00 CEST');
assert.equal(vallsClockMinutes(Date.UTC(2026, 6, 15, 10, 30)), 12 * 60 + 30, 'summer CEST is UTC+2');
assert.equal(vallsClockMinutes(Date.UTC(2026, 9, 25, 0, 59)), 2 * 60 + 59, '1 min before October DST switch stays CEST');
assert.equal(vallsClockMinutes(Date.UTC(2026, 9, 25, 1, 0)), 2 * 60, 'October last Sunday 01:00 UTC returns to 02:00 CET');
assert.equal(vallsClockMinutes(Date.UTC(2026, 11, 31, 23, 15)), 15, 'midnight wraps into next civil day');
assert.equal(vallsClockMinutes(Date.UTC(2027, 2, 28, 1, 0)), 3 * 60, 'year cache recomputes for 2027 March DST switch');
rig.setClock(3 * 60);
assert.ok(Math.abs(rig.clockHands.hour.rotation.z + Math.PI / 2) < 1e-6, '3:00 points hour hand right (-pi/2)');
assert.ok(Math.abs(rig.clockHands.minute.rotation.z) < 1e-6, '3:00 points minute hand up (0)');
rig.setClock(6 * 60 + 30);
assert.ok(Math.abs(rig.clockHands.hour.rotation.z + (6.5 / 12) * Math.PI * 2) < 1e-6, '6:30 advances hour hand halfway');
assert.ok(Math.abs(rig.clockHands.minute.rotation.z + Math.PI) < 1e-6, '6:30 points minute hand down (-pi)');

// Generic giant dance vocabulary plans Medley Nadalenc with wide travel, spins and zero hops
const dance = createChoreo(medleySong, GIANT_VOCAB);
const pose = newChoreoPose();
let maxDist = 0, maxYaw = 0, maxHop = 0;
for (let b = 0; b <= 185; b += 0.5) {
  dance.pose(b, pose);
  assert.ok(Number.isFinite(pose.x) && Number.isFinite(pose.z) && Number.isFinite(pose.yaw));
  maxDist = Math.max(maxDist, Math.hypot(pose.x, pose.z));
  maxYaw = Math.max(maxYaw, Math.abs(pose.yaw));
  maxHop = Math.max(maxHop, pose.hop);
}
assert.ok(maxDist > 1.5, `giant travels across the plaça (${maxDist.toFixed(2)} m)`);
assert.ok(maxYaw > Math.PI * 4, `giant performs full spinning voltes (${maxYaw.toFixed(1)} rad)`);
for (const level of [1, 2, 3]) {
  for (const unit of GIANT_VOCAB.blocks[level]) {
    for (const item of unit) assert.equal(item.move.hops?.length ?? 0, 0, `${item.move.id}: giant moves have no hops`);
  }
}
console.log('campanar voxel model, skirt physics and generic giant choreo ok');
