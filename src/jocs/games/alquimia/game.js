import { t } from './i18n.js';
import { blip, setPlaying, bindMusicButton } from './sound.js';
import { haptic } from '#plassa/haptics.js';
import { report } from './report.js';
import { rulesFor } from './rules.js';
import { orbHtml as orb, ESCUT } from './icons.js';
import { createAlchemyOverlays } from './overlays.js';
import { startFx } from './fx.js';
import { BACK, CAULDRON, logo, menuCauldron } from './art.js';
import { coach } from './coach.js';
import { LESSON, lessonStart, acceptsPick, acceptsHint, afterHint, afterDiscovery, coachTarget } from './lesson.js';
import { restoreHints, refreshHints, requestHint, hintView, seen, endsFreeStart, MAX, EVERY } from './hints.js';

const NUDGE_AFTER = 4, NUDGE_AFTER_LATE = 8; // tries in a row without a discovery before the hint button glows
const LAST_STRETCH = 12; // elements left when the nudge starts to wait longer
const FLY_MS = 200, MIX_MS = 380, REVEAL_MS = 750;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const KEY = 'minijocs.alquimia.found';
const HINTS_KEY = 'minijocs.alquimia.hints';
const LESSON_KEY = 'minijocs.alquimia.lesson';
const OLD_CATALANA_KEY = 'minijocs.alquimia.catalana'; // progress from when there were two collections
export const stored = () => {
  const read = k => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch { return []; } };
  return [...new Set([...read(KEY), ...read(OLD_CATALANA_KEY)])];
};
const nameOf = id => t(`item.${id}`);
const hm = (h, m) => [h && t('hours', { h }), m && t('minutes', { m })].filter(Boolean).join(' '); // «1 h 20 min»
const center = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

// The start menu: the page's #menu (index.html: the way back and ⚙ in its corners), the game drawn into root.
// beforePlay: what the board needs first (the player's icons); the menu waits for it after the tap.
export function start(menu, root, beforePlay = () => {}, hooks = {}) {
  let game = null, stopMenu = null;
  const play$ = menu.querySelector('.alq-play');
  const showMenu = () => {
    if (game) { game.stop(); hooks.onLeave?.(); }
    game = null;
    setPlaying(false);
    root.replaceChildren();
    menu.hidden = false;
    stopMenu = startFx(menu.querySelector('.alq-fx'), menuCauldron).stop;
    play$.focus({ preventScroll: true, focusVisible: false });
  };
  play$.onclick = async () => {
    play$.disabled = true;
    setPlaying(true); // inside the tap: iOS wakes the sound only in a gesture
    await beforePlay();
    play$.disabled = false;
    stopMenu(); menu.hidden = true; game = play(root, showMenu, hooks);
  };
  showMenu();
  return {
    get mode() { return game ? 'play' : 'menu'; },
    // Escape or Android's back: an open card closes, the bench goes back to the menu; false on the menu (the page leaves)
    back() { if (!game) return false; if (!game.escape()) showMenu(); return true; },
    top: () => game?.top() ?? menu,
    refresh: () => game?.refresh(),
  };
}

