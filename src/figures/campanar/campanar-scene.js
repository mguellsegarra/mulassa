// The Gegant del Campanar on the shared stage (scene/figure-scenes.js): shown, motion, night glow and share photo pose.
import { campanar, campanarGlow } from './campanar-objects.js';
import { animPlayableCampanar, poseCampanarHero, campanarSaluda, resetCampanarJump } from './campanar-play.js';
import { plazaNight, nightLook } from '../common/night.js';
import { hemi, sun, LIGHT } from '../../scene/stage.js';
import { confettiGlow } from '../../scene/confetti.js';
import { setFinaleDim } from '../../scene/fx.js';
import { G } from '../../game/state.js';
import { song } from '../../game/figure-song.js';

const CAMPANAR_NIGHT = nightLook('#171a2b', '#090b16', '#3d4563', '#4d3d30', 0.86);
let campanarNightLevel = 0;

function resetCampanarNight() {
  if (!campanarNightLevel) return;
  campanarNightLevel = 0;
  if (song.stage === 'nadal') return;
  plazaNight(0, CAMPANAR_NIGHT);
  hemi.intensity = LIGHT.hemi;
  sun.color.set(LIGHT.sun);
  campanar?.setNight(false);
  campanarGlow.value = 0;
  confettiGlow.value = 0;
  setFinaleDim(0);
}

function tickCampanarNight(on, _beat, dt) {
  if (song.stage === 'nadal') { campanarNightLevel = 0; return; }
  const active = on && (G.state === 'play' || G.state === 'results');
  const was = campanarNightLevel;
  campanarNightLevel = active ? Math.min(1, was + (1 - was) * (1 - Math.exp(-Math.max(0, dt) / 0.25))) : 0;
  if (!campanarNightLevel && !was) return;
  const lit = campanarNightLevel > 0.01;
  plazaNight(campanarNightLevel, CAMPANAR_NIGHT);
  hemi.intensity = LIGHT.hemi + (1.6 - LIGHT.hemi) * campanarNightLevel;
  sun.color.set(LIGHT.sun);
  campanar?.setNight(lit);
  campanarGlow.value = 0.65 * campanarNightLevel;
  confettiGlow.value = 0.9 * campanarNightLevel;
  setFinaleDim(campanarNightLevel);
}

export const CAMPANAR_SCENE = {
  id: 'gegant-campanar-valls',
  band: 'grallers',
  root: () => campanar?.root,
  show(on) { if (campanar) campanar.root.visible = on; },
  collaTick: tickCampanarNight,
  collaSpots: [],
  colla: () => null,
  animate: animPlayableCampanar,
  leave: resetCampanarNight,
  reset: resetCampanarJump,
  hero: { scale: 1.15, pose: poseCampanarHero },
  onBoth: campanarSaluda,
};
