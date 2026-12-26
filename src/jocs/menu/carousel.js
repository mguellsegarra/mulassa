// The launcher's row of cards: the chosen card fills the hero above (on a phone, the one on the left). Touching a card only
// chooses it, so nobody starts a game by accident; «Juga» in the hero plays (main.js, with chosen()).
import { setupHeroVideo } from './hero-video.js';
import { keyboardNav } from '#plassa/focus.js';
import { localHref } from '#plassa/locale.js';
export function setupGamesCarousel(doc = document) {
  const by = id => doc.getElementById(id), row = by('games-grid'), hero = by('games-hero');
  const cards = [...row.querySelectorAll('[data-game]')];
  const heroName = by('games-hero-name'), heroDesc = by('games-hero-desc'), heroPlay = by('games-hero-play');
  let on = -1, aim = -1, wheelAt = 0, drag = null, dragged = false, stillTurn = 0, syncQueued = 0;

  const wide = matchMedia('(min-width: 848px)'), art = by('games-hero-art');
  const clip = setupHeroVideo({ video: by('games-hero-video'), wide });
  // Decode the new poster before blending it over the previous game. On a phone only the upright poster is needed.
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let finishFade;
  const showStill = () => {
    const card = cards[on], turn = ++stillTurn; // only the latest request's decode may write: an older, slower one would put a past game's picture back
    if (!card) return;
    const src = card.querySelector('img').getAttribute('src'), poster = clip.poster(card);
    const url = wide.matches ? poster ?? card.dataset.hero ?? src : poster ?? src, probe = new Image();
    const still = wide.matches ? art : by('games-hero-back');
    const put = () => {
      still.src = url;
      clip.show(card);
    };
    probe.src = url;
    const reveal = decoded => {
      if (turn !== stillTurn) return;
      finishFade?.(false); // a blend cut short by this game: its poster goes, its game is never put under the hero
      if (!decoded || !still.src || reduced()) { put(); return; }
      // Fade the decoded poster over the current visual. Both share one mask, even while they overlap.
      probe.className = 'incoming';
      // a game with no clip: the still under it drifts (style.css), so the poster drifts in step with it, from where the still is
      // (from the start when a clip stopped it): drawn flat, the picture jumped 12-30% in scale as the fade ended
      if (!clip.poster(card)) { probe.classList.add('drift'); const t = still.getAnimations?.()[0]?.currentTime; if (t) probe.style.animationDelay = `-${t}ms`; }
      by('games-hero-media').append(probe);
      const fade = probe.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      const end = finishFade = done => {
        fade.onfinish = finishFade = null;
        fade.cancel();
        if (!done) { probe.remove(); return; }
        put();
        // the still shows its old picture until its new src decodes (iOS: a frame or more): the previous game flashed back
        // behind the new one at the fade's end. The faded-in poster covers it until then.
        Promise.resolve(still.decode?.()).catch(() => {}).then(() => probe.remove());
      };
      fade.onfinish = () => end(true);
    };
    (probe.decode?.() ?? Promise.resolve()).then(() => reveal(true), () => reveal(false));
  };
  wide.addEventListener?.('change', () => { showStill(); if (on >= 0) goTo(on, false); }); // the row keeps the chosen card across the breakpoint
  // ready before a change of game, once the first clip plays: on a slow network they would hold it back
  by('games-hero-video')?.addEventListener?.('playing', () => {
    for (const card of cards) { const poster = clip.poster(card); if (poster) new Image().src = poster; }
  }, { once: true });
  const choose = i => {
    if (i === on) return;
    on = i;
    cards.forEach((card, k) => { card.classList.toggle('on', k === on); card.tabIndex = k === on ? 0 : -1; }); // Tab enters the row on the chosen card, not the first
    const card = cards[on];
    hero.dataset.game = card.dataset.game; // its colour (style.css)
    hero.classList.toggle('soon', 'soon' in card.dataset); // nothing to play yet: no «Juga»
    showStill();
    const href = card.getAttribute('href'); // «Juga» links to the chosen game; a surprise card has none
    if (href) heroPlay.setAttribute('href', localHref(href)); else heroPlay.removeAttribute('href');
    heroName.textContent = card.querySelector('.sel-card-name').textContent;
    heroDesc.textContent = card.querySelector('.game-desc').textContent;
  };
  // the card whose snap position is nearest: the first card rests short of the others (it cannot go --peek in), so comparing
  // edges flipped the hero to the second game halfway before the snap went back to the first
  const sync = () => {
    if (fits()) return; // nothing scrolls: a clamp on resize must not choose
    const pad = parseFloat(getComputedStyle(row).scrollPaddingLeft) || 0, max = row.scrollWidth - row.clientWidth;
    let best = 0, least = Infinity;
    cards.forEach((card, i) => {
      const gap = Math.abs(Math.max(0, Math.min(max, card.offsetLeft - pad)) - row.scrollLeft);
      if (gap < least) { least = gap; best = i; }
    });
    if (aim >= 0) { if (best === aim) aim = -1; return; } // a move under way already chose its card
    if (row.scrollLeft >= max - 1 && on > best) return; // the row's end: the last cards all rest there, keep the one chosen
    choose(best);
  };
  const fits = () => row.scrollWidth <= row.clientWidth + 1; // a big screen shows every card: nothing scrolls, a click chooses
  const goTo = (i, smooth = !reduced()) => {
    i = Math.max(0, Math.min(cards.length - 1, i));
    choose(i); // at once: «Juga», Enter and the next arrow act on this card, not on the one the slide is leaving
    if (fits()) return;
    aim = i;
    cards[i].scrollIntoView({ inline: 'start', block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
  };

  row.addEventListener('scroll', () => { syncQueued ||= requestAnimationFrame(() => { syncQueued = 0; sync(); }); }, { passive: true }); // one per frame, not one per scroll event
  row.addEventListener('focusin', e => { if (drag) return; const i = cards.indexOf(e.target.closest?.('[data-game]')); if (i >= 0 && i !== on) goTo(i); });
  by('games-menu').addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = cards[Math.max(0, Math.min(cards.length - 1, on + step))];
    next.focus({ preventScroll: true }); goTo(cards.indexOf(next));
  });
  // a mouse wheel moves one card, so a big screen needs no scrollbar; one step per stream of events (a trackpad's swipe and its inertia went through every game)
  row.addEventListener('wheel', e => {
    const across = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (across && !fits()) return; // a trackpad's sideways swipe scrolls the row itself
    e.preventDefault();
    const fresh = performance.now() - wheelAt > 150, d = across ? e.deltaX : e.deltaY;
    wheelAt = performance.now();
    if (fresh && d) goTo(on + Math.sign(d));
  }, { passive: false });
  // mouse drag; touch already scrolls natively
  row.addEventListener('pointerdown', e => { dragged = false; aim = -1; if (e.pointerType === 'mouse' && e.button === 0 && !fits()) drag = { x: e.clientX, from: row.scrollLeft, moved: false }; });
  const endDrag = () => {
    if (!drag) return;
    dragged = drag.moved; drag = null;
    if (!dragged) return;
    aim = -1; sync(); // released before the next frame: the card under the drag, not the one it started on
    const snap = () => { row.style.scrollSnapType = ''; };
    goTo(on); // slide first, snap back on once it has stopped: turned on first, the row jumped to the snap in one frame
    if ('onscrollend' in row && !reduced()) row.addEventListener('scrollend', snap, { once: true }); else snap();
  };
  addEventListener('pointermove', e => {
    if (!drag) return;
    if (!(e.buttons & 1)) return endDrag(); // released outside the window: no pointerup came
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) { drag.moved = true; row.style.scrollSnapType = 'none'; }
    row.scrollLeft = drag.from - dx;
  });
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag); // a touch pan or a system gesture took the pointer
  // the game just played (main.js open), or the first; this tab only, so the newest game still greets a new visit
  const back = cards.findIndex(c => c.dataset.game === (() => { try { return sessionStorage.getItem('jocs-last'); } catch { return null; } })());
  goTo(Math.max(0, back), false); aim = -1;

  return {
    chosen: () => cards[on],
    // false: this click only chooses (or ended a drag), no game starts. A pointer on a card only ever chooses: «Juga» plays;
    // Enter on the chosen card (a click with no pointer, detail 0) plays too, so the keyboard needs no detour. Only while the
    // keys drive the page: double-tap.js turns a quick second touch into a detail-0 click, and that one must not launch
    take(card, e) {
      if (dragged) { dragged = false; return false; }
      const i = cards.indexOf(card);
      if (i === on && !e?.detail && keyboardNav) return true;
      goTo(i);
      return false;
    },
  };
}
