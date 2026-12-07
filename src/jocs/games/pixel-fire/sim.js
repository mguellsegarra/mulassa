// The rules of a level as a pure turn-based model: the belt in steps of one lane, the shots, the waiting slots, a move log
// and a solver. game.js plays on this same model and only draws it, so the solver and the game cannot disagree, and every
// screen plays the same level the same way (the belt's drawn size changes with the screen; its stations do not).
import { refill } from './pipes.js';
import { reach, taps, byReach, parker, POLICIES } from './playout.js';
import { chill, smash } from './slabs.js';
import { createBoard, firstVoxel, levelQueues, linkedGroup, burn, unveil, openKeys, targetColor, hasTarget } from './logic.js';

// The stations a diable passes in one lap: bottom left to right, right side upwards, top right to left, left side
// downwards, with `margin` empty stations at both ends of each side for the belt's run past the board and its corners.
export function lapOf(W, H, margin = marginOf(W, H)) {
  const lap = [], gap = () => { for (let k = 0; k < margin; k++) lap.push(null); };
  gap(); for (let c = 0; c < W; c++) lap.push(['bottom', c]); gap();
  gap(); for (let r = H - 1; r >= 0; r--) lap.push(['right', r]); gap();
  gap(); for (let c = W - 1; c >= 0; c--) lap.push(['top', c]); gap();
  gap(); for (let r = 0; r < H; r++) lap.push(['left', r]); gap();
  return lap;
}
// From game.js's reference layout: the belt runs about 0.15 board widths past each edge, and a diable on it is about 0.14
// board widths long, which is how far apart two diables get on.
const marginOf = (W, H) => Math.round(0.15 * Math.max(W, H));
const spacingOf = (W, H) => Math.max(1, Math.round(0.14 * Math.max(W, H)));

export function createSim(level) {
  const board = createBoard(level.art, level);
  let id = 0;
  const cols = levelQueues(board, level).map((col) => col.map((d) => ({ ...d, id: id++ })));
  const sim = {
    board, cols, waiting: [], belt: [], tick: 0, over: null, log: [], beltMax: level.belt, waitMax: level.wait,
    lap: lapOf(board.W, board.H), spacing: spacingOf(board.W, board.H), pending: [],
  };
  unlock(sim, []); // a key that starts out free opens its lock at once
  swing(sim);
  return sim;
}

// A hammer at the front of its queue strikes at once and leaves (the research: it "automatically flies up"); which wood it hits is
// inferred: the first in the level's list still standing. What it did waits in `s.pending` for step() to hand to the game.
function swing(s) {
  for (let again = true; again;) {
    again = false;
    for (const col of s.cols) if (col[0]?.hammer) {
      const d = col.shift(), hit = smash(s.board), shown = hit?.hp === 0 ? unveil(s.board) : [];
      s.pending.push({ hammer: true, d, ...hit, ...(shown.length && { reveal: shown }) });
      if (hit?.hp === 0) unlock(s, s.pending);
      again = true;
    }
  }
}

// Each key the burning has just freed opens the lock nearest the front of its queue, the leftmost queue on a tie: the research
// says a released key opens the locked diables "from left to right". Inferred: opening a whole queue before the next left
// levels 264, 303 and 341 unwinnable (their other queues' locks stayed shut behind it); this order wins every lock level ≤400.
function unlock(s, events) {
  for (const key of openKeys(s.board)) {
    let d = null, at = Infinity;
    s.cols.forEach((c) => { const i = c.findIndex((b) => b.locked); if (i >= 0 && i < at) { at = i; d = c[i]; } });
    if (d) delete d.locked;
    events.push({ key, d });
  }
}

// The belt's lap and the board's fixed shapes never change, so a clone shares them.
const clone = (s) => {
  const t = { ...structuredClone({ ...s, lap: null, board: { ...s.board, fixed: null } }), lap: s.lap };
  t.board.fixed = s.board.fixed;
  return t;
};

