// Pure HTML builders for the 3-step home selector (Cançons | Figures -> next -> Dificultat).
import { FIGURES, TOWNS, townOf, locationOf, playable, pendingStatus, heartCall, heartThanks, inviteText, portraitArt, portraitPalette, INVITE } from '../game/figures.js';
import { MATERIALS, progressOf } from '../game/figure-progress.js';
import { DIFFS } from '../game/chart.js';
import { starsFor } from '../game/progress.js';
import { SELECTOR_PORTRAITS, pendingSilhouette } from './selector-portraits.js';
import { entityHtml } from './figure-entities.js';
import { escutImg } from './escuts.js';
import { escapeHtml, pixelSvg } from './select-strip.js';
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

// Classic eighth note (corxera, ♪): tilted oval notehead, stem and curved flag
const NOTE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v11.5A3.5 3.5 0 1 0 11 18V8h7V4z"/></svg>';
const HEART_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5 4.2 12.9a4.8 4.8 0 0 1 6.8-6.8l1 1 1-1a4.8 4.8 0 0 1 6.8 6.8z"/></svg>';
const BOARD_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V12h5v8M9 20V6h6v14M15 20v-6h5v6"/></svg>';
const PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7Z"/></svg>';
const STOP_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
// Lucide gamepad-2, ISC licence (lucide.dev), as on the old selector's «Fes un tomb»
const PAD_SVG = '<svg class="stroke" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h4M8 9v4M15 12h.01M18 10h.01"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59'
  + 'c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18'
  + 'c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z"/></svg>';
const EYE_SVG = '<svg class="stroke" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
const PULSE_SVG = '<svg class="hs-meta-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h4l2.5-6 4 12 2.5-6H21"/></svg>';
const CLOCK_SVG = '<svg class="hs-meta-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const HELP_SVG = '<svg class="stroke" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/>'
  + '<path d="M9.5 9.5a2.6 2.6 0 0 1 5 1c0 1.7-2.5 2-2.5 3.5"/><circle cx="12" cy="17.2" r=".7" fill="currentColor" stroke="none"/></svg>';
const GH_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2'
  + 'c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 '
  + '0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.1 '
  + '0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3"/></svg>';
const ITEM = { photos: 'photos', score: 'score', video: 'dance', choreography: 'choreography' };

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
  if (entry.cover) return `<span class="hs-cover" style="--img:url('${escapeHtml(entry.cover)}')"></span>`;
  return `<span class="hs-cover hs-cover-fest">${NOTE_SVG}</span>`;
}

export function songBoardHtml(entry, standing, best, { ranked = false } = {}) {
  const hasOnline = ranked && Boolean(entry.figureId);
  const failed = standing === false;
  const rows = standing?.rows?.slice(0, 3) ?? [];
  const total = standing?.total ?? rows.length;
  const right = hasOnline ? (failed ? '' : standing ? `${HS_TXT.playersCount(total)} ›` : '…') : HS_TXT.localOnly;
  let body = '';
  if (hasOnline) {
    let inner = '';
    if (failed) {
      inner = `<p class="hs-empty">${escapeHtml(tr('ui.standings.loadFailed'))}</p>`;
    } else if (!standing) {
      inner = '<div class="hs-sk" aria-hidden="true"><span></span><span></span><span></span></div>';
    } else if (rows.length) {
      inner = rows.map((r, i) => `<div class="hs-tr p${i + 1}${r.is_self ? ' self' : ''}"><span class="p">${i + 1}</span>`
        + `<span class="n">${escapeHtml(r.alias)}</span><span class="s">${num(r.score)}</span></div>`).join('');
    } else {
      inner = `<p class="hs-empty">${escapeHtml(tr('ui.board.emptyTitle'))}</p>`;
    }
    body = `<div class="hs-board-body">${inner}</div>`;
  }
  const mine = best
    ? `<span>${HS_TXT.yourRecord} · <span class="hs-lvl-tag lvt${best.level}">${DIFFS[best.level].name}</span></span><span class="val">${num(best.score)}</span>`
    : `<span>${HS_TXT.yourRecord}</span><span class="muted">${HS_TXT.noRecord}</span>`;
  const hdTag = hasOnline ? 'button type="button" class="hs-hd hs-hd-btn" data-open-board' : 'div class="hs-hd"';
  const hdEnd = hasOnline ? '</button>' : '</div>';
  return `<div class="hs-board"><${hdTag}>${BOARD_SVG}<span class="hs-hd-t">${HS_TXT.rankingTitle}</span><span class="r">${right}</span>${hdEnd}${body}<div class="hs-mine">${mine}</div></div>`;
}

