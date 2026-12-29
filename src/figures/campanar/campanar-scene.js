// The Gegant del Campanar on the shared stage (scene/figure-scenes.js): shown, motion and share photo pose.
import { campanar } from './campanar-objects.js';
import { animPlayableCampanar, poseCampanarHero, campanarSaluda, resetCampanarJump } from './campanar-play.js';

export const CAMPANAR_SCENE = {
  id: 'gegant-campanar-valls',
  band: 'grallers',
  root: () => campanar?.root,
  show(on) { if (campanar) campanar.root.visible = on; },
  collaTick() {},
  collaSpots: [],
  colla: () => null,
  animate: animPlayableCampanar,
  leave() {},
  reset: resetCampanarJump,
  hero: { scale: 1.15, pose: poseCampanarHero },
  onBoth: campanarSaluda,
};
