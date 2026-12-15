// Shared steps for the three beasts. Each rig interprets the bows, lifts and hops in its own units.
import { choreoKeyed, choreoSway, choreoSpoke, choreoTurn, choreoArc, choreoSpin, choreoMirror } from '../../game/choreo/moves.js';

const BEAST_Q = Math.PI / 2;
const beastMove = (id, keys, accents, amp = 1) => choreoKeyed(id, 8, keys, { ...accents, amp }); // accents: { hops, rears } (beats)

// Eight-beat moves (8 beats each, starting and ending at home facing front): culada, coça, passada, half turn, proud bow.
// Front up (rears) and front down (bow) never share a moment: one cancelled the other halfway.
const BEAST_V_OWN = {
  culada: beastMove('culada', [[0, 0, 0, 0, 0], [2.5, 0, 0, -BEAST_Q, 0], [4, -0.5, 0, -BEAST_Q, 1], [6.5, 0, 0, 0, 0], [8, 0, 0, 0, 0]], { hops: [8] }, 1.15),
  coca: beastMove('coca', [[0, 0, 0, 0, 0], [2.8, 0, 0.9, 0, 0], [4, 0, 0.9, 0, 1], [5.4, 0, 0.7, 0, 0], [7.5, 0, 0, 0, 0], [8, 0, 0, 0, 0]], { hops: [8] }, 1.15),
  half: beastMove('half', [[0, 0, 0, 0, 0], [4, 0, 0, Math.PI, 0], [8, 0, 0, 0, 0]], { rears: [4] }, 0.95),
  bow: beastMove('bow', [[0, 0, 0, 0, 0], [1.5, 0, 0, 0, 1], [3.5, 0, 0, 0, 0.9], [5, 0, 0, 0, 0], [8, 0, 0, 0, 0]], { rears: [6] }, 0.8),
  passada: beastMove('passada', [[0, 0, 0, 0, 0], [3.5, 0, 1.3, 0, 0], [4.5, 0, 1.3, 0, 0], [7.5, 0, 0, 0, 0], [8, 0, 0, 0, 0]], { rears: [4] }, 1.1),
};
const beastOne = move => [{ move, span: 1 }];
const BEAST_V_SPOKE = { move: choreoSpoke(1.4, -BEAST_Q, 0), span: 2, short: choreoSpoke(0.85, -BEAST_Q, 0, 8) };

export const BEAST_VOCAB = Object.freeze({
  reach: { front: 2.0, back: 2.0, room: 4.4 },
  speed: 1.8,
  turnRate: 2.8,
  wait: choreoSway(0.55),
  blocks: {
    1: [[BEAST_V_SPOKE, BEAST_V_SPOKE, BEAST_V_SPOKE, BEAST_V_SPOKE]],
    2: [
      [{ move: choreoTurn(1, 1), span: 2 }, { move: choreoTurn(1, -1), span: 2 }],
      [{ move: choreoArc(0.85, 1), span: 2 }, { move: choreoArc(0.85, -1), span: 2 }],
      beastOne(BEAST_V_OWN.half),
      beastOne(BEAST_V_OWN.passada),
    ],
    3: [
      BEAST_V_OWN.culada, BEAST_V_OWN.coca, BEAST_V_OWN.half, choreoMirror(BEAST_V_OWN.culada),
      BEAST_V_OWN.passada, BEAST_V_OWN.bow, BEAST_V_OWN.coca, choreoSway(1.4, [3, 7]),
    ].map(beastOne),
  },
  finale: beats => choreoSpin(Math.max(2, Math.round(beats / 7)), 1),
});
