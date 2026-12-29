// The generic dance in the rig's frame. Sample the path ahead for the carriers' planted steps.
import { smoothBeatAtTime } from '../../core/beat-grid.js';
import { createChoreo, newChoreoPose } from '../../game/choreo/planner.js';
import { BEAST_VOCAB } from './dance-vocab.js';

// Each vocabulary caches its plans per song; each walker still owns its output poses.
const sharedDances = new Map();
export function danceForSong(song, vocab = BEAST_VOCAB) {
  let bySong = sharedDances.get(vocab);
  if (!bySong) sharedDances.set(vocab, bySong = new WeakMap());
  if (!bySong.has(song)) bySong.set(song, createChoreo(song, vocab));
  return bySong.get(song);
}

// Prepare the first song without a fixed figure under the cover, in its own task like the Bou's feet.
export async function prepareFeaturedDance(songs) {
  const featured = songs.find(s => !s.figureId);
  if (!featured) return;
  await new Promise(resolve => setTimeout(resolve, 0));
  return danceForSong(featured.data);
}

export function makeSongPath(vocab = BEAST_VOCAB) {
  const p = newChoreoPose(), next = newChoreoPose(), prev = newChoreoPose(), h = 1 / 120;
  return (song, t) => {
    const dance = danceForSong(song, vocab);
    dance.pose(smoothBeatAtTime(song.beats, t), p);
    dance.pose(smoothBeatAtTime(song.beats, t + h), next);
    dance.pose(smoothBeatAtTime(song.beats, Math.max(0, t - h)), prev);
    p.vx = (next.x - p.x) / h;
    p.vz = (next.z - p.z) / h;
    const dt = t > h ? 2 * h : h;
    p.vyaw = (next.yaw - (t > h ? prev.yaw : p.yaw)) / dt;
    return p;
  };
}
