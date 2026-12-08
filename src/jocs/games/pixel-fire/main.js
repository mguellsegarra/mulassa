// Mulassa Pixel Fire — Plassa composition root (home and level path over the night square + lazy-mounted Three.js board).
import { t, applyWords } from './i18n.js';
import { createFireFloor } from './fireFloor.js';
import { createMusic } from './music.js';
import { setupPopSound } from './sfx.js';
import { setupOrientation } from '#plassa/orientation.js';
import { setupScreenCorner } from '#plassa/screen-corner.js';
import { onPageLeave, onPageReturn } from '#plassa/page-leave.js';
import { onEveryGesture } from '#plassa/gesture.js';
import { createPageAudio } from '#plassa/page-audio.js';
import { errors } from '#plassa/errors.js';
import { watchUpdates } from '#plassa/update-watch.js';
import { stopDoubleTapZoom } from '#plassa/double-tap.js';
import { bootLines } from '#plassa/boot-lines.js';
import { setUiSound, soundOnPress, blipOn } from '#plassa/ui-sound.js';
import { setupSheetKeys } from '#plassa/sheet-keys.js';
import { closeOnBackdrop } from '#plassa/backdrop.js';
import { waitForTap } from '#plassa/tap-start.js';
import { musicPref } from '#plassa/music-pref.js';
import { levelIndex, mechanicUnlocks } from './levels.js';
import { createLevelPath } from './levelPath.js';
import { pfReachedIndex, savedRunLevel } from './progress.js';
import '#plassa/focus.js';
import { focusIn } from '#plassa/focus.js';
import { createLoadingCover } from '#plassa/loading-cover.js';

const $ = id => document.getElementById(id);
window.__gameBootWords = { title: t('fail.title'), text: t('fail.text'), retry: t('fail.retry') };
applyWords();
document.title = t('title');

const params = new URLSearchParams(location.search);
const directBoard = params.has('fons') || params.has('visor');

const lines = bootLines($('boot-line'));
const homeCanvas = $('home-bg');
const fireFloor = createFireFloor(homeCanvas); // behind the home and the level path; the board draws its own

// One audio context for the UI blips and the music
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const actx = AudioCtx ? new AudioCtx() : null;
const bus = actx ? actx.createGain() : null;
if (bus) bus.connect(actx.destination);
const music = actx ? createMusic(actx, bus) : null;
// The ♪ is the music's only: a level's pops (sfx.js) sound with it off, so a level in play is heard too. ?mute: no pops
const popsOn = !!actx && !params.has('mute');
if (popsOn) setupPopSound(actx, bus);
const audioPage = actx ? createPageAudio(actx, bus, { hearing: () => music.hearing() || (popsOn && mode === 'run'), desktop: false }) : null;
// off the board with the music off nothing sounds: the context stops, so iOS gives the other app its music back (as Memory)
const restAudio = () => { if (!music?.hearing()) audioPage?.hush(); };
if (actx) {
  const blip = blipOn(actx, bus);
  setUiSound(blip);
  soundOnPress();
}

fireFloor.fit();
addEventListener('resize', fireFloor.fit);

