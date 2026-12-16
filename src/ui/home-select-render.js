// Pure HTML builders for the 3-step home selector (Cançons | Figures -> next -> Dificultat).
import { FIGURES, MULASSA, townOf, locationOf, playable, portraitArt, portraitPalette, portraitStand } from '../game/figures.js';
import { traitsOf } from '../figures/index.js';
import { DIFFS } from '../game/chart.js';
import { songById } from '../game/figure-song.js';
import { starsFor } from '../game/progress.js';
import { SELECTOR_PORTRAITS, pendingSilhouette } from './selector-portraits.js';
import { silhouetteBox } from './pending-silhouettes.js';
import { entityHtml, cardEntityHtml } from './figure-entities.js';
import { escutImg } from './escuts.js';
import { escapeHtml, pixelSvg } from './select-strip.js';
import { rankText } from './select-standings.js';
import { songNoteSvg } from './song-covers.js';
import { num } from './sheet-kit.js';
import { tr } from '../i18n/messages.js';

export const HS_TXT = Object.freeze({
  get songsTitle() { return tr('ui.select.pickSong'); },
  get figuresTitle() { return tr('html.select.aria'); },
  get levelTitle() { return tr('ui.select.pickLevel'); },
  get badgeNew() { return tr('ui.select.newSong'); },
  get rankingTitle() { return tr('ui.standings.title'); },
  get yourRecord() { return tr('ui.select.yourRecord'); },
  get noRecord() { return tr('ui.standings.noRecord'); },
  get localOnly() { return tr('ui.select.localOnly'); },
  get listen() { return tr('ui.select.listen'); },
  get stop() { return tr('ui.select.stop'); },
  get back() { return tr('ui.select.back'); },
  get close() { return tr('ui.common.close'); },
  get change() { return tr('ui.select.change'); },
  get changeSong() { return tr('ui.select.changeSong'); },
  get changeFigure() { return tr('html.selectFiguresBack'); },
  get unplayed() { return tr('ui.select.unplayed'); },
  get play() { return tr('html.selectPlay'); },
  get unavailable() { return tr('ui.select.soonQ'); },
  get watch() { return tr('html.selectWatch'); },
  get walk() { return tr('html.howtoWalk'); },
  get howto() { return tr('html.howtoTitle'); },
  get allFigsBtn() { return tr('ui.select.showFigures'); },
  get allFigsTitle() { return tr('ui.select.allFigures'); },
  get selectFig() { return tr('ui.select.selectFigure'); },
  get available() { return tr('ui.select.available'); },
  playersCount: count => tr('ui.podium.count', { count, n: num(count) }),
  stars: n => tr('ui.level.stars', { n }),
  tempo: n => tr('ui.select.tempo', { n }),
});

export const HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.2 12.9a4.8 4.8 0 0 1 6.8-6.8l1 1 1-1a4.8 4.8 0 0 1 6.8 6.8z"/></svg>';
const BOARD_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V12h5v8M9 20V6h6v14M15 20v-6h5v6"/></svg>';
const PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7Z"/></svg>';
const STOP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
// Lucide gamepad-2, ISC licence (lucide.dev), as on the old selector's «Fes un tomb»
const EYE_SVG = '<svg class="stroke" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const PULSE_SVG = '<svg class="hs-meta-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l2.5-6 4 12 2.5-6H21"/></svg>';
const CLOCK_SVG = '<svg class="hs-meta-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const HELP_SVG = '<svg class="stroke" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/>'
  + '<path d="M9.5 9.5a2.6 2.6 0 0 1 5 1c0 1.7-2.5 2-2.5 3.5"/><circle cx="12" cy="17.2" r=".7" fill="currentColor" stroke="none"/></svg>';
const CLOSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
const LOCK_SVG = '<svg class="stroke" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const RING_SVG = '<svg class="hs-ring" viewBox="0 0 40 40" aria-hidden="true"><circle class="hs-ring-bg" cx="20" cy="20" r="18"/><circle class="hs-ring-fg" cx="20" cy="20" r="18"/></svg>';
export const NOTE_MINI_SVG = '<svg class="hs-auth-note" viewBox="0 0 24 24" aria-hidden="true">'
  + '<path d="M9 18V6l10-2v12" fill="none" stroke-width="2.4"/><circle cx="6.5" cy="18" r="2.8"/><circle cx="16.5" cy="16" r="2.8"/></svg>';

