// Renders every view x anim x frame from the live rig, records each piece's transform, and per-piece layers.
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
const OUT = process.argv[2]; mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ headless: true, chromiumSandbox: true });
const p = await b.newPage();
p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://192.168.1.232:5233/tools/dev/diable-sprites/layers.html');
const res = await p.evaluate(async () => {
  const base = new URL('/tools/dev/diable-sprites/', location.href);
  const { loadRig, drawDiable, VIEWS, GROUND } = await import(base + 'src/rig.js');
  const { ANIMS, ANIM_ORDER, poseAt } = await import(base + 'src/anim.js');
  const rig = await loadRig(base);
  const W = 800, H = 1000, FX = 400, FY = 880;
  const out = [];
  for (const v of VIEWS) {
    const names = new Map(Object.entries(rig.views[v].pieces).map(([n, q]) => [q.img, n])); names.set(rig.maca.img, 'maca');
    for (const a of ANIM_ORDER) for (let k = 0; k < ANIMS[a].n; k++) {
      const cv = new OffscreenCanvas(W, H), g = cv.getContext('2d');
      const layers = {}, mats = [];
      const prox = new Proxy(g, {
        get(t, key) {
          const val = t[key];
          if (key === 'drawImage') return (...args) => {
            const n = names.get(args[0]) || '?', m = t.getTransform();
            mats.push({ n, m: [m.a, m.b, m.c, m.d, m.e, m.f], r: args.slice(1) });
            const L = layers[n] ??= new OffscreenCanvas(W, H), lg = L.getContext('2d');
            lg.setTransform(m); lg.imageSmoothingQuality = 'high'; lg.drawImage(...args);
            return t.drawImage(...args);
          };
          return typeof val === 'function' ? val.bind(t) : val;
        },
        set(t, key, val) { t[key] = val; return true; },
      });
      const pose = poseAt(a, k);
      const r = drawDiable(prox, rig, v, pose, 1, FX, FY);
      const toURL = async (c) => { const bl = await c.convertToBlob({ type: 'image/png' }); const buf = await bl.arrayBuffer(); let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
      const lay = {}; for (const [n, c] of Object.entries(layers)) lay[n] = await toURL(c);
      out.push({ v, a, k, pose, tip: r.tip, soles: r.soles, mats, png: await toURL(cv), layers: lay });
    }
  }
  return { out, FX, FY, GROUND, grip: Object.fromEntries(VIEWS.map(v => [v, rig.views[v].grip])), pieces: Object.fromEntries(VIEWS.map(v => [v, Object.fromEntries(Object.entries(rig.views[v].pieces).map(([n, q]) => [n, { x: q.x, y: q.y, w: q.w, h: q.h, pivot: q.pivot, end: q.end }]))])), maca: { foot: rig.maca.foot, tip: rig.maca.tip, w: rig.maca.w, h: rig.maca.h } };
});
const meta = { FX: res.FX, FY: res.FY, GROUND: res.GROUND, grip: res.grip, pieces: res.pieces, maca: res.maca, frames: [] };
for (const f of res.out) {
  const id = `${f.v}_${f.a}_${String(f.k).padStart(2, '0')}`;
  writeFileSync(`${OUT}/${id}.png`, Buffer.from(f.png, 'base64'));
  mkdirSync(`${OUT}/layers/${id}`, { recursive: true });
  for (const [n, d] of Object.entries(f.layers)) writeFileSync(`${OUT}/layers/${id}/${n}.png`, Buffer.from(d, 'base64'));
  meta.frames.push({ id, v: f.v, a: f.a, k: f.k, pose: f.pose, tip: f.tip, soles: f.soles, mats: f.mats });
}
writeFileSync(`${OUT}/meta.json`, JSON.stringify(meta));
console.log('frames', res.out.length);
await b.close();
