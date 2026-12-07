// The slabs lying over the pixels (slabs.js has the rules): tiles of ice (translucent, a count of the pixels still to burn) or
// wood (planks, a count of the hammers still to come), drawn over their cells and gone, in a burst, when their count runs out.
// hazards.js builds them with the board and hands them the simulator's events.
import * as THREE from 'three';
import { plankTex } from './hazardArt.js';

const LOOK = {
  ice: { color: '#bfefff', opacity: 0.55, debris: '#aee9ff' },
  wood: { color: '#a96a30', opacity: 1, debris: '#cd7f35' },
};
const chipGeo = new THREE.BoxGeometry(1, 0.35, 0.6), chipMats = ['#e9a455', '#cd7f35', '#a4622c'].map((color) => new THREE.MeshBasicMaterial({ color, toneMapped: false }));

export function buildSlabs({ board, world, blockPos, blockShape, group, sight, countSprite }) {
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpP2 = new THREE.Vector3();
  const slabs = board.fixed.slabs.map((s, i) => {
    const look = LOOK[s.kind], n = (s.w / s.size) * (s.h / s.size), tiles = [];
    for (let ty = 0; ty < s.h / s.size; ty++) for (let tx = 0; tx < s.w / s.size; tx++) tiles.push([s.c + tx * s.size + (s.size - 1) / 2, s.r + ty * s.size + (s.size - 1) / 2]);
    const solid = look.opacity === 1;
    const mat = new THREE.MeshPhysicalMaterial({ color: look.color, roughness: s.kind === 'ice' ? 0.1 : 0.7, transparent: !solid, opacity: look.opacity, depthWrite: solid, toneMapped: false });
    const mesh = new THREE.InstancedMesh(blockShape(0, s.size, s.size), mat, n), label = countSprite();
    mesh.renderOrder = 5; mesh.frustumCulled = false;
    label.fit(s.w, s.h, String(board.slabs[i].hp).length, 0.5, 0.16 * Math.max(world.W, world.H)); // a huge slab's count stops growing
    label.draw(board.slabs[i].hp);
    group.add(mesh, label.sprite);
    const v = { s, look, tiles, mesh, label, k: 1, full: s.hp };
    if (s.kind === 'wood') { // two planks nailed on each tile; the hits take them off one by one, showing the board under them
      const depth = (0.72 + (s.size - 1) * 0.943) * Math.SQRT2; // the tile's top face (blocks.js blockShape)
      const geo = new THREE.PlaneGeometry(0.96 * s.size, 0.49 * depth).rotateX(-Math.PI / 2);
      v.planks = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: plankTex(), alphaTest: 0.5, toneMapped: false }), 2 * n);
      v.planks.renderOrder = 5; v.planks.frustumCulled = false; v.depth = depth;
      v.order = Array.from({ length: 2 * n }, (_, j) => j).sort((a, b) => ((a * 37 + 11) % 101) - ((b * 37 + 11) % 101)); // scattered
      v.gone = new Set(v.order.slice(0, missing(v, board.slabs[i].hp)));
      group.add(v.planks);
    }
    return v;
  });
  // How many planks are off with `hp` hits left: up to three quarters of them just before it breaks.
  function missing(v, hp) { return Math.round(v.order.length * 0.75 * (1 - hp / v.full)); }
  // Where plank j (two per tile, the far one first) lies, from its tile's place `at`.
  const plankAt = (v, j, at, out) => out.copy(at).add({ x: 0, y: 0.02, z: (j % 2 ? 0.25 : -0.25) * v.depth * v.k });
  // Big pieces of plank thrown out from `at`, falling as they go.
  function chips(at, n, size, { tween, ease }) {
    for (let j = 0; j < n; j++) {
      const m = new THREE.Mesh(chipGeo, chipMats[j % 3]), a = Math.random() * 2 * Math.PI, far = size * (0.8 + 1.4 * Math.random()), up = 2 + Math.random() * 3;
      const big = size * (0.4 + 0.4 * Math.random()), spin = (Math.random() - 0.5) * 9;
      m.renderOrder = 6; group.add(m);
      tween(0.55 + 0.35 * Math.random(), (k, raw) => {
        m.position.set(at.x + Math.cos(a) * far * raw, at.y + 0.6 + up * raw * (1.4 - raw), at.z + Math.sin(a) * far * raw);
        m.rotation.set(spin * raw, spin * raw * 0.7, spin * raw * 0.4);
        m.scale.setScalar(big * Math.min(1, 3 * (1 - raw)) + 0.001);
      }, ease.lin).then(() => group.remove(m));
    }
  }
  // Lays out slab v's tiles at scale v.k (moved by off(c, r, pos) when it is given) and its count at the middle.
  function lay(v, off) {
    v.tiles.forEach(([c, r], j) => {
      blockPos(world, c, r, tmpP); off?.(c, r, tmpP);
      tmpP.y += 0.3;
      v.mesh.setMatrixAt(j, tmpM.compose(tmpP, tmpQ.identity(), tmpS.setScalar(Math.max(0.001, 0.97 * v.k))));
    });
    v.mesh.instanceMatrix.needsUpdate = true;
    if (v.planks) {
      for (let j = 0; j < v.order.length; j++) {
        const [c, r] = v.tiles[j >> 1];
        blockPos(world, c, r, tmpP); off?.(c, r, tmpP);
        tmpP.y += 0.3;
        v.planks.setMatrixAt(j, tmpM.compose(plankAt(v, j, tmpP, tmpP2), tmpQ.identity(), tmpS.setScalar(v.gone.has(j) ? 0.001 : Math.max(0.001, v.k))));
      }
      v.planks.instanceMatrix.needsUpdate = true;
    }
    const mc = v.s.c + (v.s.w - 1) / 2, mr = v.s.r + (v.s.h - 1) / 2;
    blockPos(world, mc, mr, v.label.sprite.position); off?.(mc, mr, v.label.sprite.position);
    v.label.sprite.position.addScaledVector(sight, 1.4).y += 0.5;
  }
  slabs.forEach((v) => lay(v));

  const place = (off) => slabs.forEach((v) => { if (v.k > 0) lay(v, off); });

  // A slab's count is now `hp`: shown, and the slab gone in a burst once it is 0.
  function setHp(slab, hp, { tween, ease, particles }) {
    const v = slabs[slab];
    v.label.draw(hp);
    if (hp > 0) return;
    v.label.sprite.visible = false;
    const every = Math.max(1, Math.ceil(v.tiles.length / 14)); // about 14 bursts, however big the slab
    v.tiles.filter((_, j) => j % every === 0).forEach(([c, r]) => {
      const p = blockPos(world, c, r);
      particles.burstDebris(p.clone().setY(p.y + 0.5), v.look.debris, 5);
    });
    tween(0.35, (k) => { v.k = 1 - k; lay(v); }, ease.lin).then(() => { v.k = 0; v.mesh.visible = false; if (v.planks) v.planks.visible = false; });
  }

  // The simulator's shot events: `e.ice` lists the ice this shot's pixel chipped ([{ slab, hp }]).
  const impact = (e, fx) => e.ice?.forEach(({ slab, hp }) => setHp(slab, hp, fx));
  // A hammer's strike (e.slab, e.hp): the wood's count, the planks it knocks off and the pieces that fly.
  const strike = (e, fx) => {
    const v = slabs[e.slab], [mc, mr] = middle(e.slab), at = blockPos(world, mc, mr).clone(), spread = 0.6 * Math.max(v.s.w, v.s.h);
    const off = e.hp > 0 ? v.order.slice(v.gone.size, missing(v, e.hp)) : v.order.filter((j) => !v.gone.has(j));
    off.forEach((j) => { v.gone.add(j); chips(plankAt(v, j, blockPos(world, ...v.tiles[j >> 1]), new THREE.Vector3()), 2, 0.8 * v.s.size, fx); });
    chips(at, e.hp > 0 ? 12 : 24, Math.min(spread, 1.4 * v.s.size), fx);
    lay(v);
    setHp(e.slab, e.hp, fx);
    if (e.hp > 0) fx.tween(0.25, (k, raw) => { v.k = 1 - 0.08 * Math.sin(Math.PI * raw); lay(v); }, fx.ease.lin);
  };
  // The middle of slab i, as a cell.
  const middle = (i) => [slabs[i].s.c + (slabs[i].s.w - 1) / 2, slabs[i].s.r + (slabs[i].s.h - 1) / 2];

  return { place, impact, strike, middle };
}
