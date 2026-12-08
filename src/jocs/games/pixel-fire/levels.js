import { levelMechanics } from './mechanics.js';
import { loadMechArt } from './hazardImg.js';

// The blocks' colours for levels that bring no palette of their own.
export const PALETTE = {
  r: '#f0281c', y: '#ffe02a', w: '#f6f4ee', n: '#8f4a1a', t: '#f2a64a', k: '#44474e', g: '#0c8a06', b: '#0099fe',
};


// Every playable level, in order.
// shortcut: they come from tools/dev/pixel-fire/pf-export.mjs and only the dev server serves them, so Pixel Fire stays
// out of the build (vite.config.js) until our own drawings replace them.
const DIR = '/tools/dev/pixel-fire/pf-levels/';
// The playable levels' index entries ({ n, difficulty }), for the level path, without loading the levels themselves.
export const levelIndex = async () => (await (await fetch(DIR + 'index.json')).json()).filter((l) => !l.missing.length);
// The level that first brings each mechanic ({ id, level }), written by tools/dev/pixel-fire/pf-unlocks.mjs.
export const mechanicUnlocks = async () => (await fetch(DIR + 'unlocks.json')).json();
// One level's file, fetched once: the board asks for the one it starts and the next, not all ~830 (each a round trip
// that on a phone's Wi-Fi kept the loading sheet up ~10 s, 8 Dec 2026). It resolves with the drawings its mechanics are
// built from loaded too.
const fetched = new Map();
export function loadLevel(n) {
  const art = (data) => loadMechArt(levelMechanics(data)).then(() => data);
  if (!fetched.has(n)) fetched.set(n, fetch(`${DIR}${n}.json`).then((r) => r.json()).then(art));
  return fetched.get(n);
}
