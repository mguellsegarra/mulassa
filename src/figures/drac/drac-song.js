// The carrier follows the shared path in world metres. The necks and wings carry the accents.
import { FRONT } from '../../scene/stage.js';
import { song, songTimeAtBeat } from '../../game/figure-song.js';
import { makeSongPath } from '../common/song-path.js';
import { DRAC_SCALE } from './drac.js';
import { newDracPose } from './dance-drac.js';
import { newWalker, plantDracFeet } from './drac-demo.js';
import { poseDrac } from './drac-motion.js';
import { dressCarrier } from './drac-rig.js';

const dracPath = makeSongPath(), carrier = newWalker(), shell = newDracPose();
let lastTime = -1;
export function dracSongStep(rig, beat, acc, pos) {
  const t = songTimeAtBeat(beat), p = dracPath(song, t), c = Math.cos(FRONT), s = Math.sin(FRONT);
  const w = carrier, b = p.beat;
  if (t < lastTime || t - lastTime > 0.5) { w.feet = null; w.lp = null; }
  lastTime = t;
  w.x = c * p.x + s * p.z; w.z = c * p.z - s * p.x; w.face = FRONT + p.yaw;
  w.vx = c * p.vx + s * p.vz; w.vz = c * p.vz - s * p.vx;
  const k = acc.vigor * (1 - acc.col);
  shell.beat = b; shell.drive = p.amp * k; shell.swing = 0.75;
  shell.roll = 0.12 * Math.sin(Math.PI * b) * shell.drive + acc.roll;
  shell.pitch = (0.18 * p.bow - 0.14 * p.rear) * k + acc.pitch + acc.col * 0.5;
  shell.crouch = 0.22 * p.bow + acc.col * 0.8;
  shell.rear = p.rear * k; shell.jaw = shell.rear + 0.55 * p.hop;
  shell.flap = (0.3 + 0.2 * Math.cos(Math.PI * b) + 0.5 * p.hop) * k;
  shell.whip = 0.7 * shell.drive; shell.lift = 0.18 * p.hop * k;
  plantDracFeet(w, shell, b, DRAC_SCALE, k);
  const life = rig.root.parent;
  life.position.set(w.x, 0, w.z); life.rotation.set(0, w.face, 0); life.scale.setScalar(DRAC_SCALE);
  poseDrac(rig, shell, 0, w.feetAt);
  dressCarrier(rig);
  pos.set(w.x, w.z);
  return w.face;
}
