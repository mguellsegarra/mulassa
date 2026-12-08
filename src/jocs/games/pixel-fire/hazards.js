// Mulassa Pixel Fire — the board's mechanics that are more than one plain block, drawn from what sim.js says (the rules are
// there, none here): big pixels (a firework box over several cells that needs several hits), firecracker boxes, gates and
// tails, pipes (powder stores), keys. blocks.js builds them with the
// board (`voxelIndex.hz`), shots.js hands them the impact, game.js's step loop hands them the other events.
import * as THREE from 'three';
import { crateTex, petardTex, crackStage } from './eggs.js';
import { buildSlabs } from './slabsView.js';
import { keySprite, padlock, countSprite, ashTex, fuseMat, emberMat, fuseGeo, emberGeo, WOOD, hammerSprite, frozenSprites } from './hazardArt.js';
import { buildPipes } from './pipesView.js';
import { buildTail } from './snakeView.js';

export function buildHazards({ board, world, pal, blockPos, drawShadow, blockShape, blockMat, hullBack, sight, outline, index, edge, deck }) {
  const group = new THREE.Group(), tint = new THREE.Color();
  // A drawing that lies on the cells, opaque where it is drawn; deckOff(lift) is where it goes from its cell's blockPos.
  const flat = (map, w, h) => new THREE.Mesh(deck.geo(w, h), new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, toneMapped: false }));
  const deckOff = (lift) => deck.at(0, 0, lift).sub(blockPos(world, 0, 0));

  // Big pixels: one rounded block over its cells, a fuse on its top (a traca) and the hits it still takes; an egg (eggs.js) is
  // a petard in its box's compartment, and cracks instead of the number.
  const bigs = board.big.map((b) => {
    const ch = board.cells[b.r][b.c], g = new THREE.Group(), shape = (grow) => blockShape(grow, b.w, b.h);
    const view = { g, full: b.hp, hex: pal[ch], cx: b.c + (b.w - 1) / 2, cy: b.r + (b.h - 1) / 2, egg: b.egg, n: countSprite() };
    group.add(g);
    if (b.egg != null) {
      view.body = flat(petardTex(pal[ch], 0), 0.84 * b.w, 0.84 * b.h);
      view.body.position.copy(deckOff(0.16)); g.add(view.body);
      return view;
    }
    const body = (view.body = new THREE.Mesh(shape(0), blockMat(pal[ch])));
    tint.set(pal[ch]).multiplyScalar(0.06);
    if (tint.r > tint.g) tint.g *= 0.4;
    const hull = new THREE.Mesh(shape(outline), new THREE.MeshBasicMaterial({ color: tint.clone(), side: THREE.BackSide, toneMapped: false }));
    hull.position.copy(hullBack);
    const fuse = new THREE.Mesh(fuseGeo, fuseMat), ember = new THREE.Mesh(emberGeo, emberMat), n = view.n;
    fuse.position.set(0, 0.02, -0.1 * b.h); ember.position.set(0, 0.54, -0.1 * b.h);
    n.sprite.position.copy(sight).multiplyScalar(0.9);
    n.fit(b.w, b.h, String(b.hp).length);
    n.draw(b.hp);
    g.add(hull, body, n.sprite, fuse, ember);
    return view;
  });
  // The firecracker boxes: they stay under their petards until the last one goes off.
  const trays = board.fixed.boxes.map((box, i) => {
    const eggs = board.big.map((b, j) => b.egg === i && j).filter((j) => j !== false);
    const g = new THREE.Group(), crate = flat(crateTex(box, eggs.map((j) => board.big[j]), deck.pitch), box.w, box.h);
    crate.position.copy(deckOff(0.1)); g.add(crate); group.add(g);
    return { g, cx: box.c + (box.w - 1) / 2, cy: box.r + (box.h - 1) / 2, eggs };
  });

  // Gates (bodies.js): a chain of blocks along the path, the colour to hit and what is left to push drawn at the tip. A snake is
  // drawn as the dragon's tail (snakeView.js), the blocks under it out of sight until it draws back, its count on the nest.
  // `k[i]` is cell i's size (0 once its step has been pushed back, so it is gone), `n` the steps still covered.
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
  const gone = new THREE.Matrix4().makeScale(0, 0, 0);
  const bodies = board.bodies.map((b, i) => {
    if (b.kind === 'snake') {
      const steps = board.fixed.steps[i], tail = buildTail({ steps, deck, pitch: deck.pitch }), label = countSprite();
      label.draw(b.hp); label.fit(2 * tail.w, 1.4 * tail.w, String(b.hp).length, 0.55, 0.14 * Math.max(world.W, world.H));
      group.add(tail.group, label.sprite);
      return { tail, label, steps, covered: b.n, len: tail.len(b.n) };
    }
    const cells = board.fixed.steps[i].flatMap((step, t) => step.map(([c, r]) => ({ c, r, t })));
    tint.set(pal[b.color]).lerp(WOOD, b.kind === 'gate' ? 0.5 : 0.15);
    const body = new THREE.InstancedMesh(blockShape(0), blockMat('#' + tint.getHexString()), cells.length);
    const hull = new THREE.InstancedMesh(blockShape(outline), new THREE.MeshBasicMaterial({ color: b.kind === 'gate' ? '#d9a441' : '#120806', side: THREE.BackSide, toneMapped: false }), cells.length);
    const label = countSprite();
    label.draw(b.hp); label.sprite.scale.set(0.125 * Math.max(world.W, world.H), 0.0625 * Math.max(world.W, world.H), 1); // as large as a block's share of the screen
    group.add(body, hull, label.sprite);
    return { cells, body, hull, label, k: cells.map(() => 1), covered: b.n, steps: board.fixed.steps[i] };
  });
  // Lays out body v's blocks (moved by offset(c, r, pos) when it is given) and its count at its tip.
  function layBody(v, off) {
    if (v.tail) return layTail(v, off);
    v.cells.forEach(({ c, r }, j) => {
      blockPos(world, c, r, tmpP);
      off?.(c, r, tmpP);
      tmpP.y += 0.3;
      tmpM.compose(tmpP, tmpQ.identity(), tmpS.setScalar(Math.max(0.001, v.k[j])));
      v.body.setMatrixAt(j, tmpM);
      v.hull.setMatrixAt(j, tmpM.setPosition(tmpP.add(hullBack)));
    });
    v.body.instanceMatrix.needsUpdate = v.hull.instanceMatrix.needsUpdate = true;
    const tip = v.steps[Math.max(0, v.covered - 1)], c = tip.reduce((a, [x]) => a + x, 0) / tip.length, r = tip.reduce((a, [, y]) => a + y, 0) / tip.length;
    blockPos(world, c, r, v.label.sprite.position); off?.(c, r, v.label.sprite.position);
    v.label.sprite.position.addScaledVector(sight, 1.2).y += 0.4;
    v.label.sprite.visible = v.covered > 0;
  }
  function layTail(v, off) {
    v.tail.draw(v.len, off);
    v.steps.forEach((step, t) => step.forEach(([c, r]) => {
      const at = index[r * board.W + c];
      if (!at || !board.cells[r][c]) return;
      const [mesh, j, e] = at;
      if (t < v.covered) { mesh.setMatrixAt(j, gone); edge.setMatrixAt(e, gone); } else {
        blockPos(world, c, r, tmpP); off?.(c, r, tmpP);
        mesh.setMatrixAt(j, tmpM.makeTranslation(tmpP.x, tmpP.y, tmpP.z));
        edge.setMatrixAt(e, tmpM.setPosition(tmpP.add(hullBack)));
      }
      mesh.instanceMatrix.needsUpdate = edge.instanceMatrix.needsUpdate = true;
    }));
    const { x, y } = v.tail.den;
    deck.at(x, y, 0.3, v.label.sprite.position); off?.(x, y, v.label.sprite.position);
    v.label.sprite.position.addScaledVector(sight, 1.2);
    v.label.sprite.visible = v.covered > 0;
  }
  bodies.forEach((v) => layBody(v));

  // Ice and wood over the pixels (slabs.js, slabsView.js)
  const slabs = buildSlabs({ board, world, blockPos, deck, group, sight, countSprite });

  // Pixel pipes (pipes.js, pipesView.js)
  const pipes = buildPipes({ board, world, pal, blockPos, drawShadow, blockShape, blockMat, hullBack, sight, index, edge, deck, flat, deckOff, group, countSprite });

  // Surprise pixels (logic.js unveil): a tile of ash with a ? over the block, taken off once the pixel is exposed and its colour shows.
  const veil = board.hidden.map(([c, r]) => ({ c, r, k: 1 }));
  const veilMesh = veil.length && new THREE.InstancedMesh(deck.geo(1, 1), new THREE.MeshBasicMaterial({ map: ashTex(), toneMapped: false }), veil.length);
  if (veilMesh) group.add(veilMesh);
  function layVeil(off) {
    veil.forEach((v, j) => {
      deck.at(v.c, v.r, 0.1, tmpP); off?.(v.c, v.r, tmpP);
      veilMesh.setMatrixAt(j, tmpM.compose(tmpP, tmpQ.identity(), tmpS.setScalar(Math.max(0.001, v.k))));
    });
    veilMesh.instanceMatrix.needsUpdate = true;
  }
  if (veilMesh) layVeil();
  function unveilCell([c, r], { tween, ease, particles }) {
    const v = veil.find((q) => q.c === c && q.r === r);
    if (!v) return;
    particles.burstSparks(blockPos(world, c, r).clone().setY(blockPos(world, c, r).y + 0.3), 14, 3);
    tween(0.28, (k, raw) => { v.k = k < 1 ? 1 + 0.25 * Math.sin(Math.PI * raw) - raw * 0.2 : 0; layVeil(); }, ease.lin).then(() => { v.k = 0; layVeil(); });
  }

  // Keys: a golden key in its pocket of the drawing, until the burning frees it and it flies to its lock.
  const keys = board.keys.map((k) => {
    const g = keySprite(Math.sqrt(k.cells.length) * deck.pitch);
    g.visible = !k.open; group.add(g);
    return { g, cx: k.cells.reduce((a, [c]) => a + c, 0) / k.cells.length, cy: k.cells.reduce((a, [, r]) => a + r, 0) / k.cells.length };
  });
  const frozen = new Map();
  let fx = null;

  // Called once the level's diables exist (all: game.js's actors): a padlock stands in each locked one's place (actors.js pose).
  function dress(all, effects) {
    fx = effects;
    for (const a of all) if (a.d.locked) { a.shut = padlock(); a.g.add(a.shut.sprite); }
    for (const a of all) if (a.d.frozen) { // a frozen diable sits in a block of ice with the number of diables that must still run out
      const ice = frozenSprites();
      ice.draw(a.d.frozen);
      a.g.add(ice.block, ice.badge); frozen.set(a.d, { a, ice });
    }
    for (const a of all) if (a.d.hammer) a.g.add((a.tool = hammerSprite())); // a hammer stands in a diable's place (actors.js pose)
  }

  // Moves every standing mechanic object by offset(c, r, pos), as placeVoxels does the blocks.
  const p = new THREE.Vector3();
  function place(brd, offset) {
    bigs.forEach((v, i) => { if (brd.big[i].hp > 0) { offset(v.cx, v.cy, blockPos(world, v.cx, v.cy, p)); v.g.position.copy(p); } });
    slabs.place(offset);
    trays.forEach((v) => { if (v.g.visible) { offset(v.cx, v.cy, blockPos(world, v.cx, v.cy, p)); v.g.position.copy(p); } });
    bodies.forEach((v) => layBody(v, offset));
    pipes.place(offset);
    if (veilMesh) layVeil(offset);
    keys.forEach((v, i) => { if (!brd.keys[i].open) { offset(v.cx, v.cy, blockPos(world, v.cx, v.cy, p)); v.g.position.copy(p).add(deckOff(0.3)); } });
  }

  // A hammer reached the front of its queue (e.d, a its actor, taken out of the queue by game.js): it swings up onto its wood, which
  // loses a count (e.slab, e.hp) and may break, showing the pixels under it.
  async function strike(e, a) {
    if (!a || !fx) return;
    const { tween, ease, particles } = fx, from = a.g.position.clone(), [mc, mr] = slabs.middle(e.slab), to = blockPos(world, mc, mr).clone();
    const size = a.tool.scale.clone();
    a.tool.renderOrder = 12;
    await tween(0.55, (k, raw) => {
      a.g.position.lerpVectors(from, to, k).y += Math.sin(Math.PI * raw) * 2.2;
      a.tool.scale.copy(size).multiplyScalar(1 + 0.5 * Math.sin(Math.PI * raw * 0.8));
      a.tool.material.rotation = raw < 0.7 ? -raw : -0.7 + 2.1 * ((raw - 0.7) / 0.3) ** 2; // wound back on the way up, then slammed down
    }, ease.lin);
    slabs.strike(e, fx);
    particles.burstSparks(to.clone().setY(to.y + 0.5), 10, 4);
    e.reveal?.forEach((q) => unveilCell(q, fx));
    a.g.visible = false;
  }

  // A frozen diable's count is now `left` (sim.js's `thaw`): shown, and the ice shatters at 0.
  function thaw({ d, left }) {
    const v = frozen.get(d);
    if (!v || !fx) return;
    v.ice.draw(left);
    if (left > 0) return;
    const { particles } = fx, at = v.a.g.position;
    particles.burstColour(at.clone().setY(at.y + 1), '#aee9ff', 14); particles.burstSparks(at.clone().setY(at.y + 1), 10, 4);
    v.a.g.remove(v.ice.block, v.ice.badge); v.ice.badge.material.map.dispose(); frozen.delete(d);
  }

  // The simulator's other events: a key opened (e.key, e.d the diable it frees, a its actor): the key leaves its pocket once the shot that
  // freed it has landed, grows as it arcs over to the padlock, which flashes, opens and gives way to the diable.
  async function event(e, a) {
    if (e.hammer) return strike(e, a);
    if (e.thaw) { e.thaw.forEach((x) => thaw(x)); return; }
    if (e.key == null || !fx) return;
    const { tween, ease, particles } = fx, v = keys[e.key], from = v.g.position.clone();
    await tween(0.45, () => {});
    if (!a) { v.g.visible = false; return; }
    const size = v.g.scale.clone();
    v.g.renderOrder = 12;
    await tween(0.7, (k, raw) => {
      v.g.position.lerpVectors(from, a.g.position, k).y += Math.sin(Math.PI * raw) * 1.6 + k * 0.9;
      v.g.scale.copy(size).multiplyScalar(1 + Math.min(1, 3 * raw));
    }, ease.lin);
    v.g.visible = false;
    const pad = a.shut;
    if (pad) {
      await tween(0.15, (k) => pad.draw(0, k), ease.lin);
      await tween(0.3, (k) => pad.draw(k, 1), ease.out);
      await tween(0.15, () => {});
      a.g.remove(pad.sprite); pad.sprite.material.map.dispose(); pad.sprite.material.dispose(); a.shut = null;
    }
    particles.burstSparks(a.g.position.clone().setY(a.g.position.y + 0.9), 40, 5);
    a.sp.setTint(pal[a.color]); a.sp.lift?.(); // the lift clip comes with the sprite rework
  }

  // A shot has landed (sim.js's event `e`): true when this module drew it, false for a plain block.
  function impact(e, fx) {
    const { tween, ease, particles } = fx;
    e.refill?.forEach((f) => pipes.putBack(f, fx));
    slabs.impact(e, fx);
    e.reveal?.forEach((q) => unveilCell(q, fx));
    if (e.body != null) {
      const v = bodies[e.body], was = v.covered, hex = pal[board.bodies[e.body].color];
      v.label.draw(e.hp); v.covered = e.n;
      if (v.tail) { // the tail draws back along its way, sparks where its tip was
        const from = v.len, to = v.tail.len(e.n), tipAt = v.steps[Math.max(0, was - 1)][0];
        particles.burstColour(blockPos(world, tipAt[0], tipAt[1]).clone().setY(blockPos(world, 0, 0).y + 0.6), hex, 8);
        tween(0.25, (k) => { v.len = from + (to - from) * k; layTail(v); }, ease.lin);
        return true;
      }
      // the steps the body gave up shrink away from the tip back, a puff of its colour at each
      for (let t = was - 1; t >= e.n; t--) v.cells.forEach((cell, j) => {
        if (cell.t !== t) return;
        const { c, r } = cell;
        blockPos(world, c, r, tmpP);
        particles.burstColour(tmpP.clone().setY(tmpP.y + 0.3), hex, 4);
        tween(0.25 + 0.03 * (was - 1 - t), (k) => { v.k[j] = 1 - k; layBody(v); }, ease.lin);
      });
      layBody(v);
      return true;
    }
    if (e.big == null) return false;
    const v = bigs[e.big];
    const at = blockPos(world, v.cx, v.cy).clone();
    if (e.hp > 0) {
      if (v.egg == null) v.n.draw(e.hp);
      else v.body.material.map = petardTex(v.hex, crackStage(e.hp, v.full)); // swapping one map for another needs no new program
      particles.burstSparks(at.clone().setY(at.y + 0.3), 8, 4);
      tween(0.2, (k, raw) => v.g.scale.setScalar(1 + 0.1 * Math.sin(Math.PI * raw) * (1 - raw)), ease.lin);
      return true;
    }
    // finished: the box goes up in a burst, like the last block of a colour
    drawShadow(board, world);
    particles.burstColour(at.clone().setY(at.y + 0.5), v.hex, 18);
    particles.burstSparks(at.clone().setY(at.y + 0.5), 45, 6);
    const tray = trays[v.egg];
    if (tray && tray.eggs.every((j) => board.big[j].hp <= 0)) tween(0.3, (k) => tray.g.scale.setScalar(1 - k), ease.lin).then(() => { tray.g.visible = false; });
    tween(0.2, (k) => { v.g.scale.set(1 + 0.3 * k, 1 + 0.3 * k, 1 + 0.3 * k); v.n.sprite.visible = false; }, ease.lin).then(() => { v.g.visible = false; });
    return true;
  }

  return { group, place, impact, dress, event };
}
