// Mulassa Pixel Fire — places on the drawn belt: a point and its facing at a distance along it, the board lane it
// crosses there, and where each of the simulator's stations sits.
import { BLOCK, PITCH, BOARD_DZ } from './blocks.js';
import { ROW } from './stage.js';

const SIDES = ['bottom', '', 'right', '', 'top', '', 'left', ''];

export function beltAt(world, s) { const [x, z, k, u] = world.rr.at(s); return { x, z, side: SIDES[k], rot: Math.PI + (k % 2 ? (k - 1) / 2 + u : k / 2) * (Math.PI / 2) }; }

function laneOf(world, p) {
  if (!p.side) return -1;
  const lane = p.side === 'bottom' || p.side === 'top' ? Math.round(p.x + (world.W - 1) / 2) : Math.round((p.z / ROW - (BOARD_DZ - BLOCK.front)) / PITCH + (world.H - 1) / 2);
  const max = p.side === 'bottom' || p.side === 'top' ? world.W : world.H;
  return lane >= 0 && lane < max ? lane : -1;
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
