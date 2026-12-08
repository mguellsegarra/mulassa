// The dragon's tail (a snake body, bodies.js): one ribbon along the middle of its steps, as wide as they are, its corners
// quarter turns, so the drawn strip repeats with no seam anywhere; the pointed tip rides its far end and the nest sits at
// the den, where it is pushed back into. hazards.js builds it and says how many steps it still covers.
import * as THREE from 'three';
import { mechTex } from './hazardImg.js';

const mean = (step, k) => step.reduce((a, cell) => a + cell[k], 0) / step.length;

// The middle line of `steps` (each a row or column of cells across the tail), in cells: its samples { x, y, s } in order.
export function tailLine(steps) {
  const w = steps[0].length, mid = steps.map((s) => [mean(s, 0), mean(s, 1)]);
  const across = steps.map((s) => (s.every(([, r]) => r === s[0][1]) ? 1 : 0)); // the axis it travels: 1 down or up, 0 sideways
  const end = (i, j) => { // half a cell beyond step i, away from step j
    const k = across[i], p = [...mid[i]];
    p[k] += 0.5 * (Math.sign(mid[i][k] - mid[j][k]) || 1);
    return p;
  };
  const last = steps.length - 1, turns = [end(0, 1)];
  for (let i = 1; i <= last; i++) {
    if (across[i] === across[i - 1]) continue;
    const [v, h] = across[i] ? [mid[i], mid[i - 1]] : [mid[i - 1], mid[i]];
    turns.push([v[0], h[1]]);
  }
  turns.push(end(last, last - 1));
  const out = [];
  const add = (x, y) => {
    const prev = out[out.length - 1], d = prev ? Math.hypot(x - prev.x, y - prev.y) : 0;
    if (!prev || d > 1e-3) out.push({ x, y, s: prev ? prev.s + d : 0 });
  };
  const line = (a, b) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5));
    for (let i = 0; i <= n; i++) add(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n);
  };
  let from = turns[0];
  for (let i = 1; i < turns.length - 1; i++) {
    const p = turns[i], unit = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d, d]; };
    const a = unit(turns[i - 1], p), b = unit(p, turns[i + 1]);
    const R = Math.min(w / 2, a[2] * (i === 1 ? 1 : 0.5), b[2] * (i === turns.length - 2 ? 1 : 0.5));
    line(from, [p[0] - a[0] * R, p[1] - a[1] * R]);
    const cx = p[0] + (b[0] - a[0]) * R, cy = p[1] + (b[1] - a[1]) * R;
    for (let k = 1; k <= 14; k++) {
      const t = (k / 14) * (Math.PI / 2);
      add(cx - b[0] * R * Math.cos(t) + a[0] * R * Math.sin(t), cy - b[1] * R * Math.cos(t) + a[1] * R * Math.sin(t));
    }
    from = [p[0] + b[0] * R, p[1] + b[1] * R];
  }
  line(from, turns[turns.length - 1]);
  // how far along the line each step ends: where the tail reaches while it covers that many
  const reach = mid.map(([x, y]) => out.reduce((best, q) => (Math.hypot(q.x - x, q.y - y) < Math.hypot(best.x - x, best.y - y) ? q : best)).s + 0.5);
  reach[last] = out[out.length - 1].s;
  return { w, samples: out, reach };
}

// `deck` (blocks.js): where a flat drawing over the cells goes. Returns { w, group, len(n), draw(len, off), den }.
export function buildTail({ steps, deck, pitch }) {
  const { w, samples, reach } = tailLine(steps), group = new THREE.Group(), p = new THREE.Vector3();
  const body = mechTex('tail-body');
  body.wrapS = THREE.RepeatWrapping;
  const strip = (map) => {
    const geo = new THREE.BufferGeometry(), max = samples.length + 2, index = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 6), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(max * 4), 2));
    for (let i = 0; i < max - 1; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    mesh.renderOrder = -0.5; mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const trunk = strip(body), tip = strip(mechTex('tail-tip'));
  const nest = new THREE.Mesh(deck.geo(1.9 * w, (1.9 * w) / pitch), new THREE.MeshBasicMaterial({ map: mechTex('nest'), transparent: true, depthWrite: false, toneMapped: false }));
  nest.renderOrder = -0.4; group.add(nest);
  const at = (s) => { // the point s along the line
    const i = Math.max(1, samples.findIndex((q) => q.s >= s)), a = samples[i - 1], b = samples[i], k = (s - a.s) / (b.s - a.s || 1);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, s };
  };
  const den = at(Math.min(w / 2, reach[reach.length - 1]));
  // Lays the ribbon `mesh` from `from` to `to` along the line, u = (s - zero) / per.
  function lay(mesh, from, to, zero, per, off) {
    const pts = [at(from), ...samples.filter((q) => q.s > from && q.s < to), at(to)];
    const { position, uv } = mesh.geometry.attributes;
    pts.forEach((q, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = (-(b.y - a.y) / d) * (w / 2), ny = ((b.x - a.x) / d) * (w / 2);
      [-1, 1].forEach((side, j) => {
        const c = q.x + side * nx, r = q.y + side * ny;
        deck.at(c, r, 0.12, p); off?.(c, r, p);
        position.setXYZ(2 * i + j, p.x, p.y, p.z);
        uv.setXY(2 * i + j, (q.s - zero) / per, j);
      });
    });
    position.needsUpdate = uv.needsUpdate = true;
    mesh.geometry.setDrawRange(0, Math.max(0, pts.length - 1) * 6);
  }
  function draw(len, off) {
    group.visible = len > 0.01;
    if (!group.visible) return;
    const point = Math.min(w, len), start = len - point;
    trunk.visible = start > 0;
    if (trunk.visible) lay(trunk, 0, start, start, w, off);
    lay(tip, start, len, start, point, off);
    deck.at(den.x, den.y, 0.24, nest.position); off?.(den.x, den.y, nest.position);
  }
  return { w, group, len: (n) => (n > 0 ? reach[n - 1] : 0), draw, den };
}
