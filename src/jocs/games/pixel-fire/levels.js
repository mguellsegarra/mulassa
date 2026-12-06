// Pixel drawings to burn, one letter per voxel ("." is empty). Each colour's voxels are split
// into diables carrying `ammo` shots; `cols` queues, `belt` diables at once, `wait` spare slots.
export const PALETTE = {
  // y, k, g and b are the reference puzzle's own top-face colours; the others are picked to sit beside them.
  r: '#f0281c', y: '#ffe02a', w: '#f6f4ee', n: '#8f4a1a', t: '#f2a64a', k: '#44474e', g: '#0c8a06', b: '#0099fe',
};

// Each colour has a multiple of 10 blocks, so every diable carries a round count as in the reference.
// Every drawing is 16×16, the grid of the reference puzzle's first level: a block is never smaller than that.
const escut = [
  '........r.......', '......rrrr......', '.....rrrrrr.....', '....rrrrrrrr....', '...rrrrrrrrrr...', '..rrrrrrrrrrrr..', '.rrrrrrrrrrrrrr.', '.wwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwww.', '.rrrrrrrrrrrrrr.', '..rrrrrrrrrrrr..', '...rrrrrrrrrr...', '....rrrrrrrr....', '.....rrrrrr.....', '......rrrr......', '.......r........',
];

const flama = [
  '......rr........', '......rr........', '......rrr.......', '.....rrrr..rr...', '.....rrrrr..r...', '....rrrrrr.rr...', '...rrrrrrrrrr...', '...rrryyrrrrrr..',
  '..rrrryyyrrrrr..', '..rrryyyyyrrrr..', '.rrrryyyyyyrrrr.', '.rrryyyyyyyyrrr.', '.rrryyyyyyyyrrr.', '.rrrryyyyyyrrrr.', '..rrrrryyrrrrr..', '...rrrrrrrrrr...',
];

// The game's Mulassa portrait (src/game/figure-portraits.js) redrawn on the 16×16 grid.
const mulassa = [
  '...........n.n..', '...........nnn..', '..........nnnnn.', '..........nnknnn', '..........nnnnnn', '.........nnnnn..', 'rrrrrrrrrnnn....', 'rrrrrrrrrrrn....',
  'rryyrrrryyrr....', 'rryyrrrryyrr....', 'rrrrrrrrrrrr....', 'yyyyyyyyyyyy....', 'ryyyyyyyyyyr....', '.kkk....kkk.....', '.kkk....kkk.....', '.kkkk...kkk.....',
];

export const LEVELS = [
  { id: 0, ammo: 20, cols: 2, belt: 5, wait: 5, seed: 3, art: flama },
  { id: 1, ammo: 20, cols: 3, belt: 5, wait: 5, seed: 7, art: escut },
  { id: 2, ammo: 20, cols: 4, belt: 5, wait: 5, seed: 11, art: mulassa },
];