function play(root, leave, hooks = {}) {
  const rules = rulesFor(), { all: ALL, hint, mix } = rules;
  const stillNew = pair => !!pair && mix(found, pair[0], pair[1]).isNew; // a hint is done once its result is found
  const load = () => rules.restore(stored());
  const musicIcon = document.getElementById('menu-music')?.innerHTML ?? '';
  root.innerHTML = `<div class="alq"><div class="alq-col">
    <header class="alq-top">
      <button class="alq-round alq-back" aria-label="${t('menu')}">${BACK}</button>
      <button type="button" class="alq-round alq-music music-btn" aria-label="${t('music')}" aria-pressed="true">${musicIcon}</button>
      <div class="alq-title">${logo(t('title'))}<div class="alq-progress"><div class="alq-bar"><i></i><span></span></div><div class="alq-valls" role="img" hidden>${ESCUT}<span></span></div></div></div>
      <div class="alq-tools"><button class="alq-hint"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z" fill="#ffd76a" stroke="#7a4a10" stroke-width="1.4"/><path d="M9.8 18.2h4.4M10.4 20.6h3.2" stroke="#efdcb0" stroke-width="1.8" stroke-linecap="round"/></svg><span></span><i class="alq-wait"></i></button>
      <button class="alq-round alq-book" aria-label="${t('book')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6C9.5 4.5 6.5 4 3 4v15c3.5 0 6.5.5 9 2 2.5-1.5 5.5-2 9-2V4c-3.5 0-6.5.5-9 2z" fill="#efdcb0" stroke="#7a4a10" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 6v15" stroke="#7a4a10" stroke-width="1.5"/></svg></button></div>
    </header>
    <section class="alq-scene">
      <button class="alq-slot" data-slot="0" aria-label="${t('clear')}"></button>
      <div class="alq-pot">${CAULDRON}<div class="alq-flames"></div></div>
      <button class="alq-slot" data-slot="1" aria-label="${t('clear')}"></button>
      <div class="alq-result" aria-live="polite"></div>
    </section>
    <p class="alq-msg" aria-live="polite"></p>
    <div class="alq-shelf"><div class="alq-grid"></div></div>
  </div><canvas class="alq-fx"></canvas><div class="overlay alq-overlay" style="display:none"></div></div>`;
  const $ = s => root.querySelector(s);
  const hintButton = $('.alq-hint'), slots = [$('[data-slot="0"]'), $('[data-slot="1"]')], resultBox = $('.alq-result'), grid = $('.alq-grid'), overlay = $('.alq-overlay'), msg = $('.alq-msg'), pot = $('.alq-pot');
  const fx = startFx($('.alq-fx'), () => { const r = pot.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * .25, w: r.width * .6, fireY: r.bottom + 2 }; });
  let found = load(), picked = [], fails = 0, timer = 0, locked = false, hints = restoreHints(localStorage.getItem(HINTS_KEY), Date.now(), found.length);
  const { showOverlay, closeOverlay, showFound, showBook } = createAlchemyOverlays(overlay, fx, rules, () => found);
  // The guided start (lesson.js): this keeps the stage, lesson.js says what each stage allows.
  let lesson = lessonStart({ done: !!localStorage.getItem(LESSON_KEY), found: found.length, starters: rules.restore([]).length, vaporNew: mix(found, ...LESSON).isNew });
  const endLesson = () => { lesson = 'done'; localStorage.setItem(LESSON_KEY, '1'); };
  const lessonText = () => ({ mix: t('lesson.1', { name: nameOf(LESSON[0]) }), hint: t('lessonHint'), book: t('lessonBook'), done: t('lessonDone') })[lesson];
  const hand = coach($('.alq'));
  // What the bubble says at each step: what the thing is, not only what to tap.
  const tipText = () => ({ mix: (picked.length < 2 ? t(`tip.${picked.length + 1}`, { name: nameOf(LESSON[picked.length]) }) : undefined), hint: t('tipHint'), follow: t('tipFollow'), book: t('tipBook') })[lesson];
  const stuck = () => fails >= (ALL.length - found.length <= LAST_STRETCH ? NUDGE_AFTER_LATE : NUDGE_AFTER) && !hints.pair && !lesson && found.length < ALL.length;
  const saveHints = () => { if (!stillNew(hints.pair)) hints = { ...hints, pair: null }; localStorage.setItem(HINTS_KEY, JSON.stringify(hints)); };
  saveHints();

  const fill = (el, id) => { el.innerHTML = id ? `${orb(id)}<b>${nameOf(id)}</b>` : '<span class="orb empty">?</span>'; };
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };

  function renderGrid() {
    const pulse = lesson === 'mix' ? [LESSON[picked.length]] : hints.pair ?? [];
    hintButton.classList.toggle('nudge', stuck());
    renderHintButton();
    // Updated in place: rebuilding would re-decode every image on each tap, and flicker.
    for (const b of [...grid.children]) if (!found.includes(b.dataset.id)) b.remove();
    // Alphabetical: a new one goes in its place, the rest stay put.
    [...found].sort((x, y) => nameOf(x).localeCompare(nameOf(y), 'ca')).forEach((id, i) => {
      let b = grid.querySelector(`[data-id="${id}"]`);
      if (!b) {
        b = Object.assign(document.createElement('button'), { className: 'alq-item', innerHTML: `${orb(id)}<b>${nameOf(id)}</b>` });
        b.dataset.id = id;
        grid.insertBefore(b, grid.children[i] ?? null);
      }
      b.classList.toggle('on', picked.includes(id));
      b.classList.toggle('hint', pulse.includes(id));
      b.classList.toggle('twice', pulse[0] === id && pulse[1] === id); // one pulse can't say "use it twice"
    });
    const aim = coachTarget(lesson, { locked, picked: picked.length, pair: hints.pair });
    hand.point(aim === 'hint' ? hintButton : aim === 'book' ? $('.alq-book') : aim && grid.querySelector(`[data-id="${aim}"] .orb`), tipText());
    const got = rules.progress(found), chip = $('.alq-valls');
    $('.alq-bar span').textContent = t('count', { a: got.general, b: rules.general.length });
    $('.alq-bar i').style.width = `${got.general / rules.general.length * 100}%`;
    chip.hidden = !got.valls; // shown from the first Valls element on
    chip.lastChild.textContent = `${got.valls}/${rules.valls.length}`;
    chip.setAttribute('aria-label', t('vallsCount', { a: got.valls, b: rules.valls.length }));
  }

  function clearMix() {
    clearTimeout(timer);
    picked = [];
    slots.forEach(s => { s.classList.remove('into'); fill(s); });
    fill(resultBox);
    resultBox.classList.remove('up');
    pot.classList.remove('boil', 'burp');
    msg.textContent = lessonText() ?? (hints.pair ? t('hintTry', { a: nameOf(hints.pair[0]), b: nameOf(hints.pair[1]) }) : stuck() ? t('hintTip') : t('how'));
    if (lesson === 'done') lesson = null;
    renderGrid();
  }

  // The pill: infinite while they are free, how many are left, and with none the time to the next one.
  function renderHintButton() {
    const v = hintView(hints, Date.now()), m = Math.ceil(v.remainingMs / 60e3), waiting = !v.free && !v.credits;
    hintButton.querySelector('span').textContent = v.free ? '∞' : waiting ? '' : v.credits;
    hintButton.querySelector('.alq-wait').textContent = waiting ? hm(Math.floor(m / 60), m % 60) : '';
    hintButton.classList.toggle('waiting', waiting);
    hintButton.setAttribute('aria-label', v.free ? t('hintFree') : waiting ? t('hintWaitLeft', { wait: waitText(v.remainingMs) }) : t('hintLeft', { count: v.credits }));
  }
  const waitText = ms => { const m = Math.ceil(ms / 60e3); return hm(Math.floor(m / 60), m % 60); };
  // How hints come back: on a tap with none left, and once when the free start ends. Its button is the overlay's «go».
  function showHintsCard(end) {
    const v = hintView(hints, Date.now());
    showOverlay(`<div class="alq-sheet alq-hints"><h2>${t('hintsTitle')}</h2>${end ? `<p>${t('hintsEnd')}</p>` : ''}<p>${t('hintsHow', { max: MAX, min: EVERY / 60e3 })}</p>
      ${v.credits ? '' : `<p><strong>${t('hintEmpty', { wait: waitText(v.remainingMs) })}</strong></p>`}<button class="alq-btn" data-act="go">${t('hintsOk')}</button></div>`);
  }
  let hintsEnded = false; // the free start just ended: say so once the discovery is closed
  function askHint() {
    if (locked || !acceptsHint(lesson)) return;
    hooks.onTap?.();
    const r = requestHint(hints, hint(found), Date.now(), found.length);
    hints = r.state;
    saveHints();
    if (r.pair) lesson = afterHint(lesson);
    if (r.pair) { fails = 0; clearMix(); return; }
    if (r.status === 'empty') { showHintsCard(false); return; }
    msg.textContent = t('hintNone');
    renderGrid();
  }

  // The tapped element flies to its slot.
  function fly(from, to) {
    if (reduced || !from) return;
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const ghost = from.cloneNode(true);
    ghost.classList.add('alq-ghost');
    Object.assign(ghost.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
    ghost.style.setProperty('--orb', `${b.width}px`);
    $('.alq').append(ghost);
    const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2;
    ghost.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width})` }, { transform: 'none' }], { duration: FLY_MS, easing: 'ease-in' }).onfinish = () => ghost.remove();
  }

  function pick(id, el) {
    if (locked || !acceptsPick(lesson, id, picked.length, hints.pair)) return;
    hooks.onTap?.();
    if (picked.length === 2) clearMix();
    report.begin(found.length); // again after the page was hidden
    const slot = slots[picked.length];
    fly(el?.querySelector('.orb'), slot.querySelector('.orb'));
    picked.push(id);
    fill(slot, id);
    if (lesson === 'mix' && picked.length === 1) msg.textContent = t('lesson.2', { name: nameOf(LESSON[1]) });
    if (!reduced) slot.animate([{ opacity: 0 }, { opacity: 0, offset: .99 }, { opacity: 1 }], FLY_MS);
    blip(440 + picked.length * 110, 60);
    renderGrid();
    if (picked.length === 2) { locked = true; later(brew, reduced ? 0 : FLY_MS); }
  }

  // Both elements drop into the cauldron; what comes out depends on the recipe.
  function brew() {
    const c = center(pot);
    slots.forEach(s => {
      const o = center(s.querySelector('.orb'));
      s.style.setProperty('--dx', `${c.x - o.x}px`);
      s.style.setProperty('--dy', `${c.y - o.y}px`);
      s.classList.add('into');
    });
    pot.classList.add('boil');
    blip(220, 200, 'sine');
    later(reveal, reduced ? 0 : MIX_MS);
  }

  function reveal() {
    const { result, isNew } = mix(found, picked[0], picked[1]);
    const c = center(pot);
    pot.classList.remove('boil');
    report.mixed(result, isNew, found.length + isNew, rules.valls.includes(result));
    if (!result) {
      fails++;
      locked = false;
      pot.classList.add('burp');
      fx.puff(c.x, c.y - 20);
      msg.textContent = t('nothing');
      blip(180, 160);
      renderGrid();
      later(clearMix, 900);
      return;
    }
    fill(resultBox, result);
    resultBox.classList.add('up');
    fx.burst(c.x, c.y - 20);
    if (!isNew) {
      fails++;
      locked = false;
      msg.textContent = t('known');
      blip(520, 90);
      renderGrid();
      later(clearMix, 1100);
      return;
    }
    fails = 0;
    msg.textContent = t('fresh');
    lesson = afterDiscovery(lesson);
    const pair = picked.slice();
    found.push(result);
    localStorage.setItem(KEY, JSON.stringify(found));
    hooks.onDiscovery?.(pair[0], pair[1], result);
    hintsEnded = endsFreeStart(hints, found.length);
    hints = seen(hints, found.length);
    saveHints();
    localStorage.removeItem(OLD_CATALANA_KEY);
    [523, 659, 784].forEach((n, i) => setTimeout(() => blip(n, 140), i * 90));
    haptic('hit'); // as Memory's pair; an iPhone ticks only inside a touch, so there this is Android's
    renderGrid();
    const fresh = grid.querySelector(`[data-id="${result}"]`); // centred in the shelf; scrollIntoView can also shift the fixed page on iOS
    grid.scrollTop += fresh.getBoundingClientRect().top - grid.getBoundingClientRect().top - (grid.clientHeight - fresh.offsetHeight) / 2;
    later(() => { locked = false; showFound(result, pair); }, REVEAL_MS);
  }

  hintButton.onclick = askHint;
  // Hints come back while the game is open, or in the background.
  const tick = () => { hints = refreshHints(hints, Date.now()); saveHints(); renderHintButton(); if (document.visibilityState === 'visible') hooks.onTick?.(); };
  const ticker = setInterval(tick, 15e3);
  document.addEventListener('visibilitychange', tick);
  if (document.visibilityState === 'visible') hooks.onResume?.();
  grid.onclick = e => { const b = e.target.closest('[data-id]'); if (b) pick(b.dataset.id, b); };
  slots.forEach(s => { s.onclick = () => { if (!locked) clearMix(); }; });
  const unbindMusic = bindMusicButton($('.alq-music'));
  $('.alq-back').onclick = leave;
  $('.alq-book').onclick = () => { if (locked) return; if (lesson === 'book') endLesson(); showBook(); };
  overlay.onclick = e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'go') { closeOverlay(); clearMix(); if (hintsEnded) { hintsEnded = false; showHintsCard(true); } }
    if (act === 'arm') showBook(true);
    if (act === 'book') showBook();
    if (act === 'reset') {
      localStorage.removeItem(KEY);
      localStorage.removeItem(OLD_CATALANA_KEY);
      hooks.onReset?.();
      found = load(); fails = 0;
      hints = { ...hints, pair: null }; // the store and the end of the free start stay
      saveHints();
      closeOverlay(); clearMix();
    }
  };

  clearMix();
  report.begin(found.length);
  const open = () => overlay.style.display !== 'none';
  return {
    stop() { report.end(); unbindMusic(); closeOverlay(); clearTimeout(timer); clearInterval(ticker); document.removeEventListener('visibilitychange', tick); fx.stop(); hand.stop(); },
    refresh() { found = load(); renderGrid(); },
    // an open card closes as its own way out does: the reset question back to the book, any other card «Continua»
    escape() { if (!open()) return false; (overlay.querySelector('[data-act="book"]') ?? overlay.querySelector('[data-act="go"]'))?.click(); return true; },
    top: () => (open() ? overlay : $('.alq')),
  };
}
