// The generic dance in the rig's frame. Sample the path ahead for the carriers' planted steps.
import { smoothBeatAtTime } from '../../core/beat-grid.js';
import { createChoreo, newChoreoPose } from '../../game/choreo/planner.js';
import { BEAST_VOCAB } from './dance-vocab.js';

export function makeSongPath() {
  const p = newChoreoPose(), next = newChoreoPose(), h = 1 / 120;
  let previous, dance;
  return (song, t) => {
    if (previous !== song) {
      dance = createChoreo(song, BEAST_VOCAB);
      previous = song;
    }
    dance.pose(smoothBeatAtTime(song.beats, t), p);
    dance.pose(smoothBeatAtTime(song.beats, t + h), next);
    p.vx = (next.x - p.x) / h;
    p.vz = (next.z - p.z) / h;
    return p;
  };
}
