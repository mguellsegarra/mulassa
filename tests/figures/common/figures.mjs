import { UNRELEASED_IDS } from '../../../src/figures/index.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { selectCss } from '../../ui/page.mjs';
import { FIGURES, TOWNS, MULASSA, DRAC, BOU, portraitArt, portraitPalette, portraitStand, STAND, playable, townOf, rememberedLevel, rememberLevel, recordKey, heartCall, isNovelty, markSeen, saveFigureRecord, INVITE, INVITE_TOWN } from '../../../src/game/figures.js';
import { FIGURE_PORTRAITS } from '../../../src/game/figure-portraits.js';
import { pixelSvg } from '../../../src/ui/select-strip.js';
import { silhouetteBox } from '../../../src/ui/pending-silhouettes.js';
import { escutSvg } from '../../../src/ui/escuts.js';
import { clampStand } from '../../../src/dev/sizes-edit.js';

const MULE_ART = FIGURE_PORTRAITS['mulassa-valls'].art, DRAC_ART = FIGURE_PORTRAITS['drac-valls'].art;
assert.equal(new Set(FIGURES.map(f => f.id)).size, FIGURES.length);
assert.equal(new Set(TOWNS.map(t => t.id)).size, TOWNS.length);
assert(FIGURES.filter(playable).includes(MULASSA));
for (const id of ['valls', 'tarragona', 'reus', 'solsona', 'vilanova']) assert(TOWNS.some(t => t.id === id), `existing town ${id} remains`);
assert.deepEqual(FIGURES.filter(playable).map(f => f.id), [MULASSA.id, DRAC.id, 'bou-tradicional-valls'].filter(id => !UNRELEASED_IDS.has(id)));
assert.equal(BOU.status, UNRELEASED_IDS.has(BOU.id) ? 'aviat' : 'playable', 'an unreleased figure is a pending one: no song, no play');
assert(FIGURES.slice(0, FIGURES.filter(playable).length).every(playable), 'available figures come first');
assert(FIGURES.every(f => townOf(f) && ['playable', 'aviat'].includes(f.status)));
assert.deepEqual(FIGURES.filter(f => f.town === 'valls').map(f => f.id).sort(), ['mulassa-valls', 'drac-valls', 'aliga-valls', 'bou-tradicional-valls', 'os-trabucaires-valls', 'gegants-ciutat-valls', 'cavallets-valls', 'basilisc-valls', 'bou-valls', 'lleo-valls', 'gegant-calcot-valls', 'gegant-campanar-valls'].sort(), 'only the requested principal Valls figures remain');
const sourceCatalog = JSON.parse(readFileSync(new URL('../../../src/game/figure-catalog.json', import.meta.url), 'utf8'));
// Solsona keeps the Drac and the Gegants Bojos on the selector (an editorial choice); the other four stay in the catalogue
const HIDDEN = ['nans-valls', 'diables-valls', 'gegants-solsona', 'mulassa-solsona', 'aliga-solsona', 'draca-solsona'];
assert.deepEqual(sourceCatalog.figures.filter(f => f.selectorVisible === false).map(f => f.id), HIDDEN);
assert.deepEqual(FIGURES.filter(f => f.town === 'solsona').map(f => f.id), ['drac-solsona', 'gegants-bojos-solsona']);
for (const id of HIDDEN) {
  assert(sourceCatalog.figures.find(f => f.id === id).sources.length && FIGURE_PORTRAITS[id], `${id}: hidden figure retains sources and portrait`);
}
assert.equal(FIGURES.find(f => f.id === 'os-trabucaires-valls').fullName, 'Ós de Valls', 'the figure is distinct from its accompanying Trabucaires');
for (const id of ['aliga-valls', 'nans-valls', 'gegants-ciutat-valls']) {
  const f = sourceCatalog.figures.find(f => f.id === id);
  assert.equal(f.owner, 'Ajuntament de Valls');
  assert.equal(f.manager, 'Unió Anelles de la Flama');
  assert.equal(f.entity, 'Ajuntament + UAF');
  assert.equal(f.entityName, 'Ajuntament + UAF', 'compact joint attribution in the card and information panel');
}
const basilisc = FIGURES.find(f => f.id === 'basilisc-valls');
assert.equal(basilisc.entity, 'La Pessigolla');
assert.equal(FIGURES[FIGURES.findIndex(f => f.id === 'cavallets-valls') + 1], basilisc, 'Basilisc immediately follows Cavallets');
assert.equal(basilisc.status, 'aviat', 'Basilisc joins the catalog without becoming playable');
assert.equal(basilisc.manager, 'Agrupació Cultural La Pessigolla');
assert.equal(TOWNS.find(t => t.id === 'vilanova').name, 'Vilanova i la Geltrú');
const vilanovaFigures = FIGURES.filter(f => f.town === 'vilanova');
assert.deepEqual(vilanovaFigures.map(f => f.id), ['boja-vilanova', 'drac-vilanova'], 'Vilanova replaces the grouped Mulasses with two distinct figures, Boja first');
assert(vilanovaFigures.every(f => !playable(f) && f.visualSources.length), 'both are pending with direct visual references');
assert(!sourceCatalog.figures.some(f => f.id === 'mulasses-vilanova'), 'the replaced group is absent');
assert.notDeepEqual(portraitArt(vilanovaFigures[1]), DRAC_ART, 'Vilanova has its own one-headed dragon portrait');

