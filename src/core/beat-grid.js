// Song seconds <-> fractional beat on a beat grid (song-drac.json `beats`: the time of every whole beat; the tempo
// changes between them). Linear inside each beat, like tools/music/build_drac.py's sec(); before the first and after the
// last beat the first / last beat's length carries on (the lead-in, the settle after the final hit).
export function timeAtBeat(B, beat) {
  const k = Math.min(Math.max(Math.floor(beat), 0), B.length - 2);
  return B[k] + (beat - k) * (B[k + 1] - B[k]);
}
// The same clock without its corners: a monotone cubic through every beat, so a path read on it keeps its speed where the
// tempo changes (linear, a step from 120 to 170 BPM threw her 40% faster in one frame). Still exact on each beat.
export function smoothBeatAtTime(B, t) {
  const n = B.length - 1, b = beatAtTime(B, t), k = Math.floor(b);
  if (k < 0 || k >= n) return b;
  const rate = i => 1 / (B[i + 1] - B[i]), here = rate(k), h = 1 / here, u = b - k;
  const a = k > 0 ? 2 * rate(k - 1) * here / (rate(k - 1) + here) : here, c = k < n - 1 ? 2 * rate(k + 1) * here / (rate(k + 1) + here) : here;
  return k + u * u * (3 - 2 * u) + h * u * (1 - u) * (a * (1 - u) - c * u);
}
export function beatAtTime(B, t) {
  let lo = 0, hi = B.length - 2; // the last k with B[k] <= t, held to the first / last interval
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (B[mid] <= t) lo = mid; else hi = mid - 1; }
  return lo + (t - B[lo]) / (B[lo + 1] - B[lo]);
}
