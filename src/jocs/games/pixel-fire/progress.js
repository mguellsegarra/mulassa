// The furthest level reached in the default list, kept on this device. `?pf=` (another list) and `?l=` (a given level) override it.
import { store } from '#plassa/storage.js';

const KEY = 'jocs.pixelFire.level';
const q = new URLSearchParams(location.search);

// The furthest level unlocked, for the level selector and the home's play button.
export const pfReachedIndex = () => +store.get(KEY) || 0;
// The level picked in the selector before the board loads; the board starts there instead of the furthest one.
let pick = null;
export const pfPick = (i) => { pick = i; };

export function pfStartIndex(list) {
  const at = q.has('l') ? +q.get('l') : q.has('pf') ? 0 : pick ?? pfReachedIndex();
  return Math.max(0, Math.min(at, list.length - 1));
}
// A win advances it; only in the default list, and never backwards.
export const pfReached = (next, count) => { if (!q.has('pf') && !q.has('l') && next > (+store.get(KEY) || 0)) store.set(KEY, Math.min(next, count - 1)); };