for (const f of FIGURES) {
  assert(f.name && f.entity && f.sources?.length, `${f.id}: named and attributed catalog entry`);
  assert(!f.thumbnail, `${f.id}: native pixel portrait`);
  // a pending figure needs no pixel portrait (nothing shows it yet): the shared «Aviat» grid stands in until it is playable
  const art = portraitArt(f), palette = portraitPalette(f);
  if (FIGURE_PORTRAITS[f.id]) assert(art.length <= 14 && art[0].length <= 18, `${f.id}: small sprite grid`);
  assert(art.every(row => row.length === art[0].length), `${f.id}: uniform rows`);
  for (const cell of art.join('')) assert(cell === '.' || palette[cell], `${f.id}: unknown palette cell ${cell}`);
}
assert(portraitArt(INVITE).join('').split('').every(c => c === '.' || portraitPalette(INVITE)[c]), 'the invitation has its own portrait');
assert.equal(portraitArt(MULASSA), MULE_ART, 'original Mulassa portrait is retained');
{ // a portrait is a few paths (one per colour), not a node per pixel
  const svg = pixelSvg(MULE_ART, portraitPalette(MULASSA), '#2a1a10'), colours = new Set(MULE_ART.join('').replace(/\./g, '')).size;
  assert(!svg.includes('<rect') && (svg.match(/<path/g) || []).length <= colours + 1, 'at most one path per colour plus the rim');
  const lit = MULE_ART.join('').replace(/\./g, '').length;
  assert.equal((svg.match(/h1\.02v1\.02h-1\.02z/g) || []).length > lit, true, 'every lit pixel and its rim are drawn');
}
assert.equal(portraitArt(DRAC), DRAC_ART, 'original Drac portrait is retained');
assert(TOWNS.every(t => !('color' in t)), 'a town\'s colour is its accent in select-cards.css (--town), never a bare catalogue value');
const memory = new Map(), store = { get: k => memory.get(k) ?? null, set: (k, v) => memory.set(k, v) };
assert.equal(rememberedLevel(store, MULASSA.id), 1);
rememberLevel(store, MULASSA.id, 2); assert.equal(rememberedLevel(store, MULASSA.id), 2);
assert.equal(rememberedLevel(store, 'another'), 1, 'memory belongs to the figure');
for (const value of ['-1', '3', 'NaN', '1.5', '']) { memory.set('level-mulassa-valls', value); assert.equal(rememberedLevel(store, MULASSA.id), 1); }
{ // the new figure (its trait) stays new until a record of it at any level, and only it
  const m = new Map(), fresh = { get: k => m.get(k) ?? null, set: (k, v) => m.set(k, v) };
  assert(isNovelty(fresh, BOU) && !isNovelty(fresh, MULASSA) && !isNovelty(fresh, DRAC), 'only the Bou is new');
  saveFigureRecord(fresh, BOU, 2, 0.8, 1000, 40);
  assert(!isNovelty(fresh, BOU), 'a record on any level ends it');
  const w = new Map(), seen = { get: k => w.get(k) ?? null, set: (k, v) => w.set(k, v) };
  markSeen(seen, MULASSA); assert.equal(w.size, 0, 'a figure without the trait stores nothing');
  markSeen(seen, BOU); assert(!isNovelty(seen, BOU), 'watching the ball or free play ends it, with no record');
}
assert.equal(recordKey(MULASSA, 2), 'record-points-mulassa-v3-2', 'each Mulassa score version has its own record namespace');
assert.equal(sourceCatalog.figures.find(f => f.id === 'nans-valls').music, 'Francesc Sans', 'pending Valls figures credit their own music');
const pendingName = id => sourceCatalog.figures.find(f => f.id === id);
for (const [id, verb] of [['gegants-ciutat-valls', 'surtin'], ['nans-valls', 'surtin'], ['mulassa-solsona', 'surtin'], ['aliga-solsona', 'surtin'], ['boja-vilanova', 'surti'], ['drac-vilanova', 'surti'], ['guites-berga', 'surtin'],
  ['os-trabucaires-valls', 'surti'], ['diables-valls', 'surti'], ['cavallets-valls', 'surti'], ['gegants-mulassa-reus', 'surti'], ['gegants-bojos-solsona', 'surtin'], ['basilisc-valls', 'surti'], ['aliga-valls', 'surti'], ['cucafera-tarragona', 'surti']]) {
  assert.match(heartCall(pendingName(id)).title, new RegExp(`^Vols que ${verb} a la plaça`), `${id}: the verb agrees with its name`);
}