// Whom a tap on the head of queue `q` or on waiting slot `k` would send; null when that diable or its group cannot go now.
export function groupFor(s, from) {
  const a = from.col != null ? s.cols[from.col][0] : s.waiting[from.wait];
  if (!a || s.over) return null;
  const group = linkedGroup(a, s.cols, s.waiting);
  return group && !group.some((b) => b.locked || b.frozen) && s.belt.length + group.length <= s.beltMax && !s.belt.some((b) => b.pos < 0) ? group : null;
}

// Sends that diable (and its linked mates) onto the belt. Each jumps on for `spacing` steps, one after the other, and
// shoots nothing until it lands at station 0. Returns false when it cannot go.
export function send(s, from) {
  const group = groupFor(s, from);
  if (!group) return false;
  group.forEach((b, i) => {
    const col = s.cols.find((c) => c.includes(b));
    (col ?? s.waiting).splice((col ?? s.waiting).indexOf(b), 1);
    s.belt.push(Object.assign(b, { pos: -s.spacing * (i + 1) }));
  });
  s.log.push({ tick: s.tick, ...from, id: group[0].id });
  swing(s);
  return true;
}

// One step: every diable on the belt moves on one station and shoots the first block in its lane if it is its colour.
// A diable with no shots left leaves; one back at the start of the belt with shots left goes to a waiting slot.
// Returns what happened, for game.js to draw:
// - { shot, d, at: [col, row], side, pop?, big?, body?, hp?, n?, refill?, reveal?, ice? } (see burn; refill: the pixels a pipe
//   put back; reveal: surprise pixels now exposed; ice: [{ slab, hp }] each ice this pixel chipped);
// - { key, d? } (a key opened the lock of d); { hammer, d, slab, hp, reveal? } (a hammer struck wood);
// - { spent, d, thaw? } (thaw: [{ d, left }], the frozen diables it counted for); { back, d, gone? } (gone: left for good, no slot).
export function step(s) {
  s.tick++;
  const events = s.pending.splice(0);
  for (const a of s.belt.slice()) {
    if (++a.pos >= s.lap.length) {
      s.belt.splice(s.belt.indexOf(a), 1);
      // Inferred: a diable back with shots left but none of its colour left on the board leaves instead of taking a slot. The
      // reference's locked diables are such surplus (their colour is often absent from the drawing, the others' shots already
      // cover every block); without this rule they clog the five slots and the lock levels turn unwinnable.
      const useless = !hasTarget(s.board, a.color);
      events.push({ back: true, d: a, ...(useless && { gone: true }) });
      if (useless) continue;
      if (s.waiting.length >= s.waitMax) { s.over = 'lost'; break; }
      delete a.pos; s.waiting.push(a);
      continue;
    }
    if (!s.lap[a.pos]) continue;
    const [side, lane] = s.lap[a.pos], v = firstVoxel(s.board, side, lane);
    if (!v || targetColor(s.board, v) !== a.color) continue;
    const hit = burn(s.board, v), filled = hit.pop ? refill(s.board, hit.big != null ? hit.pop.slice(0, 1) : hit.pop) : [];
    const cold = hit.pop ? chill(s.board) : []; // a melted ice may open lanes anywhere, so the surprise pixels are all checked then
    const shown = hit.pop || hit.body != null ? unveil(s.board, cold.some((x) => x.hp === 0) ? undefined : hit.pop) : [];
    events.push({ shot: true, d: a, at: v, side, ...hit, ...(filled.length && { refill: filled }), ...(shown.length && { reveal: shown }), ...(cold.length && { ice: cold }) });
    if (hit.pop || hit.body != null) unlock(s, events);
    if (--a.ammo === 0) {
      s.belt.splice(s.belt.indexOf(a), 1);
      // Each diable that runs out of ammo for good takes one off every frozen one's count (the research: "deplete other pigs to
      // shatter their ice"; that a diable going back to a slot does not count is inferred); at 0 the ice is gone and it can go.
      const cold = s.cols.flat().filter((b) => b.frozen).map((b) => ({ d: b, left: --b.frozen }));
      cold.forEach(({ d, left }) => left === 0 && delete d.frozen);
      events.push({ spent: true, d: a, ...(cold.length && { thaw: cold }) });
    }
    if (!s.board.left) { s.over = 'won'; break; }
  }
  return events;
}

