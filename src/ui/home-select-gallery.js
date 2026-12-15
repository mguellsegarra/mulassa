// «Totes les figures»: the gallery of every figure by town and its detail panel (#hs-modal, home-select-modal.js).
import { FIGURES, TOWNS, townOf, locationOf, playable, pendingStatus, heartCall, heartThanks, inviteText } from '../game/figures.js';
import { MATERIALS, progressOf } from '../game/figure-progress.js';
import { entityHtml } from './figure-entities.js';
import { escutImg } from './escuts.js';
import { escapeHtml } from './select-strip.js';
import { HS_TXT, HEART_SVG, NOTE_MINI_SVG, figureArtHtml } from './home-select-render.js';
import { tr } from '../i18n/messages.js';

const GALLERY_GH_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2'
  + 'c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 '
  + '0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.1 '
  + '0 4.6-2.8 5.6-5.5 5.9.5.4.9 1.1.9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3"/></svg>';
const GALLERY_ITEM = { photos: 'photos', score: 'score', video: 'dance', choreography: 'choreography' };

export function figureGroups() {
  const groups = TOWNS.map(t => ({ town: t, figs: FIGURES.filter(f => f.town === t.id) })).filter(g => g.figs.length);
  groups.sort((a, b) => Number(b.figs.some(playable)) - Number(a.figs.some(playable)));
  return groups;
}

export function allFiguresModalListHtml(groups, { selectedId, hearts, townId = 'all' }) {
  const allFigs = [];
  for (const { town, figs } of groups) {
    if (townId !== 'all' && town.id !== townId) continue;
    for (const f of figs) allFigs.push({ f, town });
  }
  const live = allFigs.filter(({ f }) => playable(f));
  const pend = allFigs.filter(({ f }) => !playable(f));

  const cardHtml = ({ f, town }, isLive) => {
    const on = f.id === selectedId;
    const count = hearts?.count(f.id) ?? 0, mine = hearts?.mine(f.id) ?? false;
    const heart = `<span class="hs-m-heart${mine ? ' mine' : ''}${count > 0 ? ' has' : ''}">${HEART_SVG}${count > 0 ? `<span>${count}</span>` : ''}</span>`;
    return `<button type="button" class="hs-m-card${isLive ? ' live' : ' pend'}${on ? ' on' : ''}" data-modal-fig="${escapeHtml(f.id)}"`
      + ` aria-selected="${on}" style="--town:${town.color || '#c8202f'}">`
      + `<span class="hs-m-card-art">${figureArtHtml(f)}</span>`
      + `<span class="hs-m-card-ft">`
      + `<b class="hs-m-card-name">${escapeHtml(f.name)}</b>`
      + `<span class="hs-m-card-meta"><span class="hs-m-card-town">${escutImg(town.id)}<span>${escapeHtml(town.name)}</span></span>${heart}</span>`
      + '</span></button>';
  };

  let html = '';
  if (live.length) html += `<div class="hs-m-live-grid">${live.map(x => cardHtml(x, true)).join('')}</div>`;
  if (pend.length) html += `<div class="hs-m-pend-grid">${pend.map(x => cardHtml(x, false)).join('')}</div>`;

  const activeTown = townId !== 'all' ? groups.find(g => g.town.id === townId)?.town : null;
  const prompt = activeTown
    ? tr('ui.select.missingTownFigure', { town: activeTown.name })
    : tr('ui.select.missingFigure');
  html += `<div class="hs-m-invite-bar"><span>${escapeHtml(prompt)}</span>`
    + `<button type="button" class="btn btn-secondary hs-m-inv-btn" data-pend-propose>${escapeHtml(tr('figures.invite.action'))}</button></div>`;
  return html;
}

