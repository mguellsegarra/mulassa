// Pure-voxel head, comic face, Gothic belfry crown, spire, iron bell cage and weathervane of the Gegant del Campanar.

function campanarArch(v, C, cx, cy, half, dir, archW, archH, tall = false) {
  const isZ = Math.abs(dir.z) > 0, s = isZ ? dir.z : dir.x;
  const put = (u, y, w, h, proud, col) => {
    const t = proud + 0.006, mid = half + (proud - 0.006) / 2;
    if (isZ) v.box(cx + u, y, s * mid, w, h, t, col, 0);
    else v.box(s * mid, y, cx + u, t, h, w, col, 0);
  };
  if (tall) put(0, cy - 0.54, archW * 0.72, 0.54, 0.011, C.archDark);
  // Non-overlapping Gothic arch frame (zero coplanar faces)
  put(0, cy, archW, 0.02, 0.014, C.stoneDark);
  for (const k of [-1, 1]) put(k * (archW / 2 - 0.01), cy + 0.02, 0.02, archH * 0.64, 0.014, C.stoneDark);
  put(0, cy + 0.02 + archH * 0.64, archW * 0.74, 0.024, 0.014, C.stoneDark);
  put(0, cy + 0.044 + archH * 0.64, archW * 0.42, 0.024, 0.014, C.stoneDark);
  // Non-overlapping quatrefoil cross (vertical bar + left/right wings)
  const rY = cy + archH * 0.34, q = Math.min(archW, archH) * 0.22;
  put(0, rY - q * 1.05, q, q * 2.1, 0.020, C.iron);
  for (const k of [-1, 1]) put(k * q * 0.775, rY - q * 0.5, q * 0.55, q, 0.020, C.iron);
}