let mode = 'menu';
function frame(now) {
  if (!homeCanvas.hidden) {
    fireFloor.draw();
  }
  audioPage?.watch?.(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const show = (id, on) => { const el = $(id); if (el) el.hidden = !on; };
let boardPromise = null;
let boardMod = null;
function ensureBoard() {
  if (!boardPromise) boardPromise = import('./game.js').then(m => { boardMod = m; return m; });
  return boardPromise;
}
// The board (three.js, sprites, levels' index) loads under the boot lines and the home, so a tap on «Juga» only builds
// its level (8 Dec 2026); a failure surfaces on that tap's await
ensureBoard().catch(() => {});

// The home's button opens the level path, which plays the furthest level reached or a past one.
const [levels, unlocks] = await Promise.all([levelIndex(), mechanicUnlocks()]);
const reached = () => Math.min(pfReachedIndex(), levels.length - 1);
const loading = createLoadingCover(t('board.loading')); // a board still downloading at the tap, until it has painted
const path = createLevelPath({ levels, unlocks, reached, onPlay: start });

function openPath() {
  show('menu', false);
  path.open();
}
function closePath() {
  path.close();
  show('menu', true);
  focusIn($('menu'), 'play');
}

async function start(i) {
  mode = 'run';
  path.close();
  show('menu', false);
  show('pause-menu', false);
  show('over', false);
  $('hud').classList.add('wait'); // laid out for the board's camera, but unseen until the board has painted with its level number
  show('hud', true);
  music?.level(i);
  audioPage?.wake?.();
  loading.show(); // shows only past its delay
  const mod = await ensureBoard();
  mod.onLevel(n => music?.level(n)); // the end sheet's next level starts inside the board
  await mod.play(i);
  mod.setPaused(false);
  // the home's floor stays on top until the board has painted its own under it, so the square never blinks
  requestAnimationFrame(() => requestAnimationFrame(() => { loading.hide(); $('hud').classList.remove('wait'); if (mode !== 'menu') homeCanvas.hidden = true; }));
}

function pause() {
  if (mode !== 'run') return;
  mode = 'paused';
  boardMod?.setPaused(true);
  show('pause-menu', true);
  askRestart(false);
  restAudio();
}

// «Reinicia el nivell» lives in the pause sheet and asks first: a stray tap never throws a level away (owner, 8 Dec 2026)
function askRestart(on) {
  show('pause-actions', !on);
  show('restart-confirm', on);
  $('pause-title').textContent = t(on ? 'restart.ask' : 'pause');
  focusIn($('pause-menu'), on ? 'restart-no' : 'resume');
}
$('restart').addEventListener('click', () => askRestart(true));
$('restart-no').addEventListener('click', () => askRestart(false));
$('restart-yes').addEventListener('click', () => { boardMod?.restart(); resume(); });

function resume() {
  if (mode !== 'paused') return;
  mode = 'run';
  show('pause-menu', false);
  boardMod?.setPaused(false);
  audioPage?.wake?.(); // after mode: a paused level is not heard, and the tap's own wake found a silent page
}

function toMenu() {
  mode = 'menu';
  boardMod?.setPaused(true);
  show('pause-menu', false);
  show('over', false);
  show('hud', false);
  homeCanvas.hidden = false;
  show('menu', true);
  music?.menu();
  restAudio();
}

$('play').addEventListener('click', openPath);
$('pathBack').addEventListener('click', closePath);
$('pause').addEventListener('click', pause);
$('resume').addEventListener('click', resume);
$('quit').addEventListener('click', toMenu);

// Music toggle (Plassa's shared preference), on the home, the path and in play
const musicBtns = [$('menu-music'), $('path-music'), $('hud-music')];
const syncMusicBtns = () => {
  const on = musicPref.get();
  for (const btn of musicBtns) {
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('.music-off').toggleAttribute('hidden', on);
  }
};
syncMusicBtns();
for (const btn of musicBtns) btn.addEventListener('click', () => { musicPref.set(!musicPref.get()); syncMusicBtns(); music?.sync(); audioPage?.wake?.(); });

// Back to /jocs/ with location.replace (docs/jocs/README.md)
$('back').addEventListener('click', e => {
  e.preventDefault();
  location.replace('/jocs/');
});

// Settings button (placeholder until account/settings sheets are wired)
$('settings').hidden = true;

// Plassa shared contracts
const topCover = () => [path.sheet, path.screen, $('pause-menu'), $('over')].find(el => !el.hidden) ?? $('menu');
// Escape and a backdrop tap: the mechanic sheet, then the path back to the home, then out of the pause
const back = () => {
  if (!path.sheet.hidden) path.closeSheet();
  else if (!path.screen.hidden) closePath();
  else if (mode === 'paused' && !$('restart-confirm').hidden) askRestart(false);
  else if (mode === 'paused') resume();
};
setupSheetKeys({ top: topCover });
closeOnBackdrop(back);
addEventListener('keydown', e => { if (e.key === 'Escape') back(); });
onEveryGesture(() => audioPage?.wake?.());
// Leaving the app or locking the phone holds the board with no pause sheet, and coming back goes on (owner, 7 Dec 2026);
// a computer stops only by the button or Escape
onPageLeave(() => { if (mode === 'run') boardMod?.setPaused(true); }, { desktop: false });
onPageReturn(() => { if (mode === 'run') boardMod?.setPaused(false); });
setupOrientation(() => pause());
setupScreenCorner(); // before the board fits its camera under the HUD
stopDoubleTapZoom();
errors.context({ game: 'pixel-fire' });
errors.start();
watchUpdates({ quiet: () => mode === 'menu' });

const resumeAt = savedRunLevel();
if ((params.has('l') || resumeAt != null) && !directBoard) {
  // ?l=N: straight into level N (0-based, progress.js), no tap and no path; a level left mid-play (iOS drops a locked
  // phone's web view, or the app was closed) goes on from the same play
  show('menu', false);
  document.documentElement.classList.add('ready');
  start(resumeAt ?? (+params.get('l') || 0));
  audioPage?.autoplay(); // no tap came in: the app's web view lets the level's music start now, Safari waits for the first tap
} else if (directBoard) {
  mode = 'run';
  show('menu', false);
  homeCanvas.hidden = true;
  await ensureBoard();
  document.documentElement.classList.add('ready');
} else {
  await lines.finished();
  if (!(import.meta.env.DEV && params.has('skipTap'))) {
    waitForTap({
      label: t('home.tap'),
      onGo: () => { music?.menu(); audioPage?.wake?.(); },
      into: $('menu').querySelector('.sheet-actions'),
      title: $('menu').querySelector('.pf-title'),
    });
  }
  document.documentElement.classList.add('ready');
  path.preload();
}
