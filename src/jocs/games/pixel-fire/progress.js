// The furthest level reached, kept on this device. `?l=` (a given level) overrides it.
import { store } from '#plassa/storage.js';

const KEY = 'jocs.pixelFire.level';
const q = new URLSearchParams(location.search);

// The furthest level unlocked, for the level path.
export const pfReachedIndex = () => +store.get(KEY) || 0;
// The level picked on the path before the board loads; the board starts there instead of the furthest one.
let pick = null;
export const pfPick = (i) => { pick = i; };

export function pfStartIndex(list) {
  const at = q.has('l') ? +q.get('l') : pick ?? pfReachedIndex();
  return Math.max(0, Math.min(at, list.length - 1));
}
// A win advances it, never backwards, and not when `?l=` picked the level.
export const pfReached = (next, count) => { if (!q.has('l') && next > (+store.get(KEY) || 0)) store.set(KEY, Math.min(next, count - 1)); };
