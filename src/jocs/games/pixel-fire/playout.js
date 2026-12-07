// How the solver's playouts choose a tap (sim.js plays them): pure choices over a state, no rules of their own.
import { firstVoxel, targetColor } from './logic.js';

// How many of the belt's lanes end on a target of each colour right now.
export function reach(s) {
  const n = {};
  for (const st of s.lap) {
    const v = st && firstVoxel(s.board, st[0], st[1]), c = v && targetColor(s.board, v);
    if (c) n[c] = (n[c] || 0) + 1;
  }
  return n;
}

// Every tap there is, legal or not: each head of a queue, then each waiting diable.
export const taps = (s) => [...s.cols.map((c, col) => c[0] && { col }).filter(Boolean), ...s.waiting.map((d, wait) => ({ wait }))]
  .map((m) => ({ m, d: m.col != null ? s.cols[m.col][0] : s.waiting[m.wait] }));

// Taps first for the colours with the most blocks in reach of the belt.
export function byReach(s, options) {
  const n = reach(s);
  return options.sort((a, b) => (n[b.d.color] || 0) - (n[a.d.color] || 0));
}

// Takes only a tap that would shoot at once: the smallest ammo first, a waiting diable first, or the ammo closest to the lanes
// in reach. Different levels give in to different ones, so a search tries each.
const greedy = (order) => (s, n, open) => open.filter(({ d }) => n[d.color]).sort((a, b) => order(a, b, n))[0];
export const POLICIES = [
  (a, b) => a.d.ammo - b.d.ammo,
  (a, b, n) => (b.m.wait != null) - (a.m.wait != null) || n[b.d.color] - n[a.d.color],
  (a, b, n) => Math.abs(a.d.ammo - n[a.d.color]) - Math.abs(b.d.ammo - n[b.d.color]),
].map(greedy);

// Also taps diables with nothing to shoot, to keep them alive until their colour is uncovered (level 262's snake under the wood):
// a head with a hammer right behind it goes first; with every slot taken a waiting one goes round again; and while fewer than
// belt + slots - `spare` diables are out, the head nearest a hammer comes out to circle or wait. Ties are broken at random (from
// `seed`, so a search repeats): no single order wins a level like that, but some one in ten does.
export function parker(seed) {
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, spare = 2 + (seed % 2);
  return (s, n, open) => {
    const first = (list, score) => list.map((o) => [score(o), o]).sort((a, b) => a[0] - b[0])[0]?.[1];
    const best = (list) => first(list, ({ m, d }) => (m.wait != null ? -1e6 : 0) - (n[d.color] || 0) + rnd());
    const heads = open.filter(({ m }) => m.col != null), toHammer = ({ m }) => s.cols[m.col].findIndex((d) => d.hammer) + 1 || 99;
    return heads.find(({ m }) => s.cols[m.col][1]?.hammer)
      ?? (s.waiting.length >= s.waitMax ? best(open.filter(({ m }) => m.wait != null)) : undefined)
      ?? best(open.filter(({ d }) => n[d.color]))
      ?? (s.belt.length + s.waiting.length < s.beltMax + s.waitMax - spare ? first(heads, (o) => toHammer(o) + rnd()) : undefined)
      ?? (s.belt.length ? undefined : open[0]);
  };
}
