import * as THREE from 'three';
import { renderer, scene, camera } from './stage.js';
import { shadowReceivers } from './quality.js';
import { balloonFx } from '../hud/balloon.js';
import { dracWarm } from '../figures/drac/drac-show.js';
import { heroQuadMake } from './share-capture.js';

// The low profile releases its shadow map only at the end of the fade. Compiling at the start
// would warm the old shaders. Queue the receivers' other variant first, under the boot cover.
function warmShadowless() {
  if (!renderer.shadowMap?.enabled) return;
  renderer.shadowMap.enabled = false;
  try {
    for (const mesh of new Set(shadowReceivers().values())) renderer.compile(mesh, camera, scene);
  } catch { /* the first shadowless draw can retry; the normal pass still needs its programs */ }
  finally { renderer.shadowMap.enabled = true; }
}

// A linked program is not a drawn one: on its first draw the GPU still builds its pipeline (Metal: 121-365 ms frames on an
// iPhone 8 where the Bou's rave first showed, mid-song). At boot, under the page's cover, everything in
// the scene is drawn once (hidden objects shown, empty instanced meshes given one instance, nothing culled), then put
// back as it was. Not after a quality step: that one is on screen. main.js calls it after linkPrograms (each program's
// first use paid in slices: this one render would otherwise pay them all at once) and only while the cover is up (the
// boot stops waiting once the compile stalls 1.5 s or after 8 s, boot.js waitForWarmup: the draw would land on the selector or a song).
export function warmDraw() {
  const hidden = [], empty = [], culled = [];
  scene.traverse(o => {
    if (!o.visible) { hidden.push(o); o.visible = true; }
    if (o.isInstancedMesh && o.count === 0) { empty.push(o); o.count = 1; }
    if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
  });
  try { renderer.render(scene, camera); } catch { /* drawn by the first frame that needs it instead */ } finally {
    for (const o of hidden) o.visible = false;
    for (const o of empty) o.count = 0;
    for (const o of culled) o.frustumCulled = true;
  }
}
// Compile the screen, including hidden effects. At boot also warm the sRGB pass used by GLOBUS stills.
export function precompile(quad = false) {
  const jobs = [], prev = renderer.getRenderTarget?.() ?? null;
  let rt = null;
  try {
    // Cache the driver's limit under the loader: the Bou's first image otherwise queries it during entry.
    renderer.capabilities.getMaxAnisotropy();
    if (quad) warmShadowless();
    jobs.push(renderer.compileAsync(scene, camera)); // three.js traverses hidden meshes too, including the Drac and its flames
    if (balloonFx) jobs.push(balloonFx.warm(renderer));
    dracWarm(renderer); // its glow texture (the Drac's meshes are in the scene, compiled above)
    if (quad && renderer.setRenderTarget) {
      renderer.setRenderTarget(rt = new THREE.WebGLRenderTarget(1, 1));
      jobs.push(renderer.compileAsync(heroQuadMake().scene, heroQuadMake().cam));
    }
  } catch { /* compiled by the first render that needs them instead */ } finally {
    if (rt) renderer.setRenderTarget(prev);
  }
  return Promise.all(jobs.map(j => Promise.resolve(j).catch(() => {}))).then(() => { rt?.dispose(); });
}