export function songRowHtml(entry, { selected, isNew, best, standing, ranked, playing = false }) {
  const bpm = Math.round(entry.data?.bpm ?? 120);
  const dur = formatDur(entry.data?.end ?? entry.data?.duration ?? 0);
  const composer = entry.composerKey ? tr(entry.composerKey) : entry.composer;
  const badgeHtml = isNew ? `<span class="hs-chip-new">${HS_TXT.badgeNew}</span>` : '';
  // closed, the badge sits on the credit line so a long title keeps its width on a phone
  const badgeLow = !selected && composer;
  const badge = badgeLow ? '' : badgeHtml;
  const creditHtml = composer
    ? `<div class="hs-credit">${escapeHtml(composer)}${entry.year ? `<em>· ${escapeHtml(String(entry.year))}</em>` : ''}${badgeLow ? badgeHtml : ''}</div>`
    : '';
  const listenLbl = playing ? HS_TXT.stop : HS_TXT.listen;
  const listenBtn = `<button type="button" class="hs-card-btn hs-listen-btn${playing ? ' playing' : ''}" data-preview-song="${escapeHtml(entry.id)}"`
    + ` aria-pressed="${playing}" aria-label="${escapeHtml(listenLbl)} · ${escapeHtml(entry.title)}">`
    + `${playing ? STOP_SVG : PLAY_SVG}<span class="lbl">${listenLbl}</span></button>`;
  const watchBtn = entry.figureId
    ? `<button type="button" class="hs-card-btn hs-watch-btn" data-watch-song="${escapeHtml(entry.id)}">${EYE_SVG}<span>${HS_TXT.watch}</span></button>`
    : '';
  // free play: desktop only (home-select.css), beside «Mira el ball»; it walks the selected figure
  const walkBtn = entry.figureId
    ? `<button type="button" class="hs-card-btn hs-walk-btn" data-watch-song="${escapeHtml(entry.id)}" data-walk aria-label="${escapeHtml(HS_TXT.walk)}">${PAD_SVG}</button>`
    : '';
  const pills = `<div class="hs-meta hs-meta-pills"><span class="hs-pill">${PULSE_SVG}${HS_TXT.tempo(bpm)}</span>`
    + `<span class="hs-pill">${CLOCK_SVG}${dur}</span></div>`;
  const head = `<div class="hs-song-head">${songCoverHtml(entry)}`
    + `<div class="hs-song-info"><div class="hs-title-line"><b class="t">${escapeHtml(entry.title)}</b>${badge}</div>${creditHtml}${pills}</div>`
    + (selected ? '' : `<div class="hs-rt">${listenBtn}</div>`)
    + '</div>';
  const body = selected
    ? `<div class="hs-song-body"><div class="hs-song-acts">${listenBtn}${watchBtn}${walkBtn}</div>`
      + `<div class="hs-open">${songBoardHtml(entry, standing, best, { ranked })}</div></div>`
    : '';
  return `<div class="hs-song${selected ? ' on' : ''}" role="option" tabindex="${selected ? 0 : -1}"`
    + ` aria-selected="${selected}" data-song-id="${escapeHtml(entry.id)}">${head}${body}</div>`;
}

const svgImg = svg => svg.startsWith('<svg')
  ? `<img class="hs-por-svg" src="data:image/svg+xml,${encodeURIComponent(svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))}" alt="" decoding="async">`
  : svg;

export function figureArtHtml(f) {
  if (SELECTOR_PORTRAITS[f.id]) return svgImg(SELECTOR_PORTRAITS[f.id]);
  if (f.thumbnail) return `<img class="hs-por-img" src="${escapeHtml(f.thumbnail)}" alt="" loading="lazy" decoding="async">`;
  return playable(f) ? pixelSvg(portraitArt(f), portraitPalette(f), '#2a1a10') : svgImg(pendingSilhouette(portraitArt(f)));
}

