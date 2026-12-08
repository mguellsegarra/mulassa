// Composition root: the page on Plassa (packages/plassa/src/), the game itself is game.js.
import { Q, DEV_HOST } from '../../../core/flags.js';
import { start, stored } from './game.js';
import { rulesFor } from './rules.js';
import { warmIcons } from './icons.js';
import { newPlayer } from './lesson.js';
import { endlessHints } from './hints.js';
import { t, applyWords } from './i18n.js';
import { unlock, uiBlip, watchAudio } from './sound.js';
import { stopDoubleTapZoom } from '#plassa/double-tap.js';
import { setupOrientation } from '#plassa/orientation.js';
import { onNativeBack, exitGame } from '#plassa/native.js';
import { setupExit } from '#plassa/exit.js';
import { settingsLoader } from '../../settings-load.js';
import { errors } from '#plassa/errors.js';
import { watchUpdates } from '#plassa/update-watch.js';
import { onEveryGesture } from '#plassa/gesture.js';
import { setUiSound, soundOnPress } from '#plassa/ui-sound.js';
import { setupSheetKeys } from '#plassa/sheet-keys.js';
import { closeOnBackdrop } from '#plassa/backdrop.js';
import { bootLines } from '#plassa/boot-lines.js';
import { onPageLeave } from '#plassa/page-leave.js';
import '#plassa/focus.js'; // keyboard vs pointer: <html data-keys> while keys drive the page

const $ = id => document.getElementById(id);
// the error card's words in the player's language, for the shared boot watchdog (Catalan until here)
window.__gameBootWords = { title: t('fail.title'), text: t('fail.text'), retry: t('fail.retry'), webglTitle: t('fail.webglTitle'), webglText: t('fail.webglText') };
const lines = bootLines($('boot-line'));
applyWords();

if (DEV_HOST.test(location.hostname)) endlessHints(); // dev and LAN hosts: endless hints for testing (hints.js); mulassa.cat keeps the store
newPlayer(Q, localStorage); // ?nou, ?nou=pista (lesson.js); before start(), which reads the progress
// ?valls (through Q too: dev and LAN hosts only): a played-in game with a dozen Valls elements; ?valls=primer: none yet, with Camisa castellera and Flor
// ready, to see the first one arrive. Replaces this browser's progress.
if (Q.has('valls')) {
  const { general, valls } = rulesFor(), first = Q.get('valls') === 'primer';
  const found = first ? [...new Set([...general.slice(0, 60), 'camisa', 'flor'])] : [...general.slice(0, 8), ...valls.slice(0, 12), ...general.slice(8, 110)];
  localStorage.setItem('minijocs.alquimia.found', JSON.stringify(found));
  localStorage.setItem('minijocs.alquimia.lesson', '1');
}

// «Juga» waits for the player's own icons (no half-drawn shelf); the boot screen comes back over it only after 300 ms.
let icons = null;
const beforePlay = async () => {
  const slow = setTimeout(() => document.documentElement.classList.remove('ready'), 300);
  await icons;
  clearTimeout(slow);
  document.documentElement.classList.add('ready');
};
const game = start($('menu'), $('app'), beforePlay);
errors.context(() => ({ game: 'alchemy', state: game.mode }));
// a newer deploy reloads the page, but only on the menu
watchUpdates(() => game.mode === 'menu');

setupExit($('back'), { more: t('more'), row: document.querySelector('#menu .corner-row') });
// ⚙ Configuració (src/jocs/settings.js, mulassa.cat's sheets and code), loaded under the boot screen, opened by a tap; closed, the focus is back on ⚙
const settings = settingsLoader({ game: 'alchemy', home: () => document.querySelector('.alq-play') });
$('settings').addEventListener('click', () => settings().then(m => m.openSettings(() => $('settings').focus({ focusVisible: false })), () => {}));
addEventListener('keydown', e => { if (e.key === 'Escape') game.back(); });
// Android's back button in the app: an open card closes, the bench goes to the menu, the menu to the games
onNativeBack(() => { if (!game.back()) exitGame('/jocs/index.html'); });
closeOnBackdrop(() => game.back());
stopDoubleTapZoom();
onEveryGesture(unlock);
setUiSound(uiBlip);
soundOnPress();
setupSheetKeys({ top: () => [...document.querySelectorAll('dialog[open]')].pop() ?? game.top() });
onPageLeave(() => {}); // nothing runs against the clock: the bench just waits (page-audio.js fades the sound)
setupOrientation(() => {});
const frame = now => { watchAudio(now); requestAnimationFrame(frame); };
requestAnimationFrame(frame);

// The boot screen stays until the menu can show whole: its fonts and its painting (ten seconds at most), and a line read to its end.
const art = getComputedStyle($('menu')).backgroundImage.match(/url\("?([^")]+)/)?.[1];
const fonts = ["800 16px 'Baloo 2'", "16px 'Jersey 10'"].map(f => document.fonts.load(f).catch(() => {})); // load, not ready: ready resolves at once on a reload
const ready = Promise.all([...fonts, art && Object.assign(new Image(), { src: art }).decode().catch(() => {})]);
// ⚙'s sheets load meanwhile and paint once under it (settings.js warm): their first paint would otherwise come on the first tap.
// A chunk that never answers is let go after 4 s; ⚙ loads it again on its tap.
const sheetsLoad = settings().catch(() => null);
const sheetsCode = Promise.race([sheetsLoad, new Promise(go => setTimeout(go, 4000, null))]);
await Promise.race([ready, new Promise(r => setTimeout(r, 10e3))]);
await (await sheetsCode)?.warm();
await lines.finished();
requestAnimationFrame(() => {
  document.documentElement.classList.add('ready');
  errors.start();
  icons = warmIcons(stored());
  sheetsLoad.then(m => { if (game.mode === 'menu') m?.deviceHint(); }); // an app's own browser: its tip, over the menu
});
