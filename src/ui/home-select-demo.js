// ?demo on a dev host (home-select.js): made-up records and a songless board, as if the songs had been played for days
export const DEMO_RECS = {
  'medley-nadalenc': [{ score: 86420, quality: 94 }, { score: 118540, quality: 89 }, null],
  'mulassa-valls': [{ score: 98120, quality: 96 }, { score: 132399, quality: 91 }, null],
  'bou-tradicional-valls': [{ score: 74200, quality: 82 }, null, null],
};
// ?demo: the songless Medley's board as if everyone had played it (no such board exists online yet)
export const DEMO_SONG_BOARD = Object.freeze({ pos: 7, total: 38, rows: [
  { alias: 'Timbaler40', score: 141920, difficulty: 2 }, { alias: 'Pastoreta', score: 139305, difficulty: 2 },
  { alias: 'Caganer_Valls', score: 131775, difficulty: 1 },
] });
