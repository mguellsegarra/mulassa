// Shooter pipes (a boca de l'infern; the rules are sim.js's: the pipe's diables stand in the queue one behind the other, each
// marked `pipe`): they share one slot, only the front one shows, and a maw drawn on the ground under it counts what is left inside.
import * as THREE from 'three';
import { countSprite } from './hazardArt.js';

export const HIDDEN = 99; // placeInColumn's slot for a diable still inside its pipe: out of sight

// Where column `col`'s member `j` stands: the slot it takes (a pipe's diables all take one) and whether it is still inside a pipe.
export function slotOf(col, j) {
  const same = (k) => k > 0 && col[k].pipe != null && col[k].pipe === col[k - 1].pipe;
  let i = -1;
  for (let k = 0; k <= j; k++) if (!same(k)) i++;
  return { i, hidden: same(j) };
}

const rimMat = new THREE.MeshBasicMaterial({ color: '#ff6a1a', toneMapped: false }), pitMat = new THREE.MeshBasicMaterial({ color: '#0a0204', toneMapped: false });
const toothMat = new THREE.MeshBasicMaterial({ color: '#ffe9b8', toneMapped: false });

// `at(c, i)` is where slot i of column c is on the ground; `getState()` gives { world, level }.
export function createMouths({ getState, at }) {
  const byLevel = new WeakMap();

  function make(r) {
    const g = new THREE.Group(), label = countSprite();
    const pit = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 32), pitMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.12, 8, 32).rotateX(Math.PI / 2), rimMat);
    g.add(pit, rim);
    for (let k = 0; k < 10; k++) { // teeth round the rim, pointing in and up
      const a = (k / 10) * Math.PI * 2, tooth = new THREE.Mesh(new THREE.ConeGeometry(r * 0.1, r * 0.34, 6), toothMat);
      tooth.position.set(Math.cos(a) * r * 0.92, r * 0.12, Math.sin(a) * r * 0.92); tooth.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      g.add(tooth);
    }
    label.fit(2 * r, 1.4 * r, 1, 0.5); label.sprite.position.set(0, r * 0.4, r * 0.95); // the maw shows about 2r × 1.4r on screen
    g.add(label.sprite);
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
      if (!m) { m = make(0.62 * world.ds); all.set(key, m); level.add(m.g); }
      m.g.visible = true; m.g.position.copy(at(c, slotOf(col, j).i)).setY(0.02);
      const n = col.filter((b) => b.pipe === a.pipe).length;
      if (m.n !== n) { m.n = n; m.label.draw(n); }
    });
    for (const [key, m] of all) if (key.startsWith(`${c}:`) && !seen.has(+key.slice(key.indexOf(':') + 1))) m.g.visible = false;
  }

  return { sync };
}
