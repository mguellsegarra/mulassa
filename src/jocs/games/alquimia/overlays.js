import { t } from './i18n.js';
import { iconHtml, orbHtml as orb, tintOf, ESCUT } from './icons.js';
import { CAULDRON } from './art.js';
import { MAX, EVERY } from './hints.js';

// Discovery and book presentation share one overlay; progress stays with the game.
export function createAlchemyOverlays(overlay, fx, rules, getFound) {
  const { ingredientsOf } = rules;
  const nameOf = id => t(`item.${id}`);
  const factOf = id => { const key = `fact.${id}`, fact = t(key); return fact === key ? '' : fact; }; // none: t() reads the key
  const recipeText = (id, r = ingredientsOf(id)) => (r ? `${nameOf(r[0])} + ${nameOf(r[1])}` : t('base'));

  let recipeResize, seq = 0, burstTimers = [];
  const clearBursts = () => { burstTimers.forEach(clearTimeout); burstTimers = []; };
  // Wrapped flex rows keep spare width: trim the card to its longest painted text line.
  function fitBookRecipes() {
    const cards = [...overlay.querySelectorAll('.alq-recipe-chip')];
    cards.forEach(card => { card.style.width = ''; });
    const widths = cards.map(card => {
      const left = card.getBoundingClientRect().left, range = document.createRange();
      const text = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
      let right = left, node;
      while ((node = text.nextNode())) {
        range.selectNodeContents(node);
        for (const rect of range.getClientRects()) right = Math.max(right, rect.right);
      }
      return Math.min(card.getBoundingClientRect().width, Math.ceil(right - left + parseFloat(getComputedStyle(card).paddingRight)));
    });
    cards.forEach((card, i) => { card.style.width = `${widths[i]}px`; });
  }

  function showOverlay(html, tint = null) {
    seq++;
    clearBursts();
    recipeResize?.disconnect();
    overlay.innerHTML = html;
    overlay.style.setProperty('--tint', tint ?? '#ffd76a');
    overlay.style.display = '';
    fx.embers(false);
  }
  const closeOverlay = () => { seq++; clearBursts(); recipeResize?.disconnect(); overlay.style.display = 'none'; overlay.innerHTML = ''; fx.embers(true); };

  function showFound(id, pair) {
    const fact = factOf(id), local = rules.valls.includes(id);
    // «Ho has descobert tot!» belongs to the celebration card; a milestone gets its own gold banner, apart from the fact
    const m = rules.milestone(getFound(), id), [title, sub] = !m || m.key === 'complete' ? []
      : [t(m.key, { count: m.count }), m.left && t(m.left.key, { count: m.left.count })];
    const milestone = title ? `<div class="alq-milestone${local ? ' valls' : ''}">${local ? ESCUT : '<b>★</b>'}<div><strong>${title}</strong>${sub ? `<span>${sub}</span>` : ''}</div></div>` : '';
    showOverlay(`<div class="alq-rays"></div><div class="alq-found">
      <h2>${nameOf(id)}</h2>${orb(id)}<p class="alq-recipe">${recipeText(id, pair)}</p>
      ${milestone}${fact ? `<div class="alq-parch"><p>${fact}</p></div>` : ''}
      <button class="alq-btn" data-act="go">${t('go')}</button></div>`, tintOf(id));
    overlay.querySelector('[data-act="go"]').focus({ preventScroll: true });
    // offsets, not rects: the card is still animating in
    const card = overlay.querySelector('.alq-found'), big = card.querySelector('.orb');
    const y = card.offsetTop + big.offsetTop + big.offsetHeight / 2;
    overlay.querySelector('.alq-rays').style.top = `${y}px`;
    fx.burst(innerWidth / 2, y);
  }

  function showComplete(getRank) {
    const got = rules.progress(getFound());
    showOverlay(`<div class="alq-rays"></div><div class="alq-found alq-complete-card">
      <h2>${t('allFound')}</h2><span class="orb alq-complete-orb">${CAULDRON}</span>
      <p class="alq-recipe">${t('count', { a: rules.all.length, b: rules.all.length })}</p>
      <div class="alq-parch"><p><strong>${t('completeSub')}</strong></p>
        <div class="alq-complete-counts"><span>${got.general}/${rules.general.length}</span><span class="alq-complete-valls">${ESCUT}${got.valls}/${rules.valls.length}</span></div>
        <p class="alq-complete-rank" hidden></p></div>
      <button class="alq-btn" data-act="go">${t('go')}</button></div>`, '#ffd76a');
    overlay.querySelector('[data-act="go"]').focus({ preventScroll: true });
    const card = overlay.querySelector('.alq-found'), big = card.querySelector('.orb');
    const y = card.offsetTop + big.offsetTop + big.offsetHeight / 2;
    overlay.querySelector('.alq-rays').style.top = `${y}px`;
    fx.burst(innerWidth / 2, y);
    burstTimers.push(
      setTimeout(() => fx.burst(innerWidth * .3, y - 24), 220),
      setTimeout(() => fx.burst(innerWidth * .7, y - 16), 440),
    );
    const mine = seq;
    getRank?.().then(pos => {
      if (mine !== seq || !pos) return;
      const line = overlay.querySelector('.alq-complete-rank');
      if (!line) return;
      line.textContent = t('completeRank', { n: pos });
      line.hidden = false;
    }).catch(() => {});
  }

  const RESTART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M5.6 2.8v4.6h4.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // Wiping the book is rare and can't be undone: a quiet corner button, then a card that asks.
  function showBook(armed = false) {
    if (armed) return showOverlay(`<div class="alq-sheet alq-hints"><h2>${t('reset')}</h2><p>${t('resetSure')}</p>
      <div class="alq-actions"><button class="alq-btn alq-wipe" data-act="reset">${t('resetYes')}</button><button class="alq-btn" data-act="book">${t('resetNo')}</button></div></div>`);
    const got = rules.progress(getFound()), missing = rules.general.length - got.general, missingValls = rules.valls.length - got.valls;
    const entries = getFound().map(id => {
      const fact = factOf(id), ingredients = ingredientsOf(id);
      const recipe = ingredients
        ? ingredients.map(i => `<span class="alq-ingredient"><span class="alq-mini">${iconHtml(i)}</span>${nameOf(i)}</span>`).join('<span class="alq-plus">+</span>')
        : t('base');
      return `<div class="alq-entry">${orb(id)}<div><strong>${nameOf(id)}</strong><span class="alq-recipe-chip${ingredients ? '' : ' base'}">${recipe}</span></div>${fact ? `<p>${fact}</p>` : ''}</div>`;
    }).join('');
    const foot = missing || missingValls
      ? `<p class="alq-missing">${missing ? t('missing', { count: missing }) : t('missingValls', { count: missingValls })}</p>`
      : `<p class="alq-missing alq-complete-note">${t('allFound')}</p>`;
    showOverlay(`<div class="alq-sheet"><button class="alq-corner" data-act="arm" aria-label="${t('reset')}">${RESTART}</button><h2>${t('book')}</h2><div class="alq-list">${entries}</div>
      ${foot}<div class="alq-actions one"><button class="alq-btn" data-act="go">${t('go')}</button></div></div>`);
    fitBookRecipes();
    recipeResize = new ResizeObserver(fitBookRecipes);
    recipeResize.observe(overlay);
  }

  function showHints(end, credits, wait) {
    showOverlay(`<div class="alq-sheet alq-hints"><h2>${t('hintsTitle')}</h2>${end ? `<p>${t('hintsEnd')}</p>` : ''}
      <p>${t('hintsHow', { max: MAX, min: EVERY / 60e3 })}</p>
      <p>${t('hintsRank')}</p>
      ${credits ? '' : `<p><strong>${t('hintEmpty', { wait })}</strong></p>`}
      <button class="alq-btn" data-act="go">${t('hintsOk')}</button></div>`);
  }

  return { showOverlay, closeOverlay, showFound, showComplete, showBook, showHints };
}
