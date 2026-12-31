// Composition root: the page on Plassa (packages/plassa/src/), the game itself is game.js.
import { Q } from '../../../core/flags.js';
import { start } from './game.js';
import { stored, saveFound, FOUND_KEY } from './found-store.js';
import { createProgressLog } from './progress-log.js';
import { setupAccount, settings } from './account.js';
import { setupCredits } from './credits.js';
import { rulesFor } from './rules.js';
import { warmIcons, retryIcons } from './icons.js';
import { newPlayer } from './lesson.js';
import { store } from '#plassa/storage.js';
import { t, applyWords } from './i18n.js';
import { prepareAudio, bindMusicButton, unlock, uiBlip, watchAudio } from './sound.js';
import { report } from './report.js';
import { stopDoubleTapZoom } from '#plassa/double-tap.js';
import { setupOrientation } from '#plassa/orientation.js';
import { onNativeBack, exitGame } from '#plassa/native.js';
import { setupExit } from '#plassa/exit.js';
import { showLangSuggest } from '#plassa/lang-suggest.js';
import { errors } from '#plassa/errors.js';
import { watchUpdates } from '#plassa/update-watch.js';
import { onEveryGesture } from '#plassa/gesture.js';
import { setUiSound, soundOnPress } from '#plassa/ui-sound.js';
import { setupSheetKeys } from '#plassa/sheet-keys.js';
import { closeOnBackdrop } from '#plassa/backdrop.js';
import { scrollHints } from '#plassa/scroll-hint.js';
import { bootLines } from '#plassa/boot-lines.js';
import { waitForTap } from '#plassa/tap-start.js';
import { onPageLeave } from '#plassa/page-leave.js';
import { hideBoot } from '#plassa/boot.js';
import '#plassa/focus.js'; // keyboard vs pointer: <html data-keys> while keys drive the page

const $ = id => document.getElementById(id);
// the error card's words in the player's language, for the shared boot watchdog (Catalan until here)
window.__gameBootWords = { title: t('fail.title'), text: t('fail.text'), retry: t('fail.retry'), webglTitle: t('fail.webglTitle'), webglText: t('fail.webglText') };
const lines = bootLines($('boot-line'));
applyWords();

if (Q.has('nou')) newPlayer(Q, localStorage); // ?nou, ?nou=pista (lesson.js); before start(), which reads the progress
// ?valls (through Q too: dev and LAN hosts only): a played-in game with a dozen Valls elements; ?valls=primer: none yet, with Camisa castellera and Flor
// ready, to see the first one arrive. Replaces this browser's progress.
if (Q.has('valls')) {
  const { general, valls } = rulesFor(), mode = Q.get('valls');
  const found = mode === 'primer' ? [...new Set([...general.slice(0, 60), 'camisa', 'flor'])]
    : mode === 'quasi' ? [...general.slice(0, -10), ...valls]
    : [...general.slice(0, 8), ...valls.slice(0, 12), ...general.slice(8, 110)];
  saveFound(found);
  localStorage.setItem('minijocs.alquimia.lesson', '1');
}

// (setItem throws when the browser keeps nothing: the log then plays on from memory, as found-store.js does)
const log = createProgressLog({ getItem: store.get, setItem: (k, v) => localStorage.setItem(k, v) });
log.syncFound(stored());
saveFound(log.collected(stored())); // what another tab's older list wrote over comes back from the log

let game = null;
const applyMerged = mergedFound => {
  saveFound(mergedFound);
  warmIcons(mergedFound);
  game?.refresh();
};
const ranking = setupAccount({ t, log, getFound: stored, applyMerged });
game = start($('menu'), $('app'), {
  onResume: () => log.resume(),
  onTap: () => log.tap(),
  onHint: () => log.recordHint(),
  onDiscovery: (a, b, r) => { log.recordDiscovery(a, b, r); warmIcons(stored()); ranking.scheduleSync(); },
  onLeave: () => { log.pause(); ranking.flushSync(); },
  onReset: () => { log.reset(); if (document.visibilityState === 'visible') log.resume(); },
  getRank: ranking.getRank,
});
addEventListener('storage', e => { if (e.key === FOUND_KEY || e.key === null) game.refresh(); }); // another tab's discovery or reset
addEventListener('online', () => { retryIcons($('app')); warmIcons(stored()); });
const credits = setupCredits();
const boardOpen = () => !$('board-menu').hidden || !$('card-menu').hidden || !$('credits-menu').hidden;
const topCover = () => (!$('card-menu').hidden ? $('card-menu') : !$('board-menu').hidden ? $('board-menu') : !$('credits-menu').hidden ? $('credits-menu') : null);
const goBack = () => credits.close() || ranking.escape() || game.back();
errors.context(() => ({ game: 'alchemy', state: game.mode }));
// a newer deploy reloads the page, but only on the menu with no board open
watchUpdates(() => game.mode === 'menu' && !boardOpen());

