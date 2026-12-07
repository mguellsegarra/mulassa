// Pixel Fire's own colours for the reference levels: a correfoc night instead of the reference's palette.
// Taken from the Ball de Diables de Valls palette (casaca, figures negres, daurat, sac, fusta, Sant Miquel) plus the fire
// itself. The order is the priority: a level with k colours gets the first k, so the warm ones dominate and the cool
// ones (Sant Miquel's blue, the green bengal, the smoke) only come in on the busiest boards.
export const FIRE = [
  '#c8261c', // vermell casaca
  '#ffd43b', // groc espurna
  '#ff7a1a', // taronja foc
  '#2a1d18', // negre figures, lifted to read on the night square
  '#fff3c4', // blanc calent
  '#7a1010', // granat brasa
  '#d4a23a', // daurat picarols
  '#e8457a', // rosa bengala
  '#9a6c3e', // fusta de la maça
  '#c9b08a', // sac cru, espardenya
  '#5b7c99', // blau Sant Miquel
  '#2fae5a', // verd bengala
  '#6e625c', // fum
  '#9b5de5', // violeta de castell de focs
  '#f2a6c0', // fum de bengala rosa
  '#1f6f78', // blau verdós de nit
];

// Relative luminance on linear light: gamma-encoded luma ranks a deep red below near-black.
const lin = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };

// A level's palette ({ key: hex }) recoloured: its colours keep their light-to-dark order, so the drawing still reads.
// '#' (the hammers' wood) is not a shooter colour and stays.
export function firePalette(palette) {
  const keys = Object.keys(palette).filter((k) => k !== '#').sort((a, b) => lum(palette[a]) - lum(palette[b]) || a.localeCompare(b));
  if (keys.length > FIRE.length) throw new Error(`${keys.length} colours, the fire palette has ${FIRE.length}`);
  const fire = FIRE.slice(0, keys.length).sort((a, b) => lum(a) - lum(b));
  return Object.fromEntries(Object.keys(palette).map((k) => [k, k === '#' ? palette[k] : fire[keys.indexOf(k)]]));
}
