// The mechanics a level can bring: how to tell that it does, and each one's picture. The new-mechanic card (intro.js), the
// level path (levelPath.js) and the unlock list's script (tools/dev/pixel-fire/pf-unlocks.mjs, in Node: no browser imports
// here) share them. Add the next mechanic here, its picture in mechanicArt.js and its words in locales/ca.json (intro.<id>.title / .text).
const MECHANICS = [
  ['hooded', (ds) => ds.some((d) => d.hooded)],
  ['link', (ds) => ds.some((d) => d.link != null)],
  ['lock', (ds) => ds.some((d) => d.locked)],
  ['pipe', (ds, level) => !!level.pipes?.length],
  ['gate', (ds, level) => !!level.bodies?.some((b) => b.kind === 'gate')],
  ['snake', (ds, level) => !!level.bodies?.some((b) => b.kind === 'snake')],
  ['surprise', (ds, level) => !!level.surprise?.length],
  ['big', (ds, level) => !!level.big?.length],
  ['egg', (ds, level) => !!level.eggBoxes?.length],
  ['mouth', (ds) => ds.some((d) => d.pipe != null)],
  ['ice', (ds, level) => !!level.slabs?.some((s) => s.kind === 'ice')],
  ['wood', (ds) => ds.some((d) => d.hammer)],
  ['frozen', (ds) => ds.some((d) => d.frozen)],
];
export const levelMechanics = (level) => MECHANICS.filter(([, uses]) => uses(level.queues?.flat() ?? [], level)).map(([id]) => id);
