// Mulassa Pixel Fire — the powder stores (pipes.js has the rules): their boxes over the pockets and the pixels they put back
// flying into the holes. hazards.js builds them with the board and hands them the simulator's events.
import * as THREE from 'three';
import { emberMat, emberGeo } from './hazardArt.js';
import { mechTex, painted } from './hazardImg.js';

export function buildPipes({ board, world, pal, blockPos, drawShadow, blockShape, blockMat, hullBack, sight, index, edge, deck, flat, deckOff, group, countSprite }) {
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
  // Pixel pipes (pipes.js, a powder store): a box of powder filling the pocket, the powder the colour of the next pixel, and
  // what is left in stock. A pixel it puts back appears in the cell that was burnt, from a mesh kept for its colour.
  // The four drawn powders; any other colour repaints the yellow one's.
  const DRAWN = { '#2a1d18': 'black', '#ff7a1a': 'orange', '#c8261c': 'red', '#ffd43b': 'yellow' };
  const powder = (hex) => (DRAWN[hex] ? mechTex(`powder-${DRAWN[hex]}`) : painted(`powder ${hex}`, 192, 192, (x) => {
    x.drawImage(mechTex('powder-yellow').image, 0, 0, 192, 192);
    const img = x.getImageData(36, 36, 120, 120), p = img.data, to = tintC.set(hex).convertLinearToSRGB();
    for (let i = 0; i < p.length; i += 4) { const k = p[i] / 255; p[i] = 255 * to.r * k; p[i + 1] = 255 * to.g * k; p[i + 2] = 255 * to.b * k; }
    x.putImageData(img, 36, 36);
  }));
  const tintC = new THREE.Color(), stock = (p) => p.queue.reduce((n, q) => n + q.count, 0);
  const pipes = board.pipes.map((p, i) => {
    const cells = board.fixed.pipes[i], cs = cells.map(([c]) => c), rs = cells.map(([, r]) => r);
    const w = Math.max(...cs) - Math.min(...cs) + 1, h = Math.max(...rs) - Math.min(...rs) + 1, g = new THREE.Group(), label = countSprite();
    const body = flat(powder(pal[p.queue[0]?.color] ?? '#2a1d18'), w, h);
    body.position.copy(deckOff(0.1));
    label.fit(w, h, String(stock(p)).length, 0.42);
    label.sprite.position.copy(deckOff(0.2)).addScaledVector(sight, 1.2);
    g.add(body, label.sprite); group.add(g);
    return { g, label, body, cx: p.cx, cy: p.cy };
  });
  const showPipe = (v, p) => {
    const any = p.queue.length > 0;
    v.label.draw(stock(p)); v.label.sprite.visible = any;
    if (any) v.body.material.map = powder(pal[p.queue[0].color]);
  };
  pipes.forEach((v, i) => showPipe(v, board.pipes[i]));
  // one mesh per colour a pipe will put out, with room for all of that colour's stock
  const spare = {};
  board.pipes.forEach((p) => p.queue.forEach((q) => { spare[q.color] = (spare[q.color] || 0) + q.count; }));
  for (const ch in spare) {
    const m = new THREE.InstancedMesh(blockShape(0), blockMat(pal[ch]), spare[ch]); m.count = 0; m.frustumCulled = false;
    spare[ch] = m; group.add(m);
  }
  // A pixel a pipe put back (f: { c, r, color, pipe } from sim.js): it flies out of the pipe and lands in the cell that was burnt.
  async function putBack(f, { tween, ease, particles }) {
    const v = pipes[f.pipe], from = blockPos(world, v.cx, v.cy).clone().setY(v.g.position.y + 0.6), to = blockPos(world, f.c, f.r), cell = f.r * board.W + f.c;
    showPipe(v, board.pipes[f.pipe]);
    await tween(0.28, () => {});
    if (board.cells[f.r][f.c] !== f.color) return; // burnt again before it landed
    const m = spare[f.color], idx = m.count++, e = edge.count++, ball = new THREE.Mesh(emberGeo, emberMat);
    group.add(ball);
    await tween(0.3, (k, raw) => { ball.position.lerpVectors(from, to, k).y += Math.sin(Math.PI * raw) * 1.2; ball.scale.setScalar(2.2 * (1 - 0.5 * k)); }, ease.lin);
    group.remove(ball);
    index[cell] = [m, idx, e];
    m.setColorAt(idx, tintC.setScalar(0.93 + 0.07 * Math.random()));
    tintC.set(pal[f.color]).multiplyScalar(0.06); if (tintC.r > tintC.g) tintC.g *= 0.4;
    edge.setColorAt(e, tintC); edge.instanceColor.needsUpdate = true;
    particles.burstSparks(to.clone().setY(to.y + 0.4), 10, 3);
    await tween(0.18, (k) => {
      tmpS.setScalar(Math.max(0.01, k)); tmpM.compose(blockPos(world, f.c, f.r, tmpP), tmpQ.identity(), tmpS);
      m.setMatrixAt(idx, tmpM); edge.setMatrixAt(e, tmpM.setPosition(tmpP.add(hullBack)));
      m.instanceMatrix.needsUpdate = edge.instanceMatrix.needsUpdate = true;
    }, ease.back);
    drawShadow(board, world);
  }
  const place = (offset) => {
    pipes.forEach((v) => { offset(v.cx, v.cy, blockPos(world, v.cx, v.cy, tmpP)); v.g.position.copy(tmpP); });
    for (const ch in spare) spare[ch].instanceMatrix.needsUpdate = true;
  };

  return { place, putBack };
}