export function modalDetailHtml(f, hearts) {
  if (!playable(f)) return pendingPanelHtml(f, hearts, { big: true });
  const town = townOf(f), where = locationOf(f);
  const on = hearts?.mine(f.id) ?? false, n = hearts?.count(f.id) ?? (on ? 1 : 0);
  const call = heartCall(f), thanks = heartThanks(f, n);
  const loveBtn = on ? thanks.title : call.sub;
  const songLine = f.song
    ? `<div class="hs-m-song-info">${NOTE_MINI_SVG}<div><b>${escapeHtml(f.song)}</b>`
      + `${f.composer ? `<span>${escapeHtml(f.composer)}${f.year ? ` ${escapeHtml(String(f.year))}` : ''}</span>` : ''}</div></div>`
    : '';
  return `<div class="hs-pend-panel big hs-live-detail" style="--town:${town?.color || '#c8202f'}">`
    + `<div class="hs-pend-hero live">${figureArtHtml(f)}</div>`
    + pendHeadHtml(f, where)
    + songLine
    + `<div class="hs-pend-love"><div class="sheet-actions hs-pend-acts">`
    + `<button type="button" class="btn btn-primary" data-pick-modal-fig="${escapeHtml(f.id)}"><span>${HS_TXT.selectFig}</span></button>`
    + `<button type="button" class="btn btn-secondary${on ? ' hs-liked' : ''}" data-heart-id="${escapeHtml(f.id)}" aria-pressed="${on}">`
    + `${HEART_SVG}<span>${n > 0 ? `${n} · ` : ''}${escapeHtml(loveBtn)}</span></button>`
    + '</div></div></div>';
}

const pendHeadHtml = (f, where) => {
  const town = townOf(f);
  return `<div class="hs-pend-head"><h2>${escapeHtml(f.fullName || f.name)}</h2>`
    + `<div class="hs-pend-meta">${where && town ? `<span class="hs-pend-where">${escutImg(town.id)}${escapeHtml(where)}</span>` : ''}<span class="sel-entity">${entityHtml(f)}</span></div></div>`;
};

export function pendingPanelHtml(f, hearts, { big = false } = {}) {
  if (f.invite) {
    return `<div class="hs-pend-panel${big ? ' big' : ''}">`
      + `<h2>${escapeHtml(f.name)}</h2>`
      + `<p class="hs-pend-copy">${escapeHtml(inviteText())}</p>`
      + `<div class="sheet-actions hs-pend-acts"><button type="button" class="btn btn-primary" data-pend-propose>${escapeHtml(tr('figures.invite.action'))}</button></div>`
      + '</div>';
  }
  const { have, builder, status } = progressOf(f);
  const word = m => tr(`figures.pending.${GALLERY_ITEM[m]}`);
  const checks = [
    ...MATERIALS.map(m => ({ label: word(m), done: have.includes(m) })),
    { label: tr('figures.pending.builderHave'), done: Boolean(builder) },
  ];
  const checkHtml = `<ul class="hs-m-checks">${checks.map(c => `<li class="${c.done ? 'ok' : ''}"><i>${c.done ? '✓' : '○'}</i><span>${escapeHtml(c.label)}</span></li>`).join('')}</ul>`;
  const on = hearts?.mine(f.id) ?? false, n = hearts?.count(f.id) ?? (on ? 1 : 0);
  const call = heartCall(f), thanks = heartThanks(f, n);
  const loveLine = n ? `<span class="hs-love-n">${n}</span> ${escapeHtml(thanks.sub)}` : escapeHtml(call.title);
  const loveBtn = on ? thanks.title : call.sub;
  const where = locationOf(f);
  const acts = status === 'waiting'
    ? `<button type="button" class="btn btn-secondary" data-pend-help>${escapeHtml(tr('figures.pending.materialAction'))}</button>`
    : status === 'open'
      ? `<a class="btn btn-link btn-compact" href="https://github.com/mguellsegarra/mulassa-tap-tap-dance" target="_blank" rel="noopener">`
        + `${GALLERY_GH_SVG}<span>${escapeHtml(tr('html.aviatCode'))}</span></a>`
      : '';
  return `<div class="hs-pend-panel${big ? ' big' : ''}">`
    + (big ? `<div class="hs-pend-hero pend">${figureArtHtml(f)}</div>` : '')
    + pendHeadHtml(f, where)
    + `<div class="hs-pend-state"><p class="hs-pend-status">${escapeHtml(pendingStatus(f, status))}</p>${checkHtml}</div>`
    + `<div class="hs-pend-love"><p class="hs-love-line">${loveLine}</p><div class="sheet-actions hs-pend-acts">`
    + `<button type="button" class="btn ${on ? 'btn-secondary hs-liked' : 'btn-primary'}" data-heart-id="${escapeHtml(f.id)}" aria-pressed="${on}">`
    + `${HEART_SVG}<span>${escapeHtml(loveBtn)}</span></button>`
    + acts + '</div></div></div>';
}
