// Paving (rotllana belt, waiting slots), ammo labels and diable actor meshes for Mulassa Pixel Fire.
import * as THREE from 'three';
import { REF } from './stage.js';
import { beltAt } from './track.js';

const RIBBON_PROFILE = [[-0.5, 0], [-0.5, 1], [0.5, 1], [0.5, 0]];
export const STONE_W = 188 / 768; // the belt's width, of world.track

export function createPaving({ terra, sinE, row, makeSprite }) {

  function makeDiable(hex) {
    // body carries no mesh: the tweens move it and the sprite follows its scale
    const g = new THREE.Group(), body = new THREE.Group(), sp = makeSprite(1.5, hex);
    g.add(body);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.7, 1.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.scale.setScalar(REF.unit / REF.diable); // the tap target keeps its size, however small the diable
    hit.position.y = 0.8 * hit.scale.y;
    g.add(hit);
    return { g, body, tip: sp.tip, hit, sp };
  }

  function makeLabel() {
    const canvas = document.createElement('canvas');
    canvas.width = 160; canvas.height = 80;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, toneMapped: false }));
    sprite.scale.set(1, 0.5, 1);
    sprite.position.y = 0.95;
    sprite.renderOrder = 10;
    let last = [''];
    const draw = (n, dim) => {
      last = [n, dim];
      const c = canvas.getContext('2d');
      c.clearRect(0, 0, 160, 80);
      c.globalAlpha = dim ? 0.45 : 1;
      c.font = "800 62px 'Baloo 2', system-ui, sans-serif";
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.lineWidth = 12; c.strokeStyle = '#1a1210'; c.strokeText(n, 80, 44);
      c.fillStyle = '#ffffff'; c.fillText(n, 80, 44);
      tex.needsUpdate = true;
    };
    return { sprite, draw, redraw: () => draw(...last) };
  }

  function roundRect({ cx, cz, hx, hz, R }) {
    const sx = 2 * (hx - R), sz = 2 * (hz - R), arc = (Math.PI / 2) * R;
    const per = 2 * sx + 2 * sz + 4 * arc;
    const at = (u) => {
      u = ((u % per) + per) % per;
      const legs = [[sx, 0], [arc, 1], [sz, 2], [arc, 3], [sx, 4], [arc, 5], [sz, 6], [arc, 7]];
      for (const [len, k] of legs) {
        if (u > len) { u -= len; continue; }
        const t = u / len;
        if (k === 0) return [cx - hx + R + u, (cz + hz) * row, k, t];
        if (k === 2) return [cx + hx, (cz + hz - R - u) * row, k, t];
        if (k === 4) return [cx + hx - R - u, (cz - hz) * row, k, t];
        if (k === 6) return [cx - hx, (cz - hz + R + u) * row, k, t];
        const [ox, oz, a0] = [[hx - R, hz - R, Math.PI / 2], [hx - R, -(hz - R), 0], [-(hx - R), -(hz - R), -Math.PI / 2], [-(hx - R), hz - R, Math.PI]][(k - 1) / 2];
        const a = a0 - t * (Math.PI / 2);
        return [cx + ox + R * Math.cos(a), (cz + oz + R * Math.sin(a)) * row, k, t];
      }
      return [cx - hx + R, (cz + hz) * row, 0, 0];
    };
    return { per, at };
  }

  const ribbonTexCache = {};
  function ribbonTex(rows) {
    if (ribbonTexCache[rows]) return ribbonTexCache[rows];
    const W = 1024, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = terra.mortar; x.fillRect(0, 0, W, H);
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const stone = (sx, sy, sw, sh, base) => {
      const t = 0.85 + rnd() * 0.25, col = new THREE.Color(base).multiplyScalar(t);
      x.fillStyle = '#' + col.getHexString();
      x.beginPath(); x.roundRect(sx + 3, sy + 3, sw - 6, sh - 6, Math.min(sw, sh) * 0.28); x.fill();
      x.fillStyle = '#ffffff22'; x.beginPath(); x.roundRect(sx + 5, sy + 5, sw - 12, (sh - 6) * 0.35, 6); x.fill();
    };
    const rowH = H / rows, sw = W / 6;
    for (let r = 0; r < rows; r++) for (let k = -1; k < 7; k++) stone(k * sw + (r % 2) * sw / 2, r * rowH, sw, rowH, terra.band);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (ribbonTexCache[rows] = t);
  }

  // the belt: a single file of the little cobbles, each the size of one of the old three-row band's (a third of world.track
  // long, STONE_W of it wide); STONES shades of them in a strip
  const STONES = 12;
  let trackTexCache;
  function trackTex() {
    if (trackTexCache) return trackTexCache;
    const W = 1024, H = 63, sw = W / STONES, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = terra.mortar; x.fillRect(0, 0, W, H);
    let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < STONES; k++) {
      x.fillStyle = '#' + new THREE.Color(terra.band).multiplyScalar(0.5 * (0.9 + rnd() * 0.2)).getHexString();
      x.beginPath(); x.roundRect(k * sw + 2, 2, sw - 4, H - 4, (H - 4) * 0.27); x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (trackTexCache = t);
  }

  // a paved band swept along the closed line `at(u)`, 0 ≤ u ≤ per; `repeats`: the texture's times round, from its length
  function ribbon({ sc }, at, per, bw, map, repeats, color = '#d6a57c') {
    const h = 0.03 * sc, n = Math.max(64, Math.round(per / (0.15 * sc)));
    const P = RIBBON_PROFILE.length, pos = [], uv = [], idx = [];
    const along = [0];
    for (let k = 1; k < P; k++) along.push(along[k - 1] + Math.hypot((RIBBON_PROFILE[k][0] - RIBBON_PROFILE[k - 1][0]) * bw, (RIBBON_PROFILE[k][1] - RIBBON_PROFILE[k - 1][1]) * h));
    // distances as seen on screen, so the stones keep one length where the line bends
    const run = [0];
    for (let i = 1; i <= n; i++) {
      const [xa, za] = at(((i - 1) / n) * per), [xb, zb] = at((i / n) * per);
      run.push(run[i - 1] + Math.hypot(xb - xa, (zb - za) * sinE));
    }
    const times = repeats(run[n]);
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * per, [x, z] = at(u), [xa, za] = at(u - 0.01), [xb, zb] = at(u + 0.01);
      const tl = Math.hypot(xb - xa, (zb - za) * sinE), nx = (-(zb - za) * sinE) / tl, nz = (xb - xa) / tl;
      RIBBON_PROFILE.forEach(([o, y], k) => {
        pos.push(x + nx * o * bw, -0.12 + y * h, z + nz * o * bw * row);
        uv.push((run[i] / run[n]) * times, along[k] / along[P - 1]);
      });
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < P - 1; k++) {
      const a = i * P + k, b = a + P;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, color, roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.5 }));
  }

  // lighter than the square's setts and its dark gutter (night.js), so the path reads at a glance
  const BELT_TINT = new THREE.Color('#e8b98a').multiplyScalar(1.7);

  // the rotllana lies along the line her feet follow (track.js), whole stones round the loop
  const beltMesh = (world) => ribbon(world, (u) => { const p = beltAt(world, u); return [p.x, p.z]; }, world.rr.per,
    STONE_W * world.track, trackTex(), (len) => Math.round(len / (world.track / 3)) / STONES, BELT_TINT);

  function rotllanaMesh(world, bw, at) {
    const rr = roundRect(at);
    return ribbon(world, rr.at, rr.per, bw, ribbonTex(2), () => Math.max(1, Math.round(rr.per / (bw * 4))));
  }

  return { makeDiable, makeLabel, roundRect, beltMesh, rotllanaMesh };
}
