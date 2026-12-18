// The launcher, mulassa.cat/ (index.html): the games' selector, a page of its own on Plassa, so nothing of a game
// loads behind it. A game is its own page too: replace, so bfcache keeps neither frozen in memory (docs/jocs/README.md).
import { hideBoot } from '#plassa/boot.js';
import { focusIn } from '#plassa/focus.js'; // keyboard vs pointer: <html data-keys> while keys drive the page
import { t, applyWords } from './i18n.js';
import { setupGamesCarousel } from './carousel.js';
import { setupMusic } from './music.js';
import { setUiSound, soundOnPress } from '#plassa/ui-sound.js';
import { setupOrientation } from '#plassa/orientation.js';
import { stopDoubleTapZoom } from '#plassa/double-tap.js';
import { errors, errorName } from '#plassa/errors.js';
import { analytics } from '#plassa/analytics.js';
import { localHref } from '#plassa/locale.js';
import { watchUpdates } from '#plassa/update-watch.js';
import { showLangSuggest } from '#plassa/lang-suggest.js';

const $ = id => document.getElementById(id);
// the error card's words in the player's language, for the shared boot watchdog; a word the catalogue lacks stays the watchdog's Catalan
const word = key => { const v = t(key); return v === key ? undefined : v; };
window.__gameBootWords = { title: word('fail.title'), text: word('fail.text'), retry: word('fail.retry') };
errors.context(() => ({ game: 'jocs' }));
applyWords(); // before the carousel: the hero shows its card's words
const carousel = setupGamesCarousel();

// a modified or middle click is the browser's: the game in a new tab
const plain = e => !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

function open(card, via) {
  if (!card || 'soon' in card.dataset) return; // a surprise card holds the place of next week's game: nothing to open yet
  try { sessionStorage.setItem('jocs-last', card.dataset.game); } catch { /* back on the first card */ } // carousel.js comes back to it
  const index = [...$('games-grid').querySelectorAll('[data-game]')].indexOf(card);
  analytics.track('game_pick', { game: card.dataset.game, p: { via, index } }, true); // urgent: the page is leaving
  // the page fades at once: on a phone the next one can take seconds to show, and the old one stood still meanwhile
  document.documentElement.classList.add('leaving');
  location.replace(localHref(card.getAttribute('href'))); // in the address's language
}
$('games-grid').addEventListener('click', e => {
  const card = e.target.closest?.('[data-game]');
  if (!card || !plain(e)) return;
  e.preventDefault(); // the card is a link, but a plain click only chooses (carousel.take)
  if ('soon' in card.dataset) analytics.track('soon_tap', { p: { card: card.dataset.game } });
  if (carousel.take(card, e)) open(card, 'card');
});
// a mouse's double click on a card plays it; a finger's double tap still only chooses, touch laptops too
let cardPointer = '';
$('games-grid').addEventListener('pointerdown', e => { cardPointer = e.pointerType; });
$('games-grid').addEventListener('dblclick', e => {
  const card = e.target.closest?.('[data-game]');
  if (card && cardPointer === 'mouse' && plain(e)) open(card, 'dblclick');
});
// its own way in: a touch on a card only chooses
$('games-hero-play').addEventListener('click', e => { if (plain(e)) { e.preventDefault(); open(carousel.chosen(), 'hero'); } });
// Space presses them as it did when they were buttons
$('games-menu').addEventListener('keydown', e => {
  if (e.key !== ' ' || !e.target.matches('a.game-card, a.game-play')) return;
  e.preventDefault();
  if (!e.repeat) e.target.click();
});

const music = setupMusic(), speaker = $('games-music');
function showMusic() {
  speaker.dataset.state = music.on() ? 'on' : 'off';
  speaker.setAttribute('aria-label', t(music.on() ? 'music.mute' : 'music.unmute'));
}
showMusic();
speaker.addEventListener('click', () => { music.set(!music.on()); showMusic(); });
setUiSound(music.blip);
soundOnPress();

stopDoubleTapZoom();
setupOrientation(() => {});
watchUpdates(() => true); // nothing here to interrupt
document.documentElement.classList.add('ready');
focusIn($('games-menu'), 'games-hero-play'); // after .ready: a hidden page cannot take the focus, and the arrows were dead at load
// «Instal·la l'app» (install.js): mulassa.cat's words and steps sheet in a chunk of their own, after the page shows
// a chunk lost on a flaky network only hides the offer: a warning, not an error (Sentry X and 10, Dec 2026)
import('./install.js').catch(e => errors.report('install-load-failed', { name: errorName(e) }));
setTimeout(() => { hideBoot(); showLangSuggest(); }, 400); // a first visit in another language
errors.start(); // the SDK loads when the browser is idle (nothing at all without a DSN)
analytics.start({ page: 'jocs' });
