// One drawing per mechanic (mechanics.js), owned here: the new-mechanic card (intro.js), the level path's medallions and
// their sheet show it.
const ART = '/jocs/pixel-fire/sprites/mecaniques/icon-';
const IDS = ['hooded', 'link', 'big', 'lock', 'gate', 'pipe', 'surprise', 'snake', 'egg', 'mouth', 'ice', 'wood', 'frozen'];
export const MECHANIC_ART = Object.fromEntries(IDS.map((id) => [id, `<img src="${ART}${id}.webp" alt="">`]));
