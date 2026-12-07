// Mulassa Pixel Fire — places on the drawn belt: a point and its facing at a distance along it, the board lane it
// crosses there, and where each of the simulator's stations sits.
import { BLOCK, PITCH, BOARD_DZ } from './blocks.js';
import { ROW } from './stage.js';

const SIDES = ['bottom', '', 'right', '', 'top', '', 'left', ''];

// x, z: where her feet are drawn and the cobbles lie (paving.js): world.rr moved down FEET of world.track as a whole, so
// her body stays over the rotllana and all four corners keep one curve (the owner, 7 Dec 2026).
export const FEET = 0.47; // of world.track
export function beltAt(world, s) {
  const [x, z, k, u] = world.rr.at(s), rot = Math.PI + (k % 2 ? (k - 1) / 2 + u : k / 2) * (Math.PI / 2);
  return { x, z: z + FEET * world.track * ROW, side: SIDES[k], rot };
}

function laneOf(world, p) {
  if (!p.side) return -1;
  const lane = p.side === 'bottom' || p.side === 'top' ? Math.round(p.x + (world.W - 1) / 2) : Math.round((p.z / ROW - (BOARD_DZ - BLOCK.front)) / PITCH + (world.H - 1) / 2);
  const max = p.side === 'bottom' || p.side === 'top' ? world.W : world.H;
  return lane >= 0 && lane < max ? lane : -1;
}

// Where to draw the belt's walkers so they do not pile up: the rules let them on a couple of stations apart, closer than a
// diable is wide (sim.js), so the drawing alone spreads them, half ahead and half behind. `s`: their distances along the
// belt, front first; `gap(s)`: the room one at `s` wants ahead of it. Returns the distances to draw them at (0 or more).
export function spread(s, gap, end) {
  const back = s.slice(), fore = s.slice(), n = s.length;
  for (let i = 1; i < n; i++) back[i] = Math.min(s[i], back[i - 1] - gap(s[i]));
  for (let i = n - 2; i >= 0; i--) fore[i] = Math.max(s[i], fore[i + 1] + gap(s[i + 1]));
  const d = s.map((_, i) => Math.min(end, (back[i] + fore[i]) / 2));
  for (let i = n - 1; i >= 0; i--) d[i] = Math.max(d[i], i < n - 1 ? d[i + 1] + gap(s[i + 1]) : 0);
  return d;
}

// Moves the belt's walkers to their drawn places: between two of the rules' stations as the step goes (tickAcc), spread so
// none stands on another (spread), and calls each(a) for every one on the ground
export function placeWalkers(world, belt, stationS, tickAcc, dt, each) {
  // one still jumping on counts as standing at the start, so room is made for it before it lands
  const walkers = belt.filter((a) => ['jump', 'belt', 'burning'].includes(a.state)), end = world.per - 0.001;
  const at = walkers.map((a) => {
    if (a.state === 'jump') return 0;
    // a spent one is off the rules' belt but still waits for its last spark: it trots on, drawn only
    const k = Math.max(0, a.d.pos ?? 0);
    a.at = a.state === 'burning' ? a.at + world.speed * dt : stationS[k] + (stationS[k + 1] - stationS[k]) * tickAcc;
    return (a.at = Math.min(end, a.at));
  });
  // a diable's width along the sides it crosses the screen on; up and down them, her height and the count under her feet
  const drawn = spread(at, (s) => world.ds * (1.15 + 1.2 * Math.abs(Math.sin(beltAt(world, s).rot))), end);
  walkers.forEach((a, i) => {
    if (a.state === 'jump') return;
    a.off += (drawn[i] - at[i] - a.off) * Math.min(1, dt * 8);
    const p = beltAt(world, Math.max(0, Math.min(end, at[i] + a.off)));
    a.g.position.set(p.x, 0, p.z); a.g.rotation.y = p.rot;
    each(a);
  });
}

// Where each simulator station sits on the drawn belt: a lane's station where the belt crosses that lane's middle, the
// empty stations shared out evenly between their neighbours.
export function stationTable(world, lap) {
  const n = lap.length, S = Array(n + 1).fill(null), at = {};
  for (let s = 0; s < world.per; s += world.per / 4000) { const p = beltAt(world, s), lane = laneOf(world, p); if (lane >= 0) (at[p.side + lane] ??= []).push(s); }
  lap.forEach((st, k) => { const ss = st && at[st[0] + st[1]]; if (ss) S[k] = (ss[0] + ss[ss.length - 1]) / 2; });
  S[0] ??= 0; S[n] = world.per;
  for (let k = 1; k < n; k++) if (S[k] == null) {
    let j = k; while (S[j] == null) j++;
    for (let m = k; m < j; m++) S[m] = S[k - 1] + ((S[j] - S[k - 1]) * (m - k + 1)) / (j - k + 1);
  }
  return S;
}