export function addCampanarHeadAndCrown(v, P, C, yHead0, yCrown0) {
  const hw = P.headW, hh = P.headH, crW = hw + 0.04, crH = P.crownH;
  // Back & sides of head end cleanly at yCrown0; stone base band protrudes cleanly past back & sides
  v.box(0, yHead0 - 0.01, -hw * 0.08, crW, hh + 0.01, hw * 0.84, C.cream, 0);
  v.box(0, yHead0 + 0.025, -hw * 0.12, crW + 0.018, 0.095, hw * 0.80, C.stone, 0);
  // Front voxel face slab + clean blocky chin & ears (no coplanar overlaps)
  const faceZ = hw * 0.50;
  v.box(0, yHead0, hw * 0.22, hw * 0.94, hh - 0.005, hw * 0.56, C.skin, 0);
  v.box(0, yHead0 + 0.02, faceZ + 0.018, hw * 0.34, 0.085, 0.036, C.skin, 0);
  v.box(0, yHead0, faceZ + 0.010, hw * 0.38, 0.020, 0.020, C.skinShade, 0);
  for (const s of [-1, 1]) {
    v.box(s * (hw / 2 + 0.048), yHead0 + hh * 0.44, 0.04, 0.11, 0.18, 0.09, C.skin, 0);
    v.box(s * (hw / 2 + 0.062), yHead0 + hh * 0.48, 0.092, 0.052, 0.085, 0.016, C.skinShade, 0);
  }
  // Clean sculpted voxel giant nose: proud bridge + rounded tip + warm underside shadow
  const noseY = yHead0 + hh * 0.34;
  v.box(0, noseY + 0.090, faceZ + 0.042, 0.074, 0.170, 0.092, C.skin, 0);
  v.box(0, noseY + 0.025, faceZ + 0.068, 0.116, 0.085, 0.144, C.skinNose, 0);
  v.box(0, noseY, faceZ + 0.054, 0.104, 0.025, 0.116, C.skinShade, 0);
  // Closed cheerful voxel smile (non-overlapping segments)
  const my = yHead0 + hh * 0.18;
  v.box(0, my, faceZ + 0.016, 0.18, 0.028, 0.024, C.mouth, 0);
  for (const s of [-1, 1]) {
    v.box(s * 0.115, my + 0.018, faceZ + 0.016, 0.050, 0.026, 0.024, C.mouth, 0);
    v.box(s * 0.155, my + 0.036, faceZ + 0.016, 0.032, 0.024, 0.024, C.mouth, 0);
  }
  // Thick black voxel arched eyebrows hugging the crown (non-overlapping segments)
  const ey = yHead0 + hh * 0.67;
  for (const s of [-1, 1]) {
    const ex = s * hw * 0.21, k = s > 0 ? 1.08 : 1;
    const ew = 0.128 * P.eyeK * k, eh = 0.114 * P.eyeK * k;
    const by = ey + eh / 2 + (s > 0 ? 0.020 : 0.012);
    const inW = ew * 0.66, outW = ew * 0.44;
    v.box(ex - s * 0.022, by + 0.014, faceZ + 0.024, inW, 0.040, 0.030, C.brow, 0);
    v.box(ex - s * 0.022 + s * (inW + outW) / 2, by - 0.008, faceZ + 0.024, outW, 0.036, 0.030, C.brow, 0);
  }

  // Pure-voxel Gothic crown + non-overlapping stepped stone gables
  v.box(0, yCrown0, 0, crW, crH, crW, C.cream, 0);
  for (let i = 0; i < 3; i++) {
    const u = (i - 1) * (crW * 0.30), ty = yCrown0 + crH;
    for (const s of [-1, 1]) {
      v.box(u, ty, s * (crW / 2 - 0.02), 0.12, 0.056, 0.055, C.cream, 0);
      v.box(u, ty + 0.056, s * (crW / 2 - 0.02), 0.064, 0.044, 0.055, C.cream, 0);
      v.box(u, ty - 0.104, s * (crW / 2 + 0.010), 0.11, 0.044, 0.020, C.stone, 0);
      v.box(u, ty - 0.060, s * (crW / 2 + 0.010), 0.058, 0.040, 0.020, C.stone, 0);
      v.box(s * (crW / 2 - 0.02), ty, u, 0.055, 0.056, 0.12, C.cream, 0);
      v.box(s * (crW / 2 - 0.02), ty + 0.056, u, 0.055, 0.044, 0.064, C.cream, 0);
      v.box(s * (crW / 2 + 0.010), ty - 0.104, u, 0.020, 0.044, 0.11, C.stone, 0);
      v.box(s * (crW / 2 + 0.010), ty - 0.060, u, 0.020, 0.040, 0.058, C.stone, 0);
    }
  }
  const archW = crW * 0.28, archH = crH * 0.56, rY0 = yCrown0 + 0.04;
  for (const dir of [{ x: 0, z: 1 }, { x: 0, z: -1 }, { x: 1, z: 0 }, { x: -1, z: 0 }]) {
    const tall = dir.z !== 1;
    for (const k of [-1, 0, 1]) campanarArch(v, C, k * crW * 0.31, rY0, crW / 2, dir, archW, archH, tall);
  }
  // Stepped concave voxel spire + lantern
  const ySpire0 = yCrown0 + crH;
  for (let i = 0; i < 4; i++) {
    const t = i / 4, sw = crW * (0.84 - 0.54 * Math.sqrt(t)), sh = (P.spireH * 0.66) / 4;
    v.box(0, ySpire0 + i * sh, 0, sw, sh + 0.008, sw, i % 2 ? C.creamShade : C.cream, 0);
  }
  const yLantern = ySpire0 + P.spireH * 0.65, lanW = crW * 0.32, lanH = P.spireH * 0.36;
  v.box(0, yLantern, 0, lanW, lanH, lanW, C.cream, 0);
  // Slender iron bell cage + anchored gold bell + diamond + tall thin lightning rod
  const yCage0 = yLantern + lanH, cageW = lanW * 0.78, cageH = P.cageH * 0.42;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) v.box(sx * cageW * 0.42, yCage0 - 0.01, sz * cageW * 0.42, 0.018, cageH + 0.01, 0.018, C.iron, 0);
  }
  v.box(0, yCage0 + cageH, 0, cageW * 0.86, 0.022, cageW * 0.86, C.iron, 0);
  v.box(0, yCage0 + cageH - 0.035, 0, 0.018, 0.04, 0.018, C.iron, 0);
  v.box(0, yCage0 + 0.02, 0, cageW * 0.40, cageH - 0.035, cageW * 0.40, C.gold, 0);
  v.box(0, yCage0 + 0.015, 0, cageW * 0.50, 0.025, cageW * 0.50, C.gold, 0);
  const yDia = yCage0 + cageH + 0.02;
  v.box(0, yDia, 0, 0.024, 0.12, 0.024, C.iron, 0);
  v.box(0, yDia + 0.03, 0, 0.085, 0.06, 0.032, C.iron, 0);
  v.box(0, yDia + 0.09, 0, 0.014, P.cageH * 0.85, 0.014, C.iron, 0);
  return { ey, yDia };
}
