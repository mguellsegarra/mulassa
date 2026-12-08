// The game's ground: the same felt as the home and the level path, plus a soft shadow along the belt (fireFloorGlsl.js's
// BELT). Drawn first in the board's own scene and fixed to the screen, not to the level.
import * as THREE from 'three';
import { FLOOR_VERT, FLOOR_FRAG } from './fireFloorGlsl.js';
import { STONE_W } from './paving.js';
import { FEET } from './track.js';
import { ROW } from './stage.js';

export function createNight() {
  const uniforms = { uRes: { value: new THREE.Vector2() }, uBelt: { value: new THREE.Vector4() }, uBeltR: { value: new THREE.Vector2() } };
  // behind everything and written straight to the screen: no depth, no tone mapping, never culled
  const behind = (obj, order) => { obj.frustumCulled = false; obj.renderOrder = order; return obj; };
  const mat = (vertexShader, fragmentShader, more) => new THREE.RawShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, ...more });
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const floor = behind(new THREE.Mesh(tri, mat(FLOOR_VERT, FLOOR_FRAG, { defines: { BELT: 1 } })), -1000);
  floor.onBeforeRender = (renderer) => renderer.getDrawingBufferSize(uniforms.uRes.value);
  return {
    // a new level: the group to add the floor to, and where its belt falls on screen, for the shadow along it
    level(group, world, rect) {
      const k = (world.u * innerHeight) / world.zoom; // world units per screen height
      uniforms.uBelt.value.set(rect.cx / k, -(rect.cz + FEET * world.track - world.viewZ / ROW) / k, rect.hx / k, rect.hz / k);
      uniforms.uBeltR.value.set(rect.R / k, (STONE_W * world.track) / 2 / k);
      group.add(floor);
    },
  };
}
