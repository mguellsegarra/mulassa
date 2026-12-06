// The blocks' colours for levels that bring no palette of their own.
export const PALETTE = {
  // y, k, g and b are the reference puzzle's own top-face colours; the others are picked to sit beside them.
  r: '#f0281c', y: '#ffe02a', w: '#f6f4ee', n: '#8f4a1a', t: '#f2a64a', k: '#44474e', g: '#0c8a06', b: '#0099fe',
};


// The game plays the reference puzzle's own levels (the owner's call, 6 Dec 2026): the next 30 playable from level `from`.
// shortcut: they come from tools/dev/pixel-fire/pf-export.mjs and only the dev server serves them, so Pixel Fire stays
// out of the build (vite.config.js) until our own drawings replace them.
export async function loadLevels(from) {
  const dir = '/tools/dev/pixel-fire/pf-levels/', index = await (await fetch(dir + 'index.json')).json();
  const ns = index.filter((l) => l.n >= from && !l.missing.length).slice(0, 30).map((l) => l.n);
  return Promise.all(ns.map(async (n) => (await fetch(`${dir}${n}.json`)).json()));
}
