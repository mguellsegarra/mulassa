// How a Tap run went, for analytics (docs/ops/analytics.md, «Run detail»): one walk of the judged chart once the run is
// over, never during it. Pure: it reads what judge.js left on the notes and on G.

// signed press error, ms (early is negative): the upper edges of the first 8 of 9 bins
const ERROR_EDGES = [-120, -80, -45, -15, 15, 45, 80, 120];
const errorBin = ms => { let i = 0; while (i < ERROR_EDGES.length && (ms > 0 ? ms > ERROR_EDGES[i] : ms >= ERROR_EDGES[i])) i++; return i; };
// [GUA, PA, GUAPA, MANTÉN, GLOBUS]
const noteType = n => (n.balloon ? 4 : n.big ? 2 : n.end ? 3 : n.input === 'L' ? 0 : 1);

export function runDetail(g, off, lat) {
  const { chart, next, errors } = g;
  if (!chart.length) return undefined;
  const phrases = chart.reduce((m, n) => Math.max(m, n.phrase + 1), 1), wide = Math.ceil(phrases / 64); // 64 bins at most
  const binOf = n => Math.max(0, Math.floor(n.phrase / wide));
  const pj = [], pm = [], tn = [0, 0, 0, 0, 0], tm = [0, 0, 0, 0, 0], dt = [0, 0, 0, 0, 0, 0, 0, 0, 0], offs = [];
  let at = binOf(chart[Math.min(next, chart.length - 1)]), br = 0, fm = -1, hitBefore = false;
  const count = (bin, type, kind) => {
    pj[bin] = (pj[bin] || 0) + 1;
    tn[type]++;
    if (kind === 'miss') {
      pm[bin] = (pm[bin] || 0) + 1;
      tm[type]++;
      if (fm < 0) fm = bin;
      if (hitBefore) br++;
    }
    hitBefore = kind !== 'miss';
  };
  for (const n of chart) {
    if (!n.hit) continue;
    const bin = binOf(n), type = noteType(n);
    at = Math.max(at, bin);
    count(bin, type, n.hit);
    if (n.tail) count(bin, type, n.tail); // a hold is two judgements
    if (!n.balloon && Number.isFinite(n.dt)) { // silent misses were never pressed
      const ms = Math.round(n.dt * 1000);
      dt[errorBin(ms)]++;
      if (n.hit !== 'miss') offs.push(ms);
    }
  }
  const upTo = list => Array.from({ length: at + 1 }, (_, i) => list[i] || 0);
  offs.sort((a, b) => a - b);
  const mid = offs.length >> 1;
  return { pb: 8 * wide, at, pj: upTo(pj), pm: upTo(pm), tn, tm,
    er: [errors.early, errors.late, errors.silent, errors.both, errors.hold, errors.move], br, fm, x2: !!g.gotDouble,
    off: Math.round(off), lat: Math.round(lat), dt, emin: Math.round(g.energyMin * 100),
    ...(offs.length && { dm: offs.length % 2 ? offs[mid] : Math.round((offs[mid - 1] + offs[mid]) / 2) }) };
}
