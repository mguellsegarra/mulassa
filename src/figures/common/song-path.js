// The generic dance in the rig's frame. Sample the path ahead for the carriers' planted steps.
import { smoothBeatAtTime } from '../../core/beat-grid.js';
import { createChoreo, newChoreoPose } from '../../game/choreo/planner.js';
import { BEAST_VOCAB } from './dance-vocab.js';

// All three rigs follow the same plan. Each walker still owns its output poses.
const sharedDances = new WeakMap();
export function danceForSong(song) {
  if (!sharedDances.has(song)) sharedDances.set(song, createChoreo(song, BEAST_VOCAB));
  return sharedDances.get(song);
}

// Prepare the first song without a fixed figure under the cover, in its own task like the Bou's feet.
export async function prepareFeaturedDance(songs) {
  const featured = songs.find(s => !s.figureId);
  if (!featured) return;
  await new Promise(resolve => setTimeout(resolve, 0));
  return danceForSong(featured.data);
}

export function makeSongPath() {
  const p = newChoreoPose(), next = newChoreoPose(), h = 1 / 120;
  return (song, t) => {
    const dance = danceForSong(song);
    dance.pose(smoothBeatAtTime(song.beats, t), p);
    dance.pose(smoothBeatAtTime(song.beats, t + h), next);
    p.vx = (next.x - p.x) / h;
    p.vz = (next.z - p.z) / h;
    return p;
  };
}
