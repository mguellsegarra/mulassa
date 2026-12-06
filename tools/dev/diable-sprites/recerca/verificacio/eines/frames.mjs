// node frames.mjs <outdir> <playwright dir> [server] [views] [anims]
// Renders every view x anim x frame from the live rig at scale 1 (sheet px), plus a layer per checked piece (the rig drawn
// with only that piece in its order), and writes meta.json with the pose, the joints, the soles and the carretilla's mouth.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [OUT, pw, server = 'http://192.168.1.232:5233', views = '', anims = ''] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(join(pw, 'index.mjs')).href);
mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ headless: true, chromiumSandbox: true });
const p = await b.newPage();
p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto(server + '/tools/dev/diable-sprites/layers.html');
const res = await p.evaluate(async ([views, anims]) => {
  const base = new URL('/tools/dev/diable-sprites/', location.href);
  const { loadRig, drawDiable, VIEWS, GROUND } = await import(base + 'src/rig.js');
  const { ANIMS, ANIM_ORDER, poseAt } = await import(base + 'src/anim.js');
  const rig = await loadRig(base);
  const W = 800, H = 1000, FX = 400, FY = 880, LAYERS = ['head', 'foot_a', 'foot_b', 'leg_a', 'leg_b', 'maca', 'fist', 'hand', 'arm_free', 'sleeve_hold', 'torso'];
  const png = async (c) => { const bl = await c.convertToBlob({ type: 'image/png' }); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const out = [];
  for (const v of VIEWS) {
    if (views && !views.split(',').includes(v)) continue;
    const V = rig.views[v], order = V.order;
    for (const a of ANIM_ORDER) {
      if (anims && !anims.split(',').includes(a)) continue;
      for (let k = 0; k < ANIMS[a].n; k++) {
        const pose = poseAt(a, v, k), cv = new OffscreenCanvas(W, H);
        const r = drawDiable(cv.getContext('2d'), rig, v, pose, 1, FX, FY);
        const layers = {};
        for (const n of LAYERS) {
          V.order = [n]; const c = new OffscreenCanvas(W, H); drawDiable(c.getContext('2d'), rig, v, pose, 1, FX, FY); layers[n] = await png(c);
        }
        V.order = order;
        out.push({ v, a, k, pose, r, png: await png(cv), layers });
      }
    }
  }
  return { out, FX, FY, GROUND };
}, [views, anims]);
const meta = { FX: res.FX, FY: res.FY, GROUND: res.GROUND, frames: [] };
for (const f of res.out) {
  const id = `${f.v}_${f.a}_${String(f.k).padStart(2, '0')}`;
  writeFileSync(`${OUT}/${id}.png`, Buffer.from(f.png, 'base64'));
  mkdirSync(`${OUT}/layers/${id}`, { recursive: true });
  for (const [n, d] of Object.entries(f.layers)) writeFileSync(`${OUT}/layers/${id}/${n}.png`, Buffer.from(d, 'base64'));
  meta.frames.push({ id, v: f.v, a: f.a, k: f.k, pose: f.pose, tip: f.r.tip, soles: f.r.soles, joints: f.r.joints });
}
writeFileSync(`${OUT}/meta.json`, JSON.stringify(meta));
console.log('frames', res.out.length);
await b.close();