const html = readFileSync(new URL('../../../tap/index.html', import.meta.url), 'utf8');
assert(!html.includes('id="select-free"') && /<button id="free" class="round-btn"[^>]*aria-label="Tots els jocs"/.test(html), 'the corner button «Tots els jocs» opens the games menu');
assert(!html.includes('id="soon-menu"'), 'no legacy soon-menu sheet');
assert.match(html, /href="mailto:holi@mulassa.cat"/);

{ // every town carries its arms, each copy with its own clip id, and photo-mode avatar accents in select-cards.css
  for (const t of TOWNS) assert.match(escutSvg(t.id), /^<svg class="escut"[^>]*aria-hidden="true"/, `${t.name}: escut`);
  const ids = TOWNS.flatMap(t => [escutSvg(t.id), escutSvg(t.id)]).map(svg => svg.match(/clipPath id="([^"]+)"/)[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(escutSvg('nowhere'), '');
  const css = selectCss();
  const accent = { valls: '#c8202f', solsona: '#0b8fa8', tarragona: '#8a3d9a', reus: '#8b5e3c', vilanova: '#10ade3', barcelona: '#b659a2', berga: '#16306b', olot: '#8e2a5c', vilafranca: '#00b09a', lleida: '#6d1a2d', terrassa: '#8d68c0', manresa: '#2a63b5', montblanc: '#5f9205', girona: '#3f86b5', molins: '#c55f12', 'sant-sadurni': '#c49a25', mataro: '#227702', tortosa: '#0e985b', sineu: '#696708', vinaros: '#5c52b4', castello: '#397f69', bao: '#00717a', fraga: '#76628f',
    campos: '#a52784', 'bisbal-emporda': '#bd5354', cardedeu: '#759cdd', 'artesa-lleida': '#b37f00', valencia: '#1d4f9c', andratx: '#4a6f95', prada: '#893c20', denia: '#2548c5', 'sant-joan': '#2b78d2', 'sant-julia': '#e8731c' };
  assert.deepEqual(Object.keys(accent).sort(), TOWNS.map(t => t.id).sort(), 'every town has an accent');
  for (const [town, colour] of Object.entries(accent)) {
    assert(css.includes(`#photo-figs .pf[data-town="${town}"] { --town: ${colour}; }`), `${town}: photo avatar accent ${colour}`);
  }
  assert.match(css, /--t: oklch\(from var\(--town\) \.42 min\(c, \.1\) h\)/, 'accent at one lightness, chroma capped');
  assert.match(css, /\[data-town\]:not\(\[data-town="el-teu-poble"\]\) \{ --t: color-mix\(in srgb, var\(--town\) /, 'a fallback without relative colours');
  assert(!css.includes(`[data-town="${INVITE_TOWN.id}"] { --town`), 'the invitation has no accent: the neutral tint');
  const cells = f => { const b = !playable(f) && silhouetteBox(f.id); return b ? [b[0] - 2, b[1] - 2] : [portraitArt(f)[0].length, portraitArt(f).length]; };
  assert(Math.max(...FIGURES.map(f => cells(f)[0])) === 18 && Math.max(...FIGURES.map(f => cells(f)[1])) === 14, 'the reference divisors match the biggest portrait');
  for (const f of [...FIGURES, INVITE]) assert(STAND[f.id] > 0 && STAND[f.id] <= 1.2 && portraitStand(f) === STAND[f.id], `${f.id}: its own stand beside the gegants (?sizes output pastes over STAND)`);
  assert.deepEqual([clampStand(0), clampStand(0.734), clampStand(9)], [0.2, 0.73, 1.2], '?sizes keeps two decimals within its range');
  assert(portraitStand(FIGURES.find(f => f.id === 'gegants-ciutat-valls')) > portraitStand(MULASSA) && portraitStand(MULASSA) > portraitStand(FIGURES.find(f => f.id === 'cavallets-valls')), 'gegants > mulassa > cavallets');
}

// The catalogue's `plural` flag agrees with what the names read as.
const wasPlural = figure => / i /.test(figure.name) || /^\S{3,}s(?=\s|$)/.test(figure.fullName || figure.name);
for (const figure of sourceCatalog.figures) assert.equal(heartCall(figure).title, `Vols que ${wasPlural(figure) ? 'surtin' : 'surti'} a la plaça?`, figure.id);
for (const figure of sourceCatalog.figures) assert.equal(heartCall({ ...figure, name: 'Noms canviats', fullName: 'Altres noms' }).title, heartCall(figure).title, 'grammar is keyed by ID, never inferred from names');
console.log('catalog, portraits, town arms, accents and per-figure records ok');