// No tap can help any more: the belt is empty, every waiting slot is taken and no diable that could go would burn a
// single block in its lap (one from a queue would come back to no free slot). The game calls the level lost right away.
export function stuck(s) {
  if (s.over || s.belt.length) return false;
  const froms = [...s.cols.map((c, col) => c[0] && { col }).filter(Boolean), ...s.waiting.map((d, wait) => ({ wait }))];
  if (!froms.some((m) => groupFor(s, m))) return true; // nobody can go and nobody is on the belt to change that (every head locked or frozen)
  if (s.waiting.length < s.waitMax) return false;
  return !froms.some((m) => {
    const t = clone(s), work = t.board.work;
    if (!send(t, m)) return false;
    while (!t.over && t.belt.length) step(t);
    return t.board.work < work;
  });
}

// Steps until the next tap could matter: the entry is free again after a send, or someone left the belt on a wait.
function settle(s, waited) {
  const n = s.belt.length;
  do step(s); while (!s.over && (s.belt.some((b) => b.pos < 0) || (waited && s.belt.length === n)));
}

// Replays a move log ({col} or {wait} sends; {pass: true} lets the belt run until someone leaves it) on a fresh level.
export function replay(level, moves) {
  const s = createSim(level);
  for (const m of moves) {
    if (s.over) break;
    if (m.pass) { if (!s.belt.length) break; s.log.push({ tick: s.tick, pass: true }); settle(s, true); continue; }
    if (!send(s, m)) return { ...s, over: 'illegal', at: m };
    settle(s, false);
  }
  while (!s.over && s.belt.length) step(s);
  return s;
}

const boardKey = ({ cells, big, bodies, pipes, keys, slabs }) => cells.map((r) => r.map((c) => c ?? '.').join('')).join('/')
  + big.map((b) => b.hp).join(',') + bodies.map((b) => b.hp).join(',') + pipes.map((p) => p.queue.map((q) => q.color + q.count)).join('|')
  + keys.map((k) => +k.open).join('') + slabs.map((x) => x.hp).join(',');
const key = (s) => [boardKey(s.board),
  s.cols.map((c) => c.map((d) => d.id + (d.frozen ? 'f' + d.frozen : '')).join(',')).join('|'), s.waiting.map((d) => d.id + ':' + d.ammo).sort().join(',') /* slot order changes nothing */,
  s.belt.map((d) => `${d.id}:${d.ammo}@${d.pos}`).join(',')].join('#');

// The taps open in a state: each head of a queue and each waiting diable that can go now (two equal waiting diables are
// one choice), then letting the belt run until someone leaves it.
function children(s, order) {
  const tried = new Set(), out = [];
  const options = taps(s);
  for (const { m, d } of order ? order(s, options) : options) {
    const same = `${d.color}${d.ammo}${d.link ?? ''}${m.col ?? 'w'}`;
    if (tried.has(same) || !groupFor(s, m)) continue;
    tried.add(same);
    const next = clone(s);
    send(next, m); settle(next, false); out.push(next);
  }
  if (s.belt.length) { const next = clone(s); next.log.push({ tick: s.tick, pass: true }); settle(next, true); out.push(next); }
  return out;
}

// Beam search: keeps the `width` states with the fewest blocks left (then the fewest waiting), step after step. Finds a
// win where depth-first search drowns in a big level, but proves nothing when it fails; it gives up after `patience`
// steps with no block burnt.
function beam(s0, width, patience = 60) {
  let front = [s0], best = s0.board.work, since = 0;
  while (front.length && since++ < patience) {
    const next = new Map();
    for (const s of front) for (const t of children(s)) {
      if (t.over === 'won') return t.log;
      if (!t.over) next.set(key(t), t);
    }
    front = [...next.values()].sort((a, b) => a.board.work - b.board.work || a.waiting.length - b.waiting.length).slice(0, width);
    if (front[0]?.board.work < best) { best = front[0].board.work; since = 0; }
  }
  return null;
}

