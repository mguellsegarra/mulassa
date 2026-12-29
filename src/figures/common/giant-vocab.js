// Shared Catalan giant dance vocabulary for the generic song choreographer (game/choreo/planner.js).
// Designed for all giants (Gegant del Campanar, Gegants del Pi and future giants) from real festa major dances:
// upright human strolling pace, gentle balanç, wide plaça rotllanes, stately salutacions, waltz-turns gliding across
// the plaça and signature spinning voltes with flying arms and billowing skirts. Every unit ends facing front mod 2π.
import { choreoKeyed, choreoSway, choreoArc, choreoSpin, choreoMirror } from '../../game/choreo/moves.js';

const GIANT_TAU = Math.PI * 2;
const gm = (id, D, keys, amp = 1) => choreoKeyed(id, D, keys, { hops: [], amp });

const GIANT_MOVES = {
  // Level 1: stately walk-and-bow salutació, wide gentle balanç, relaxed stroll-and-turn
  salutacio: gm('salutacio', 8, [[0, 0, 0, 0, 0], [3.2, 0, 1.75, 0, 0], [4.5, 0, 1.75, 0, 1], [5.5, 0, 1.55, 0, 0], [8, 0, 0, 0, 0]], 0.8),
  balanc: gm('balanc', 8, [[0, 0, 0, 0, 0], [2, 1.1, 0.35, 0.28, 0], [4, 0, 0.6, 0, 0], [6, -1.1, 0.35, -0.28, 0], [8, 0, 0, 0, 0]], 0.9),
  passeig: gm('passeig', 8, [[0, 0, 0, 0, 0], [2.4, 1.35, 1.1, 0.6, 0], [5.6, -1.35, 1.1, -0.6, 0], [8, 0, 0, 0, 0]], 0.95),
  // Level 2: gliding waltz-turn across the plaça, advance to crowd and spin, crisp volta + plantada
  valset: gm('valset', 8, [[0, 0, 0, 0, 0], [2.2, 1.65, 1.0, 0.6, 0], [5.8, -1.65, 1.0, GIANT_TAU - 0.6, 0], [8, 0, 0, GIANT_TAU, 0]], 1.1),
  girada: gm('girada', 8, [[0, 0, 0, 0, 0], [2.4, 0, 1.85, 0, 0], [6.4, 0, 1.85, GIANT_TAU, 0], [8, 0, 0, GIANT_TAU, 0]], 1.15),
  volta: gm('volta', 8, [[0, 0, 0, 0, 0], [0.8, 0.35, 0.25, 0, 0], [6.6, -0.35, 0.25, GIANT_TAU, 0], [7.4, 0, 0, GIANT_TAU, 0.65], [8, 0, 0, GIANT_TAU, 0]], 1.15),
  // Level 3: wide sweeping spin across the plaça, double continuous spin + plantada
  rodet: gm('rodet', 16, [[0, 0, 0, 0, 0], [4, 1.9, 1.3, GIANT_TAU * 0.65, 0], [8, 0, 2.2, GIANT_TAU * 1.1, 0], [12, -1.9, 1.3, GIANT_TAU * 1.65, 0], [16, 0, 0, 2 * GIANT_TAU, 0]], 1.2),
  doble: gm('doble', 16, [[0, 0, 0, 0, 0], [1.2, 0, 0.5, 0, 0], [13.5, 0, 0.5, 2 * GIANT_TAU, 0], [14.8, 0, 0.3, 2 * GIANT_TAU, 0.8], [16, 0, 0, 2 * GIANT_TAU, 0]], 1.25),
};

const gOne = move => [{ move, span: 1 }];
const gArc = (r, dir) => ({ ...choreoArc(r, dir), hops: [], amp: 1.05 });

export const GIANT_VOCAB = Object.freeze({
  reach: { front: 0.95, back: 0.95, room: 4.3 },
  speed: 2.35,
  turnRate: 5.5,
  wait: choreoSway(0.7),
  blocks: {
    1: [
      [{ move: gArc(1.7, 1), span: 2, short: GIANT_MOVES.passeig }],
      gOne(GIANT_MOVES.salutacio),
      gOne(GIANT_MOVES.balanc),
      [{ move: gArc(1.7, -1), span: 2, short: choreoMirror(GIANT_MOVES.passeig) }],
    ],
    2: [
      gOne(GIANT_MOVES.valset),
      gOne(GIANT_MOVES.girada),
      [{ move: gArc(1.9, 1), span: 2, short: choreoMirror(GIANT_MOVES.valset) }],
      gOne(GIANT_MOVES.volta),
      gOne(choreoMirror(GIANT_MOVES.valset)),
    ],
    3: [
      [{ move: GIANT_MOVES.rodet, span: 2, short: GIANT_MOVES.valset }],
      [{ move: GIANT_MOVES.doble, span: 2, short: GIANT_MOVES.volta }],
      gOne(GIANT_MOVES.girada),
      [{ move: choreoMirror(GIANT_MOVES.rodet), span: 2, short: choreoMirror(GIANT_MOVES.valset) }],
      [{ move: choreoMirror(GIANT_MOVES.doble), span: 2, short: choreoMirror(GIANT_MOVES.volta) }],
    ],
  },
  finale: beats => ({ ...choreoSpin(Math.max(2, Math.round(beats / 4.6)), 1), hops: [] }),
});
