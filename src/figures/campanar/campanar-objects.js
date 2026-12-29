// The Gegant del Campanar's scene object, built and owned here (figures/objects.js).
import { scene } from '../../scene/stage.js';
import { buildCampanar } from './campanar.js';
import { glowMaterial } from '../common/night.js';

export let campanar = null;
export const campanarGlow = { value: 0 };
let campanarMat = null;
export function initCampanarModel() {
  campanar = buildCampanar();
  campanar.root.visible = false;
  campanar.root.traverse(o => {
    if (!o.isMesh) return;
    campanarMat ??= glowMaterial(o.material, campanarGlow, 'campanar-glow');
    o.material = campanarMat;
    // Disable self-shadowing on the Campanar's meshes so thin wall reliefs (clock, quoins, Gothic windows) do not shimmer under the sun's shadow map; keep castShadow on the plaça.
    o.receiveShadow = false;
  });
  scene.add(campanar.root);
}
