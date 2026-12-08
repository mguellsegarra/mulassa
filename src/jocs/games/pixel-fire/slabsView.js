// The slabs lying over the pixels (slabs.js has the rules): a sheet of ice (translucent, a count of the pixels still to burn) or
// wood (planks, a count of the hammers still to come), drawn over their cells and gone, in a burst, when their count runs out.
// hazards.js builds them with the board and hands them the simulator's events.
import * as THREE from 'three';
import { mechTex, mechImg, painted } from './hazardImg.js';

// The drawn sheet cut to w × h cells, its rim and soft corners kept their size (nine pieces), the middle stretched.
const iceTex = (w, h, pitch) => painted(`ice ${w}x${h}`, w * 32, h * 32 * pitch, (x, W, H) => {
  const art = mechImg('ice'), a = 26, b = Math.min(32, W / 2, H / 2);
  const cuts = (size, edge) => [[0, edge], [edge, size - 2 * edge], [size - edge, edge]];
  const from = [cuts(art.width, a), cuts(art.height, a)], to = [cuts(W, b), cuts(H, b)];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) x.drawImage(art, from[0][i][0], from[1][j][0], from[0][i][1], from[1][j][1], to[0][i][0], to[1][j][0], to[0][i][1], to[1][j][1]);
});

const LOOK = { ice: { debris: '#aee9ff' }, wood: { debris: '#cd7f35' } };
const WOOD_CHIP = '#e9a455';

export function buildSlabs({ board, world, blockPos, deck, group, sight, countSprite }) {
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
  const slabs = board.fixed.slabs.map((s, i) => {
    const look = LOOK[s.kind], n = (s.w / s.size) * (s.h / s.size), tiles = [];
    for (let ty = 0; ty < s.h / s.size; ty++) for (let tx = 0; tx < s.w / s.size; tx++) tiles.push([s.c + tx * s.size + (s.size - 1) / 2, s.r + ty * s.size + (s.size - 1) / 2]);
    const label = countSprite();
    label.fit(s.w, s.h, String(board.slabs[i].hp).length, 0.5, 0.16 * Math.max(world.W, world.H)); // a huge slab's count stops growing
    label.draw(board.slabs[i].hp);
    group.add(label.sprite);
    const v = { s, look, tiles, label, k: 1, mc: s.c + (s.w - 1) / 2, mr: s.r + (s.h - 1) / 2 };
    if (s.kind === 'ice') { // one sheet over exactly the counted cells
      v.mesh = new THREE.Mesh(deck.geo(s.w, s.h), new THREE.MeshBasicMaterial({ map: iceTex(s.w, s.h, deck.pitch), transparent: true, depthWrite: false, toneMapped: false }));
      v.mesh.renderOrder = -0.5;
    } else { // two planks nailed on each tile, edge to edge; whole until the last hit (owner, 8 Dec 2026: cells peeking out took no shots)
      v.mesh = new THREE.InstancedMesh(deck.geo(s.size, s.size / 2), new THREE.MeshBasicMaterial({ map: mechTex('plank'), toneMapped: false }), 2 * n);
      v.mesh.frustumCulled = false;
      v.order = Array.from({ length: 2 * n }, (_, j) => j).sort((a, b) => ((a * 37 + 11) % 101) - ((b * 37 + 11) % 101)); // scattered
      v.gone = new Set(v.order.slice(0, missing(v, board.slabs[i].hp)));
    }
    group.add(v.mesh);
    return v;
  });
  // How many planks are off with `hp` hits left: none until it breaks, so no cell under the wood looks open.
  function missing(v, hp) { return hp > 0 ? 0 : v.order.length; }
  // The cell (a fraction) plank j lies centred on: two per tile, the far one first.
  const plankCell = (v, j) => { const [c, r] = v.tiles[j >> 1]; return [c, r + ((j % 2 ? 1 : -1) * v.s.size) / 4]; };
  // The plank's pieces thrown out from `at`, as sparks of the wood's colour (owner, 8 Dec 2026)
  const chips = (at, n, { particles }) => particles.burstColour(at.clone().setY(at.y + 0.6), WOOD_CHIP, n);
  // Lays out slab v at scale v.k (moved by off(c, r, pos) when it is given) and its count at the middle.
  function lay(v, off) {
    if (v.order) {
      for (let j = 0; j < v.order.length; j++) {
        const [c, r] = plankCell(v, j);
        deck.at(c, r, 0.14, tmpP); off?.(...v.tiles[j >> 1], tmpP);
        v.mesh.setMatrixAt(j, tmpM.compose(tmpP, tmpQ.identity(), tmpS.setScalar(v.gone.has(j) ? 0.001 : Math.max(0.001, v.k))));
      }
      v.mesh.instanceMatrix.needsUpdate = true;
    } else {
      deck.at(v.mc, v.mr, 0.14, v.mesh.position); off?.(v.mc, v.mr, v.mesh.position);
      v.mesh.scale.setScalar(Math.max(0.001, v.k));
    }
    blockPos(world, v.mc, v.mr, v.label.sprite.position); off?.(v.mc, v.mr, v.label.sprite.position);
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
      particles.burstColour(p.clone().setY(p.y + 0.5), v.look.debris, 5);
    });
    tween(0.35, (k) => { v.k = 1 - k; lay(v); }, ease.lin).then(() => { v.k = 0; v.mesh.visible = false; });
  }

  // The simulator's shot events: `e.ice` lists the ice this shot's pixel chipped ([{ slab, hp }]).
  const impact = (e, fx) => e.ice?.forEach(({ slab, hp }) => setHp(slab, hp, fx));
  // A hammer's strike (e.slab, e.hp): the wood's count, a shake and the pieces that fly; the last one takes every plank off.
  const strike = (e, fx) => {
    const v = slabs[e.slab], [mc, mr] = middle(e.slab), at = blockPos(world, mc, mr).clone();
    const off = e.hp > 0 ? v.order.slice(v.gone.size, missing(v, e.hp)) : v.order.filter((j) => !v.gone.has(j));
    off.forEach((j) => { v.gone.add(j); chips(blockPos(world, ...plankCell(v, j)), 2, fx); });
    chips(at, e.hp > 0 ? 12 : 24, fx);
    lay(v);
    setHp(e.slab, e.hp, fx);
    if (e.hp > 0) fx.tween(0.25, (k, raw) => { v.k = 1 - 0.08 * Math.sin(Math.PI * raw); lay(v); }, fx.ease.lin);
  };
  // The middle of slab i, as a cell.
  const middle = (i) => [slabs[i].mc, slabs[i].mr];

  return { place, impact, strike, middle };
}
