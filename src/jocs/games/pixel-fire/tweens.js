// Lightweight promise-based tweens and easing curves for Mulassa Pixel Fire.
export const ease = {
  inOut: (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2),
  out: (k) => 1 - (1 - k) ** 3,
  back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
  lin: (k) => k,
};

export function createTweens() {
  let list = [];
  const tween = (dur, fn, e = ease.inOut) => new Promise((res) => list.push({ t: 0, dur, fn, e, res }));
  function step(dt) {
    for (const tw of list.slice()) {
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      tw.fn(tw.e(k), k);
      if (k >= 1) { list.splice(list.indexOf(tw), 1); tw.res(); }
    }
  }
  function clear() { list = []; }
  return { tween, step, clear };
}
