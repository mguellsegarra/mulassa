// Egg boxes (the rules are sim.js's: each egg is a big pixel of its own colour, the box only a look), drawn as a box of
// firecrackers seen from above (owner's pick, 8 Dec 2026): the wooden box over the box's cells, one compartment per egg,
// and in each the petard of its colour. hazards.js builds and places them.
import * as THREE from 'three';
import { mechImg, painted } from './hazardImg.js';

// Regions of the drawn crate (512 px, four compartments, 128 px a board cell): its frame, a stretch of each side and of
// each divider, and the compartment with the red petard.
const FRAME = 50, RUN = 170, DIV = 36, HOLE = 184, BACK = '#512d19', BACK_EDGE = '#381c11', S = 48;

// The box w × h cells with its `eggs` (each { c, r, w, h } inside it, in cells): `pitch` is a row's height in cells.
export const crateTex = (box, eggs, pitch) => painted(`crate ${box.w}x${box.h} ${eggs.map((e) => [e.c - box.c, e.r - box.r])}`, box.w * S, box.h * S * pitch, (x, W, H) => {
  const art = mechImg('crate'), k = S / 128, b = FRAME * k, d = DIV * k, end = art.width - FRAME;
  const put = (sx, sy, sw, sh, dx, dy, dw, dh) => x.drawImage(art, sx, sy, sw, sh, dx, dy, dw, dh);
  x.fillStyle = BACK_EDGE; x.fillRect(0, 0, W, H);
  x.fillStyle = BACK; x.fillRect(b + 3, b + 3, W - 2 * b - 6, H - 2 * b - 6);
  for (const e of eggs) {
    const ex = (e.c - box.c) * S, ey = (e.r - box.r) * S * pitch, ew = e.w * S, eh = e.h * S * pitch;
    if (e.c > box.c) put(256 - DIV / 2, 60, DIV, RUN, ex - d / 2, ey, d, eh);
    if (e.r > box.r) put(60, 256 - DIV / 2, RUN, DIV, ex, ey - d / 2, ew, d);
  }
  put(60, 0, RUN, FRAME, b, 0, W - 2 * b, b); put(60, end, RUN, FRAME, b, H - b, W - 2 * b, b);
  put(0, 60, FRAME, RUN, 0, b, b, H - 2 * b); put(end, 60, FRAME, RUN, W - b, b, b, H - 2 * b);
  for (const [sx, dx] of [[0, 0], [end, W - b]]) for (const [sy, dy] of [[0, 0], [art.height - FRAME, H - b]]) put(sx, sy, FRAME, FRAME, dx, dy, b, b);
});

// Damage: black cracks instead of a number. Each stage adds these branches (0–100 across the petard) to the ones before.
const CRACKS = [
  [[50, 40, 46, 50, 53, 56, 48, 66]],
  [[53, 56, 66, 52, 71, 58], [46, 50, 33, 46, 30, 38]],
  [[48, 66, 36, 68, 31, 74], [71, 58, 80, 56], [50, 40, 57, 36]],
  [[33, 46, 20, 55], [66, 52, 69, 42], [48, 66, 58, 74]],
];
export const crackStage = (hp, full) => Math.ceil((1 - hp / full) * CRACKS.length);

// The petard of colour `hex` at crack `stage` (0 whole … 4): the drawn red one, its red repainted and the crate's back cut away.
export const petardTex = (hex, stage) => painted(`petard ${hex} ${stage}`, HOLE, HOLE, (x) => {
  x.drawImage(mechImg('crate'), 56, 96, 180, 120, 4, 44, 180, 120); // the petard and its fuse alone
  const img = x.getImageData(0, 0, HOLE, HOLE), p = img.data, to = new THREE.Color(hex).convertLinearToSRGB();
  const backs = [[81, 45, 25], [56, 28, 17], [49, 30, 21], [49, 24, 14]];
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    if (backs.some(([br, bg, bb]) => Math.abs(r - br) + Math.abs(g - bg) + Math.abs(b - bb) < 26)) { p[i + 3] = 0; continue; }
    if (r < 90 || r < 1.7 * g || r < 1.45 * b) continue; // not the petard's red (its highlight is pink)
    const shade = Math.min(1.1, r / 218), shine = Math.max(0, g - 55) / 200;
    [to.r, to.g, to.b].forEach((v, j) => { p[i + j] = Math.min(255, 255 * (v * shade * (1 - shine) + shine)); });
  }
  x.putImageData(img, 0, 0);
  x.globalCompositeOperation = 'source-atop'; x.strokeStyle = '#1a1210'; x.lineWidth = 4; x.lineCap = 'round';
  x.scale(HOLE / 100, HOLE / 100); x.lineWidth = 2.2;
  CRACKS.slice(0, stage).flat().forEach((l) => {
    x.beginPath(); x.moveTo(l[0], l[1]);
    for (let i = 2; i < l.length; i += 2) x.lineTo(l[i], l[i + 1]);
    x.stroke();
  });
});
