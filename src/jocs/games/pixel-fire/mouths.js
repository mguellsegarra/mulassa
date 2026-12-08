// Shooter pipes (a boca de l'infern; the rules are sim.js's: the pipe's diables stand in the queue one behind the other, each
// marked `pipe`): they share one slot, only the front one shows, and a ring of fire round her feet counts what is left inside.
import * as THREE from 'three';
import { countSprite } from './hazardArt.js';
import { mechTex } from './hazardImg.js';

export const HIDDEN = 99; // placeInColumn's slot for a diable still inside its pipe: out of sight

// Where column `col`'s member `j` stands: the slot it takes (a pipe's diables all take one) and whether it is still inside a pipe.
export function slotOf(col, j) {
  const same = (k) => k > 0 && col[k].pipe != null && col[k].pipe === col[k - 1].pipe;
  let i = -1;
  for (let k = 0; k <= j; k++) if (!same(k)) i++;
  return { i, hidden: same(j) };
}

// The drawn ring: its four flames side by side, shared by every maw and stepped as it is drawn; `lip` is the front rim,
// over the diable standing in it, the whole ring behind her.
function ringMesh(name, order, w) {
  const map = mechTex(name);
  map.repeat.set(0.25, 1);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, toneMapped: false }));
  sprite.onBeforeRender = () => { map.offset.x = (Math.floor(performance.now() / 130) % 4) / 4; };
  sprite.renderOrder = order; sprite.scale.set(w, 0.75 * w, 1);
  return sprite;
}

// `at(c, i)` is where slot i of column c is on the ground; `getState()` gives { world, level }.
export function createMouths({ getState, at }) {
  const byLevel = new WeakMap();

  function make(w) {
    const g = new THREE.Group(), label = countSprite(), back = ringMesh('ring', -0.5, w), lip = ringMesh('ring-lip', 5, w);
    back.position.y = lip.position.y = 0.09 * w * Math.SQRT2; // its middle a little above her feet on the 45° screen
    label.fit(w, w, 1, 0.3); label.sprite.position.y = -0.13 * w * Math.SQRT2; // on the front rim
    g.add(back, lip, label.sprite);
    return { g, label };
  }

  // Draws column c's pipes where their front diable stands; a pipe with nobody left in the column loses its maw.
  function sync(col, c) {
    const { world, level } = getState();
    if (!byLevel.has(level)) byLevel.set(level, new Map());
    const all = byLevel.get(level), seen = new Set();
    col.forEach((a, j) => {
      if (a.pipe == null || seen.has(a.pipe)) return;
      seen.add(a.pipe);
      const key = `${c}:${a.pipe}`;
      let m = all.get(key);
      if (!m) { m = make(0.84 * world.pitch); all.set(key, m); level.add(m.g); }
      m.g.visible = true; m.g.position.copy(at(c, slotOf(col, j).i)).setY(0.02);
      const n = col.filter((b) => b.pipe === a.pipe).length;
      if (m.n !== n) { m.n = n; m.label.draw(n); }
    });
    for (const [key, m] of all) if (key.startsWith(`${c}:`) && !seen.has(+key.slice(key.indexOf(':') + 1))) m.g.visible = false;
  }

  return { sync };
}