export function figureGroups() {
  const groups = TOWNS.map(t => ({ town: t, figs: FIGURES.filter(f => f.town === t.id) })).filter(g => g.figs.length);
  groups.sort((a, b) => Number(b.figs.some(playable)) - Number(a.figs.some(playable)));
  return groups;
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
    return `<div class="hs-fig-row${on ? ' on' : ''}" role="option" tabindex="${on ? 0 : -1}" aria-selected="${on}" data-fig-id="${escapeHtml(f.id)}"`
      + ` style="--town:${town?.color || '#c8202f'}">`
      + `<div class="hs-fig-row-art">${figureArtHtml(f)}</div>`
      + `<div class="hs-fig-row-info"><b class="t">${escapeHtml(f.fullName || f.name)}</b><div class="hs-fig-row-town">${townHtml}</div></div>`
      + `<div class="hs-rt">${heartBtn}</div>`
      + '</div>';
  }).join('');
  return `${rows}${allFiguresBtnHtml()}`;
}

export function allFiguresModalListHtml(groups, { selectedId, hearts }) {
  let html = '';
  for (const { town, figs } of groups) {
    html += `<div class="hs-m-town">${escutImg(town.id)}<span>${escapeHtml(town.name)}</span></div>`;
    for (const f of figs) {
      const ok = playable(f), on = f.id === selectedId;
      const count = hearts?.count(f.id) ?? 0, mine = hearts?.mine(f.id) ?? false;
      html += `<button type="button" class="hs-m-row${ok ? ' live' : ''}${on ? ' on' : ''}" data-modal-fig="${escapeHtml(f.id)}" aria-selected="${on}" style="--town:${town.color || '#c8202f'}">`
        + `<span class="hs-m-th">${figureArtHtml(f)}</span>`
        + `<span class="hs-m-info"><b>${escapeHtml(f.name)}</b>${ok ? `<span class="hs-m-live">${HS_TXT.available}</span>` : ''}</span>`
        + `<span class="hs-m-heart${mine ? ' mine' : ''}${count > 0 ? ' has' : ''}">${HEART_SVG}${count > 0 ? `<span>${count}</span>` : ''}</span>`
        + '</button>';
    }
  }
  const invOn = selectedId === INVITE.id;
  html += `<div class="hs-m-town hs-m-town-sep"></div>`
    + `<button type="button" class="hs-m-row hs-m-invite${invOn ? ' on' : ''}" data-modal-fig="${escapeHtml(INVITE.id)}" aria-selected="${invOn}">`
    + `<span class="hs-m-th">${figureArtHtml(INVITE)}</span>`
    + `<span class="hs-m-info"><b>${escapeHtml(INVITE.name)}</b></span>`
    + '</button>';
  return html;
}

export function modalDetailHtml(f, hearts) {
  if (!playable(f)) return pendingPanelHtml(f, hearts, { big: true });
  const town = townOf(f), where = locationOf(f);
  const on = hearts?.mine(f.id) ?? false, n = hearts?.count(f.id) ?? (on ? 1 : 0);
  const call = heartCall(f), thanks = heartThanks(f, n);
  const loveBtn = on ? thanks.title : call.sub;
  return `<div class="hs-pend-panel big hs-live-detail" style="--town:${town?.color || '#c8202f'}">`
    + `<div class="hs-pend-hero live">${figureArtHtml(f)}</div>`
    + pendHeadHtml(f, where)
    + `<div class="hs-pend-love"><div class="sheet-actions hs-pend-acts">`
    + `<button type="button" class="btn btn-primary" data-pick-modal-fig="${escapeHtml(f.id)}"><span>${HS_TXT.selectFig}</span></button>`
    + `<button type="button" class="btn btn-secondary${on ? ' hs-liked' : ''}" data-heart-id="${escapeHtml(f.id)}" aria-pressed="${on}">`
    + `${HEART_SVG}<span>${n > 0 ? `${n} · ` : ''}${escapeHtml(loveBtn)}</span></button>`
    + '</div></div></div>';
}

const pendHeadHtml = (f, where) => `<div class="hs-pend-head"><h2>${escapeHtml(f.fullName || f.name)}</h2>`
  + `<div class="hs-pend-meta"><span class="sel-entity">${entityHtml(f)}</span>${where ? `<span class="hs-pend-where">${escapeHtml(where)}</span>` : ''}</div></div>`;

