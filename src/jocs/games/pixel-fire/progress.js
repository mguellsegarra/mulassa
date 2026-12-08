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

// The level in play, kept as its taps and their ticks: the simulator is deterministic, so a page that reloads (iOS drops
// a locked phone's web view) replays them and is back on the same play (owner, 7 Dec 2026).
const RUN = 'jocs.pixelFire.run';
let saved = null, run = null;
try { saved = JSON.parse(store.get(RUN)); } catch { /* a broken save is no save */ }
const write = () => store.set(RUN, JSON.stringify(run));

// The level to go back to at boot, or null.
export const savedRunLevel = () => (Number.isInteger(saved?.li) ? saved.li : null);
// A level starts: the run saved at boot for this same level, once, to replay; any other start begins a new one.
export function beginRun(id, li) {
  const back = saved?.id === id && Array.isArray(saved.moves) ? saved : null;
  saved = null; run = { id, li, moves: [], tick: 0 }; write();
  return back;
}
export function noteMove(tick, from) { if (run) { run.moves.push({ tick, ...from }); run.tick = tick; write(); } }
export function noteTick(tick) { if (run && tick > run.tick) { run.tick = tick; write(); } }
export function endRun() { run = saved = null; store.remove(RUN); }
