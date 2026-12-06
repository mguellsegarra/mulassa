// Paving (rotllana belt, waiting slots), ammo labels and diable actor meshes for Mulassa Pixel Fire.
import * as THREE from 'three';
import { PALETTE } from './levels.js';

const RIBBON_PROFILE = [[-0.5, 0], [-0.5, 1], [0.5, 1], [0.5, 0]];

export function createPaving({ terra, sinE, row, night, makeSprite }) {
  const pawnMats = {};
  const pawnMat = (hex) => (pawnMats[hex] ||= new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6 }));
  const pawnGeo = {
    base: new THREE.CylinderGeometry(0.42, 0.5, 0.9, 24).translate(0, 0.45, 0),
    head: new THREE.SphereGeometry(0.34, 24, 16).translate(0, 1.15, 0),
  };

  function makeDiable(colorKey) {
    const g = new THREE.Group(), body = new THREE.Group(), m = pawnMat(PALETTE[colorKey]);
    const sp = makeSprite?.(1.5, PALETTE[colorKey]);
    if (!sp) body.add(new THREE.Mesh(pawnGeo.base, m), new THREE.Mesh(pawnGeo.head, m));
    const arm = new THREE.Object3D(), tip = new THREE.Object3D(), legL = new THREE.Object3D(), legR = new THREE.Object3D();
    arm.position.set(0.35, 0.9, 0); tip.position.set(0, 0.6, 0.3); arm.add(tip);
    body.add(arm, legL, legR);
    g.add(body);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.7, 1.1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.y = 0.8;
    g.add(hit);
    return { g, body, arm, tip: sp?.tip ?? tip, legL, legR, hit, sp };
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

  let trackTexCache;
  function trackTex() {
    if (trackTexCache) return trackTexCache;
    const W = 1024, H = 256, kerb = 34, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = terra.mortar; x.fillRect(0, 0, W, H);
    let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const stone = (sx, sy, sw, sh, f) => {
      x.fillStyle = '#' + new THREE.Color(terra.band).multiplyScalar(f * (0.9 + rnd() * 0.2)).getHexString();
      x.beginPath(); x.roundRect(sx + 2, sy + 2, sw - 4, sh - 4, Math.min(sw, sh) * 0.25); x.fill();
    };
    for (let k = 0; k < 6; k++) { stone(k * (W / 6), 0, W / 6, kerb, 1.12); stone(k * (W / 6), H - kerb, W / 6, kerb, 1.12); }
    const rows = 3, rowH = (H - 2 * kerb) / rows, sw = W / 12;
    for (let r = 0; r < rows; r++) for (let k = -1; k < 13; k++) stone(k * sw + (r % 2) * sw / 2, kerb + r * rowH, sw, rowH, 0.5);
    x.strokeStyle = '#ffffff24'; x.lineWidth = 16; x.lineCap = x.lineJoin = 'round';
    x.beginPath(); x.moveTo(486, 96); x.lineTo(530, 128); x.lineTo(486, 160); x.stroke();
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return (trackTexCache = t);
  }

  let rampTexCache;
  function rampTex() {
    if (rampTexCache) return rampTexCache;
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#e9e4dc';
    for (let k = 0; k < 8; k++) x.fillRect(0, k * 16 + 4, 64, 8);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return (rampTexCache = t);
  }

  function rotllanaMesh(world, bw, at, map) {
    const { sc } = world, rr = roundRect(at), h = 0.03 * sc, n = Math.max(64, Math.round(rr.per / (0.15 * sc)));
    const rows = 2, repeats = Math.max(1, Math.round(rr.per / (bw * 4)));
    const P = RIBBON_PROFILE.length, pos = [], uv = [], idx = [];
    const along = [0];
    for (let k = 1; k < P; k++) along.push(along[k - 1] + Math.hypot((RIBBON_PROFILE[k][0] - RIBBON_PROFILE[k - 1][0]) * bw, (RIBBON_PROFILE[k][1] - RIBBON_PROFILE[k - 1][1]) * h));
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * rr.per, [x, z] = rr.at(u), [xa, za] = rr.at(u - 0.01), [xb, zb] = rr.at(u + 0.01);
      const tl = Math.hypot(xb - xa, (zb - za) * sinE), nx = (-(zb - za) * sinE) / tl, nz = (xb - xa) / tl;
      RIBBON_PROFILE.forEach(([o, y], k) => {
        pos.push(x + nx * o * bw, -0.12 + y * h, z + nz * o * bw * row);
        uv.push((i / n) * repeats, along[k] / along[P - 1]);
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
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({
      map: map || ribbonTex(rows), color: night ? '#d6a57c' : '#ffffff', roughness: 0.85, side: THREE.DoubleSide, alphaTest: 0.5,
    }));
  }

  return { pawnMat, makeDiable, makeLabel, roundRect, trackTex, rampTex, rotllanaMesh };
}