setupExit($('back'), { more: t('more'), row: document.querySelector('#menu .corner-row') });
bindMusicButton($('menu-music'));
addEventListener('keydown', e => { if (e.key === 'Escape') goBack(); });
// Android's back button in the app: board/card first, then bench to menu, then menu to games
onNativeBack(() => { if (!goBack()) exitGame('/jocs/index.html'); });
closeOnBackdrop(goBack);
scrollHints([$('board-list')]);
stopDoubleTapZoom();
onEveryGesture(unlock);
setUiSound(uiBlip);
soundOnPress();
setupSheetKeys({ top: () => [...document.querySelectorAll('dialog[open]')].pop() ?? topCover() ?? game.top() });
onPageLeave(() => { if (game.mode === 'play') { log.pause(); ranking.flushSync(); } });
const resumeClock = () => { if (game.mode === 'play' && document.visibilityState === 'visible') log.resume(); };
document.addEventListener('visibilitychange', resumeClock);
window.addEventListener('focus', resumeClock);
setupOrientation(() => {});
setInterval(() => { if (!document.hidden) watchAudio(performance.now()); }, 250); // no frame loop: nothing here is drawn by script

// The boot screen stays until the menu can show whole: its fonts and its painting (ten seconds at most), and a line read to its end.
const art = getComputedStyle($('menu')).backgroundImage.match(/url\("?([^")]+)/)?.[1];
const fonts = ["800 16px 'Baloo 2'"].map(f => document.fonts.load(f).catch(() => {})); // load, not ready: ready resolves at once on a reload
const ready = Promise.all([...fonts, art && Object.assign(new Image(), { src: art }).decode().catch(() => {})]);
// ⚙'s sheets load meanwhile and paint once under it (settings.js warm): their first paint would otherwise come on the first tap.
// A chunk that never answers is let go after 4 s; ⚙ loads it again on its tap.
const sheetsLoad = settings().catch(() => null);
const sheetsCode = Promise.race([sheetsLoad, new Promise(go => setTimeout(go, 4000, null))]);
// The music comes in under the lines too, so the tap is heard at once; on a slow network it stops holding the cover after 8 s.
const music = Promise.race([prepareAudio(), new Promise(go => setTimeout(go, 8000))]);
// The built settings chunk imports this entry back: awaited at the top level it waited for this very await, and every boot sat
// out the 4 s above. As in Lane, the module finishes first.
async function showMenu() {
  window.__gameBootStep = 'fonts'; // where a stalled or failed boot stood (plassa/boot-watchdog.js)
  await Promise.race([ready, new Promise(r => setTimeout(r, 10e3))]);
  window.__gameBootStep = 'warm';
  await Promise.all([game.warm(), sheetsCode.then(sheets => sheets?.warm())]);
  window.__gameBootStep = 'music';
  await music;
  window.__gameBootStep = 'lines';
  await lines.finished();
  requestAnimationFrame(() => {
    document.documentElement.classList.add('ready');
    setTimeout(hideBoot, 400); // as Pop's and Memory's: faded out, then out of the page's paint, its animations stopped
    errors.start();
    report.ready(window);
    warmIcons(stored());
    // the tap the music needs (tap-start.js), as Memory's: the logo and button over the painting; then the rest fades in
    waitForTap({
      label: t('home.tap'),
      onGo: () => { unlock(); $('play').disabled = false; },
      into: document.querySelector('.alq-menu-actions'),
      title: document.querySelector('.alq-title-logo'),
      onIn: () => {
        ranking.flushSync();
        sheetsLoad.then(m => { if (game.mode === 'menu') m?.deviceHint(); }); // an app's own browser: its tip, over the menu
        showLangSuggest({ here: () => game.mode === 'menu' }); // a first visit in another language
      },
    });
  });
}
showMenu();
