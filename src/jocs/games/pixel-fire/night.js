// The game's night in a stone square: the same setts, corner fires and embers as the home and the level path, plus the
// gutter along the belt (fireFloorGlsl.js's BELT). Drawn first in the board's own scene and fixed to the screen, not to
// the level. The owner asked for this fire floor everywhere on 7 Dec 2026; before, the board had plain slabs and no light
// but the carretilles'.
import * as THREE from 'three';
import { FLOOR_VERT, FLOOR_FRAG, EMBER_VERT, EMBER_FRAG, EMBERS, emberSeeds } from './fireFloorGlsl.js';
import { STONE_W } from './paving.js';
import { FEET } from './track.js';
import { ROW } from './stage.js';

export function createNight() {
  const uniforms = { uRes: { value: new THREE.Vector2() }, uT: { value: 0 }, uBelt: { value: new THREE.Vector4() }, uBeltR: { value: new THREE.Vector2() } };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // behind everything and written straight to the screen: no depth, no tone mapping, never culled
  const behind = (obj, order) => { obj.frustumCulled = false; obj.renderOrder = order; return obj; };
  const mat = (vertexShader, fragmentShader, more) => new THREE.RawShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, ...more });
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const floor = behind(new THREE.Mesh(tri, mat(FLOOR_VERT, FLOOR_FRAG, { defines: { BELT: 1 } })), -1000);
  floor.onBeforeRender = (renderer) => {
    renderer.getDrawingBufferSize(uniforms.uRes.value);
    uniforms.uT.value = still.matches ? 0 : performance.now() / 1000;
  };
  const sparks = new THREE.BufferGeometry();
  sparks.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EMBERS * 3), 3)); // unused: it only sets the count
  sparks.setAttribute('aSeed', new THREE.BufferAttribute(emberSeeds(), 4));
  // not `transparent`: they draw with the floor, under the board, instead of after everything else
  const embers = behind(new THREE.Points(sparks, mat(EMBER_VERT, EMBER_FRAG, { blending: THREE.AdditiveBlending })), -999);
  return {
    // a new level: the group to add the floor to, and where its belt falls on screen, for the gutter along it
    level(group, world, rect) {
      const k = (world.u * innerHeight) / world.zoom; // world units per screen height
      uniforms.uBelt.value.set(rect.cx / k, -(rect.cz + FEET * world.track - world.viewZ / ROW) / k, rect.hx / k, rect.hz / k);
      uniforms.uBeltR.value.set(rect.R / k, (STONE_W * world.track) / 2 / k);
      group.add(floor, embers);
    },
  };
}