// Plays a copy of `s0` on, tap after tap as `pick` chooses (playout.js; with no choice the belt runs on), and returns where it ends.
function rollout(s0, pick) {
  const s = clone(s0);
  for (let guard = 0; guard < 600 && !s.over; guard++) {
    const p = pick(s, reach(s), taps(s).filter(({ m }) => groupFor(s, m)));
    if (p) { send(s, p.m); settle(s, false); } else if (s.belt.length) { s.log.push({ tick: s.tick, pass: true }); settle(s, true); } else break;
  }
  return s;
}

// Beam search again, but a state is ranked by the blocks left at the end of a greedy rollout from it, not by its own: a tap that
// only parks a diable to free the one behind it ranks by what that unlocks. Finds what plain beams drown in (levels 36, 93, 108...).
function lookBeam(s0, width, policy, patience = 40) {
  let front = [s0], best = s0.board.work, since = 0;
  while (front.length && since++ < patience) {
    const next = new Map();
    for (const s of front) for (const t of children(s)) {
      if (t.over === 'won') return t.log;
      const k = key(t);
      if (t.over || next.has(k)) continue;
      const r = rollout(t, policy);
      if (r.over === 'won') return r.log;
      next.set(k, { t, rest: r.over ? Infinity : r.board.work });
    }
    front = [...next.values()].sort((a, b) => a.rest - b.rest || a.t.board.work - b.t.board.work || a.t.waiting.length - b.t.waiting.length).slice(0, width).map((x) => x.t);
    if (front[0] && front[0].board.work < best) { best = front[0].board.work; since = 0; }
  }
  return null;
}

// Searches for a winning order of taps: depth-first over every choice up to `budget` states (it answers 'lost' only when
// it ran out of choices, which proves the level cannot be won), then `parks` playouts that park diables, then rollout-ranked beams
// (one per policy), then plain beam searches of growing width. Returns
// { result: 'won' | 'lost' | 'unknown', moves, nodes }.
export function solve(level, { budget = 5000, start, beams = [20, 100], looks = [40], parks = 200 } = {}) {
  const s0 = createSim(level);
  if (start && !(send(s0, start) && (settle(s0, false), true))) return { result: 'illegal', nodes: 0 };
  const seen = new Set(), stack = [s0]; // an explicit stack: a big level's winning log runs to hundreds of taps
  let nodes = 0;
  while (stack.length) {
    const s = stack.pop();
    if (s.over === 'won') return { result: 'won', moves: s.log, nodes };
    if (s.over) continue;
    const k = key(s);
    if (seen.has(k)) continue;
    if (++nodes > budget) break;
    seen.add(k);
    stack.push(...children(s, byReach).reverse());
  }
  if (nodes <= budget) return { result: 'lost', nodes };
  for (let seed = 1; seed <= parks; seed++) { const r = rollout(s0, parker(seed)); if (r.over === 'won') return { result: 'won', moves: r.log, nodes }; }
  for (const width of looks) for (const policy of POLICIES) { const moves = lookBeam(s0, width, policy); if (moves) return { result: 'won', moves, nodes }; }
  for (const width of beams) { const moves = beam(s0, width); if (moves) return { result: 'won', moves, nodes }; }
  return { result: 'unknown', nodes };
}

// Which first taps can still lead to a win: one solve per distinct head of queue.
export function openings(level, opts) {
  const s = createSim(level);
  return s.cols.map((c, col) => c[0] && { col, color: c[0].color, ammo: c[0].ammo, ...solve(level, { ...opts, start: { col } }) }).filter(Boolean)
    .map(({ moves, ...o }) => ({ ...o, length: moves?.length }));
}