export function pendingPanelHtml(f, hearts, { big = false } = {}) {
  if (f.invite) {
    return `<div class="hs-pend-panel${big ? ' big' : ''}">`
      + `<h2>${escapeHtml(f.name)}</h2>`
      + `<p class="hs-pend-copy">${escapeHtml(inviteText())}</p>`
      + `<div class="sheet-actions hs-pend-acts"><button type="button" class="btn btn-primary" data-pend-propose>${escapeHtml(tr('figures.invite.action'))}</button></div>`
      + '</div>';
  }
  const { have, builder, agreement, status } = progressOf(f);
  const word = m => tr(`figures.pending.${ITEM[m]}`);
  const and = items => (items.length > 1 ? `${items.slice(0, -1).join(', ')}${tr('figures.pending.and')}${items.at(-1)}` : items[0]);
  const missing = [...MATERIALS.filter(m => !have.includes(m)).map(m => word(m).toLowerCase()), ...(builder ? [] : [tr('figures.pending.builderMissing')])];
  const had = [...have.map(m => word(m).toLowerCase()), ...(builder ? [tr('figures.pending.builderHave')] : []), ...(agreement ? [tr('figures.pending.agreement').toLowerCase()] : [])];
  const detail = status === 'waiting'
    ? (missing.length ? tr('figures.pending.missingLine', { list: `<b>${escapeHtml(and(missing))}</b>` }) : '')
    : (had.length ? `<b>${escapeHtml(tr('figures.pending.allIn'))}</b> ${escapeHtml(and(had))}` : '');
  const on = hearts?.mine(f.id) ?? false, n = hearts?.count(f.id) ?? (on ? 1 : 0);
  const call = heartCall(f), thanks = heartThanks(f, n);
  const loveLine = n ? `<span class="hs-love-n">${n}</span> ${escapeHtml(thanks.sub)}` : escapeHtml(call.title);
  const loveBtn = on ? thanks.title : call.sub;
  const where = locationOf(f);
  const acts = status === 'waiting'
    ? `<button type="button" class="btn btn-secondary" data-pend-help>${escapeHtml(tr('figures.pending.materialAction'))}</button>`
    : status === 'open'
      ? `<a class="btn btn-link btn-compact" href="https://github.com/mguellsegarra/mulassa-tap-tap-dance" target="_blank" rel="noopener">`
        + `${GH_SVG}<span>${escapeHtml(tr('html.aviatCode'))}</span></a>`
      : '';
  return `<div class="hs-pend-panel${big ? ' big' : ''}">`
    + (big ? `<div class="hs-pend-hero">${figureArtHtml(f)}</div>` : '')
    + pendHeadHtml(f, where)
    + `<div class="hs-pend-state"><p class="hs-pend-status">${escapeHtml(pendingStatus(f, status))}</p>`
    + `${detail ? `<p class="hs-pend-detail">${detail}</p>` : ''}</div>`
    + `<div class="hs-pend-love"><p class="hs-love-line">${loveLine}</p><div class="sheet-actions hs-pend-acts">`
    + `<button type="button" class="btn ${on ? 'btn-secondary hs-liked' : 'btn-primary'}" data-heart-id="${escapeHtml(f.id)}" aria-pressed="${on}">`
    + `${HEART_SVG}<span>${escapeHtml(loveBtn)}</span></button>`
    + acts + '</div></div></div>';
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

export function summaryBarHtml(entry, figure, step) {
  const bpm = Math.round(entry.data?.bpm ?? 120), dur = formatDur(entry.data?.end ?? entry.data?.duration ?? 0);
  const songRow = `<div class="hs-pick-row">${songCoverHtml(entry)}<div class="info"><b class="t">${escapeHtml(entry.title)}</b>`
    + `<div class="hs-meta"><span><b>${HS_TXT.tempo(bpm)}</b></span><span>${dur}</span></div></div>`
    + `<button type="button" class="btn btn-secondary hs-sm" data-goto="songs" aria-label="${escapeHtml(HS_TXT.changeSong)}">${HS_TXT.change}</button></div>`;
  if (step === 2) return `<div class="hs-picked">${songRow}</div>`;
  const town = townOf(figure);
  const figChange = entry.figureId
    ? ''
    : `<button type="button" class="btn btn-secondary hs-sm" data-goto="figures" aria-label="${escapeHtml(HS_TXT.changeFigure)}">${HS_TXT.change}</button>`;
  const figRow = `<div class="hs-pick-row"><span class="hs-fig-thumb" style="--town:${town?.color || '#c8202f'}">${figureArtHtml(figure)}</span>`
    + `<div class="info"><b class="t">${escapeHtml(figure.fullName || figure.name)}</b>`
    + `<div class="hs-meta"><span>${escapeHtml(locationOf(figure) || town?.name || '')}</span></div></div>${figChange}</div>`;
  return `<div class="hs-picked">${songRow}${figRow}</div>`;
}
