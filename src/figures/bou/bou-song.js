// The Bou's live footwork under the shared steps, in the same frame as its own dance.
import { makeSongPath } from '../common/song-path.js';
import { liveBouFeet } from './bou-feet.js';
import { song } from '../../game/figure-song.js';

const bouPath = makeSongPath(), bouShoes = Array.from({ length: 4 }, () => ({}));
const noStretch = () => 0;
let bouSongSteps, bouSongLast;
export const bouSongDance = {
  pose(t, out) {
    const p = bouPath(song, t);
    if (!bouSongSteps || t < bouSongLast || t - bouSongLast > 0.5) bouSongSteps = liveBouFeet();
    bouSongLast = t;
    bouSongSteps(t, p, p.vx, p.vz, noStretch, bouShoes);
    out.x = p.x; out.z = p.z; out.yaw = p.yaw; out.beat = p.beat;
    out.pitch = 0.2 * p.bow - 0.3 * p.rear;
    out.roll = 0.065 * p.amp * Math.sin(Math.PI * p.beat);
    out.lift = 0.66 * Math.abs(Math.sin(out.pitch)) + 0.09 * p.hop;
    out.calm = 0;
  },
  foot(t, i) { return bouShoes[i]; },
};
