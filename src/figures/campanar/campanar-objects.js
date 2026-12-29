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
  });
  scene.add(campanar.root);
}