export const formatDur = sec => {
  const s = Math.max(0, Math.round(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const starsHtml = n => `<span class="hs-stars" aria-label="${escapeHtml(HS_TXT.stars(n))}">${'★'.repeat(n)}${n < 3 ? `<i>${'★'.repeat(3 - n)}</i>` : ''}</span>`;

export function bestOfSong(records) {
  let best = null, stars = 0;
  for (let l = 0; l < DIFFS.length; l++) {
    const r = records[l];
    if (!r) continue;
    const st = starsFor(r.quality ?? 0);
    if (st > stars) stars = st;
    if (!best || (r.score ?? 0) > (best.score ?? 0)) best = { ...r, level: l };
  }
  return { best, stars };
}

export function songCoverHtml(entry) {
  const [c1 = '#6e1e2b', c2 = '#3a1319'] = entry?.hero || [];
  return `<span class="hs-cover hs-cover-note" style="--hs-c1:${c1};--hs-c2:${c2}">${songNoteSvg(entry)}</span>`;
}

// a figure's art sits on its own dance's colours (the song card's hero), so the row and the song read as one
export const figHeroVars = f => { const [c1 = '#6e1e2b', c2 = '#3a1319'] = songById(f?.id)?.hero || []; return `--hs-c1:${c1};--hs-c2:${c2}`; };

function originParts(fig) {
  if (!fig) return null;
  const town = townOf(fig), where = locationOf(fig) || town?.name || '';
  const [place, comarca] = where.split(/\s*·\s*/);
  return { town, place: place || town?.name || '', comarca: comarca || '' };
}

function songOriginHtml(fig) {
  const parts = originParts(fig);
  if (!parts?.town) return '';
  const comarcaHtml = parts.comarca ? `<span class="hs-comarca">${escapeHtml(parts.comarca)}</span>` : '';
  return `<div class="hs-song-origin">`
    + `<span class="hs-origin-town">${escutImg(parts.town.id)}<b>${escapeHtml(parts.place)}</b>${comarcaHtml}</span>`
    + `<span class="hs-origin-ent">${cardEntityHtml(fig)}</span>`
    + '</div>';
}

export function songBoardHtml(entry, standing, records, { ranked = false } = {}) {
  const recs = Array.isArray(records) ? records : [];
  const { best } = Array.isArray(records) ? bestOfSong(recs) : { best: records };
  const hasOnline = (ranked && Boolean(entry.figureId)) || Boolean(standing?.rows?.length); // a songless board: only ?demo's made-up one
  const opens = hasOnline && Boolean(entry.figureId); // the full board exists only per figure
  const failed = standing === false;
  const rows = standing?.rows?.slice(0, 3) ?? [];
  const total = standing?.total ?? rows.length;
  const rightLabel = standing?.pos ? rankText(standing) : HS_TXT.playersCount(total);
  const right = hasOnline
    ? (failed ? '' : standing ? `${escapeHtml(rightLabel)}${opens ? ' ›' : ''}` : '…')
    : HS_TXT.localOnly;
  let body = '';
  if (hasOnline) {
    let inner = '';
    if (failed) {
      inner = `<p class="hs-empty">${escapeHtml(tr('ui.standings.loadFailed'))}</p>`;
    } else if (!standing) {
      inner = '<div class="hs-sk" aria-hidden="true"><span></span><span></span><span></span></div>';
    } else if (rows.length) {
      inner = rows.map((r, i) => {
        const diff = r.difficulty != null && DIFFS[r.difficulty]
          ? `<span class="hs-tr-lvl lvt${r.difficulty}">${DIFFS[r.difficulty].name}</span>`
          : '';
        return `<div class="hs-tr p${i + 1}${r.is_self ? ' self' : ''}"><span class="p">${i + 1}</span>`
          + `<span class="n">${escapeHtml(r.alias)}</span>${diff}<span class="s">${num(r.score)}</span></div>`;
      }).join('');
    } else {
      inner = `<p class="hs-empty">${escapeHtml(tr('ui.board.emptyTitle'))}</p>`;
    }
    body = `<div class="hs-board-body">${inner}</div>`;
  } else { // no ranking yet: the player's own record per level in its place, so every open card is the same height
    body = `<div class="hs-board-body">${DIFFS.map((d, i) => `<div class="hs-tr hs-tr-own"><span class="hs-tr-lvl lvt${i}">${d.name}</span>`
      + (recs[i] ? `${starsHtml(starsFor(recs[i].quality ?? 0))}<span class="s">${num(recs[i].score)}</span>` : '<span class="s none">–</span>')
      + '</div>').join('')}</div>`;
  }
  const pct = best?.quality != null ? ` (${Math.round(best.quality)}%)` : '';
  const bestStars = best ? starsFor(best.quality ?? 0) : 0;
  const mine = best
    ? `<span>${HS_TXT.yourRecord} · <span class="hs-lvl-tag lvt${best.level}">${DIFFS[best.level].name}</span>${pct}</span>`
      + `<span class="hs-mine-rt">${bestStars > 0 ? starsHtml(bestStars) : ''}<span class="val">${num(best.score)}</span></span>`
    : `<span>${HS_TXT.yourRecord}</span><span class="muted">${HS_TXT.noRecord}</span>`;
  const hdTag = opens ? 'button type="button" class="hs-hd hs-hd-btn" data-open-board' : 'div class="hs-hd"';
  const hdEnd = opens ? '</button>' : '</div>';
  return `<div class="hs-board"><${hdTag}>${BOARD_SVG}<span class="hs-hd-t">${HS_TXT.rankingTitle}</span><span class="r">${right}</span>${hdEnd}${body}<div class="hs-mine">${mine}</div></div>`;
}

export function songRowHtml(entry, { selected, isNew, best, records, standing, ranked, playing = false, previewProgress = 0, locked = false }) {
  const bpm = Math.round(entry.data?.bpm ?? 120);
  const totalSec = entry.data?.end ?? entry.data?.duration ?? 0;
  const dur = formatDur(totalSec);
  const fig = entry.figureId ? FIGURES.find(f => f.id === entry.figureId) ?? null : null;
  const [c1 = '#6e1e2b', c2 = '#3a1319'] = entry.hero || [];
  const accent = entry.accent || '#ffcf4f';
  const composer = entry.composerKey ? tr(entry.composerKey) : entry.composer;
  const badgeHtml = isNew ? `<span class="hs-chip-new">${HS_TXT.badgeNew}</span>` : '';
  const creditHtml = composer
    ? `<div class="hs-credit">${NOTE_MINI_SVG}<span class="hs-credit-t">${escapeHtml(composer)}${entry.year ? `<em>${escapeHtml(String(entry.year))}</em>` : ''}</span></div>`
    : '';
  const listenLbl = playing ? HS_TXT.stop : HS_TXT.listen;
  const pills = `<div class="hs-meta hs-meta-pills"><span class="hs-pill">${PULSE_SVG}${HS_TXT.tempo(bpm)}</span>`
    + `<span class="hs-pill">${CLOCK_SVG}${dur}</span></div>`;
  const prog = Math.min(1, Math.max(0, Number(previewProgress) || 0));
  const coverBtn = locked
    ? `<span class="hs-cover-btn hs-cover-locked" aria-hidden="true">${songNoteSvg(entry)}<span class="hs-play-badge hs-lock-badge">${LOCK_SVG}</span></span>`
    : `<button type="button" class="hs-cover-btn${playing ? ' playing' : ''}" data-preview-song="${escapeHtml(entry.id)}"`
      + ` style="--prog:${prog.toFixed(4)}" aria-pressed="${playing}" aria-label="${escapeHtml(listenLbl)} · ${escapeHtml(entry.title)}">`
      + `${songNoteSvg(entry)}<span class="hs-play-badge">${RING_SVG}${playing ? STOP_SVG : PLAY_SVG}</span></button>`;

  const head = `<div class="hs-song-head hs-song-hero"><div class="hs-song-info">`
    + `<div class="hs-title-line"><b class="t">${escapeHtml(entry.title)}</b>${badgeHtml}</div>`
    + `${creditHtml}${pills}</div>${coverBtn}</div>`;

  const originHtml = songOriginHtml(fig);
  const watchBtn = fig
    ? `<button type="button" class="hs-card-btn hs-watch-btn" data-watch-song="${escapeHtml(entry.id)}">${EYE_SVG}<span>${HS_TXT.watch}</span></button>`
    : '';
  const actsHtml = fig ? `<div class="hs-song-acts">${originHtml}${watchBtn}</div>` : '';
  const body = selected && !locked
    ? `<div class="hs-song-body${fig ? '' : ' hs-bare'}">${actsHtml}`
      + `<div class="hs-open">${songBoardHtml(entry, standing, records ?? best, { ranked })}</div></div>`
    : '';

  const cls = `hs-song${selected && !locked ? ' on' : ''}${locked ? ' locked' : ''}`;
  const dataAttr = locked ? `data-locked-song="${escapeHtml(entry.id)}"` : `data-song-id="${escapeHtml(entry.id)}"`;
  return `<div class="${cls}" role="option" tabindex="${selected || locked ? 0 : -1}" aria-selected="${selected && !locked}" ${dataAttr}`
    + ` style="--hs-c1:${c1};--hs-c2:${c2};--hs-accent:${accent}">${head}${body}</div>`;
}

export function startSwitchHtml(startBy) {
  const isSong = startBy === 'songs';
  return `<span class="hs-sw-lead">${escapeHtml(tr('ui.select.startLead'))}</span>`
    + `<div class="hs-sw" role="tablist" aria-label="${escapeHtml(tr('ui.select.startOrder'))}">`
    + `<button type="button" class="hs-sw-btn${isSong ? ' on' : ''}" role="tab" aria-selected="${isSong}" data-start-by="songs">${escapeHtml(tr('ui.select.startSong'))}</button>`
    + `<button type="button" class="hs-sw-btn${!isSong ? ' on' : ''}" role="tab" aria-selected="${!isSong}" data-start-by="figures">${escapeHtml(tr('ui.select.startFigure'))}</button>`
    + '</div>';
}

export function compatModalHtml(songEntry, currentFig, songFig, altSong) {
  const withArticle = f => f ? tr(`ui.board.withArticle.${traitsOf(f.id).article}`, { name: f.name }) : '';
  const figure = withArticle(currentFig);
  const owner = withArticle(songFig);
  const song = songEntry?.title || '';
  const dance = (song, figure) => escapeHtml(tr('ui.select.compatDance', { song, figure }));
  const body = tr('ui.select.compatBody', { song, owner, figure });
  const switchFigBtn = songFig
    ? `<button type="button" class="btn btn-primary" data-compat-use-song="${escapeHtml(songEntry.id)}">${dance(song, owner)}</button>`
    : '';
  const altSongBtn = altSong
    ? `<button type="button" class="btn btn-secondary" data-compat-alt-song="${escapeHtml(altSong.id)}">${dance(altSong.title || '', figure)}</button>`
    : '';
  return `<button type="button" class="sheet-x" data-compat-close aria-label="${escapeHtml(HS_TXT.close)}">${CLOSE_SVG}</button>`
    + `<h2>${escapeHtml(tr('ui.select.compatTitle'))}</h2>`
    + `<p class="hs-compat-copy">${escapeHtml(body)}</p>`
    + `<div class="sheet-actions">${switchFigBtn}${altSongBtn}</div>`;
}

const svgImg = svg => svg.startsWith('<svg')
  ? `<img class="hs-por-svg" src="data:image/svg+xml,${encodeURIComponent(svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))}" alt="" decoding="async">`
  : svg;

export function figureArtHtml(f) {
  if (SELECTOR_PORTRAITS[f.id]) return svgImg(SELECTOR_PORTRAITS[f.id]);
  if (f.thumbnail) return `<img class="hs-por-img" src="${escapeHtml(f.thumbnail)}" alt="" loading="lazy" decoding="async">`;
  return playable(f) ? pixelSvg(portraitArt(f), portraitPalette(f), '#2a1a10') : svgImg(pendingSilhouette(portraitArt(f)));
}

// Each portrait at its real size beside the others, standing on one floor (production's strip did the same, select-cards.css).
// --fw: the drawing's width over the height of a figure that fills the card; --foot: the share of it below the soles.
// The playable row fills with the Mulassa, its tallest; the pending grid with the gegants.
export function artVars(f, isLive) {
  const art = portraitArt(f), grid = silhouetteBox(f.id) ?? (SELECTOR_PORTRAITS[f.id] ? null : [art[0].length + 2, art.length + 2]);
  const [w, body, foot] = grid ? [grid[0], grid[1] - 2, 1] : [160, 100, 8];
  const stand = isLive ? portraitStand(f) / portraitStand(MULASSA) : portraitStand(f);
  return `--fw:${(stand * w / body).toFixed(3)};--foot:${(foot / w).toFixed(3)}`;
}

export function allFiguresBtnHtml() {
  return `<button type="button" class="hs-all-toggle" data-open-all-figs><span>${HS_TXT.allFigsBtn}</span><span class="hs-all-chev" aria-hidden="true">›</span></button>`;
}

export function figureRowsHtml(liveFigs, { selectedId, hearts }) {
  const rows = liveFigs.map(f => {
    const on = f.id === selectedId, town = townOf(f), where = locationOf(f) || town?.name || '';
    const count = hearts?.count(f.id) ?? 0, mine = hearts?.mine(f.id) ?? false;
    const heartBtn = `<button type="button" class="hs-row-heart${mine ? ' mine' : ''}${count > 0 ? ' has' : ''}" data-heart-id="${escapeHtml(f.id)}"`
      + ` aria-pressed="${mine}" aria-label="${escapeHtml(f.fullName || f.name)}">${HEART_SVG}<span>${count > 0 ? count : ''}</span></button>`;
    const townHtml = town ? `${escutImg(town.id)}<span>${escapeHtml(where)}</span>` : '';
    const entHtml = `<div class="hs-fig-row-entity">${entityHtml(f)}</div>`;
    return `<div class="hs-fig-row${on ? ' on' : ''}" role="option" tabindex="${on ? 0 : -1}" aria-selected="${on}" data-fig-id="${escapeHtml(f.id)}"`
      + ` style="--town:${town?.color || '#c8202f'};${figHeroVars(f)}">`
      + `<div class="hs-fig-row-art" style="${artVars(f, true)}">${figureArtHtml(f)}</div>`
      + `<div class="hs-fig-row-info"><b class="t">${escapeHtml(f.fullName || f.name)}</b><div class="hs-fig-row-town">${townHtml}</div>${entHtml}</div>`
      + `<div class="hs-rt">${heartBtn}</div>`
      + '</div>';
  }).join('');
  return `${rows}${allFiguresBtnHtml()}`;
}

// Another row chosen in a list already painted: only its mark moves (writing the whole list again restyles and repaints every row). False: no such row.
export function markPicked(listEl, attr, id) {
  const rows = [...listEl.querySelectorAll?.(`[${attr}]`) ?? []], picked = rows.find(r => r.getAttribute(attr) === id);
  for (const r of picked ? rows : []) { r.classList.toggle('on', r === picked); r.setAttribute('aria-selected', String(r === picked)); }
  return picked ?? null;
}

export function levelCardsHtml(records, selectedLevel) {
  const cards = DIFFS.map((d, l) => {
    const rec = records[l], on = l === selectedLevel;
    const st = rec ? starsFor(rec.quality ?? 0) : 0;
    const sub = rec ? `${HS_TXT.yourRecord} · <strong>${num(rec.score)}</strong>` : HS_TXT.unplayed;
    return `<button type="button" class="hs-lvl l${l}${on ? ' on' : ''}" data-level="${l}" aria-pressed="${on}">`
      + `<b>${d.name}</b><span class="sub">${sub}</span>${starsHtml(st)}</button>`;
  }).join('');
  return `${cards}<div class="hs-lvl-foot"><button type="button" class="hs-howto-btn" data-open-howto>${HELP_SVG}<span>${HS_TXT.howto}</span></button></div>`;
}

export function summaryBarHtml(entry, figure, step, startBy = 'songs') {
  const bpm = Math.round(entry.data?.bpm ?? 120), dur = formatDur(entry.data?.end ?? entry.data?.duration ?? 0);
  const town = townOf(figure);
  const songRow = `<div class="hs-pick-row">${songCoverHtml(entry)}<div class="info"><b class="t">${escapeHtml(entry.title)}</b>`
    + `<div class="hs-meta"><span><b>${HS_TXT.tempo(bpm)}</b></span><span>${dur}</span></div></div>`
    + `<button type="button" class="btn btn-secondary hs-sm" data-goto="songs" aria-label="${escapeHtml(HS_TXT.changeSong)}">${HS_TXT.change}</button></div>`;
  const figCanChange = startBy === 'figures' || !entry.figureId;
  const figChange = figCanChange
    ? `<button type="button" class="btn btn-secondary hs-sm" data-goto="figures" aria-label="${escapeHtml(HS_TXT.changeFigure)}">${HS_TXT.change}</button>`
    : '';
  const figRow = `<div class="hs-pick-row"><span class="hs-fig-thumb" style="--town:${town?.color || '#c8202f'};${figHeroVars(figure)}">${figureArtHtml(figure)}</span>`
    + `<div class="info"><b class="t">${escapeHtml(figure.fullName || figure.name)}</b>`
    + `<div class="hs-meta"><span>${escapeHtml(locationOf(figure) || town?.name || '')}</span></div></div>${figChange}</div>`;
  if (step === 2) return `<div class="hs-picked">${startBy === 'figures' ? figRow : songRow}</div>`;
  return `<div class="hs-picked">${startBy === 'figures' ? `${figRow}${songRow}` : `${songRow}${figRow}`}</div>`;
}
