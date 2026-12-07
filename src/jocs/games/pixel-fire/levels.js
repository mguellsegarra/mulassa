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
// shortcut: all ~390 levels (1.5 MB) load at once; load each on start if the board's boot gets slow.
export async function loadLevels() {
  return Promise.all((await levelIndex()).map(async ({ n }) => (await fetch(`${DIR}${n}.json`)).json()));
}
