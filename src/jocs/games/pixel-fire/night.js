// The game's night in a stone square: the same dark slabs, corner fires and embers as the home and the level path
// (fireFloorGlsl.js), drawn first in the board's own scene and fixed to the screen, not to the level. The owner asked for
// this floor everywhere on 7 Dec 2026; before, the board had plain slabs and no light but the carretilles'.
import * as THREE from 'three';
import { FLOOR_VERT, FLOOR_FRAG, EMBER_VERT, EMBER_FRAG, EMBERS, emberSeeds } from './fireFloorGlsl.js';

export function createNight() {
  const uniforms = { uRes: { value: new THREE.Vector2() }, uT: { value: 0 } };
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // behind everything and written straight to the screen: no depth, no tone mapping, never culled
  const behind = (obj, order) => { obj.frustumCulled = false; obj.renderOrder = order; return obj; };
  const mat = (vertexShader, fragmentShader, more) => new THREE.RawShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false, ...more });
  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const floor = behind(new THREE.Mesh(tri, mat(FLOOR_VERT, FLOOR_FRAG)), -1000);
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
    // a new level: the group to add the floor to (the rest of the old slab floor's arguments are no longer needed)
    level(group) { group.add(floor, embers); },
  };
}
