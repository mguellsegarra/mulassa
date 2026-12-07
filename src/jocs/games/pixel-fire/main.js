// Mulassa Pixel Fire — Plassa composition root (G1 Forja de Magma home + lazy-mounted Three.js board).
import { t, applyWords } from './i18n.js';
import { createInfernalBg } from './bg.js';
import { setupOrientation } from '#plassa/orientation.js';
import { onPageLeave } from '#plassa/page-leave.js';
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
import { scrollHints } from '#plassa/scroll-hint.js';
import { levelIndex } from './levels.js';
import { pfReachedIndex, pfPick } from './progress.js';
import '#plassa/focus.js';

const $ = id => document.getElementById(id);
window.__gameBootWords = { title: t('fail.title'), text: t('fail.text'), retry: t('fail.retry') };
applyWords();
document.title = t('title');

const params = new URLSearchParams(location.search);
const directBoard = params.has('fons') || params.has('visor');

const lines = bootLines($('boot-line'));
const homeCanvas = $('home-bg');
const ctx = homeCanvas.getContext('2d');
const drawBg = createInfernalBg();

// Audio context for UI blips (music track comes later)
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const actx = AudioCtx ? new AudioCtx() : null;
const bus = actx ? actx.createGain() : null;
if (bus) bus.connect(actx.destination);
const audioPage = actx ? createPageAudio(actx, bus, { hearing: () => false }) : null;
if (actx) {
  const blip = blipOn(actx, bus);
  setUiSound(blip);
  soundOnPress();
}

let w = 0, h = 0, dpr = 1;
function fit() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  w = window.innerWidth;
  h = window.innerHeight;
  homeCanvas.width = Math.max(1, Math.round(w * dpr));
  homeCanvas.height = Math.max(1, Math.round(h * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fit();
addEventListener('resize', fit);

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let mode = 'menu';
function frame(now) {
  if (mode === 'menu' && !homeCanvas.hidden) {
    drawBg(ctx, reducedMotion.matches ? 0 : now * 0.001, w, h);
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

// The home's button plays the furthest level reached («Nivell N»); the selector plays any level up to it.
const levels = await levelIndex();
const reached = () => Math.min(pfReachedIndex(), levels.length - 1);
const syncPlay = () => { $('playLabel').textContent = t('level.n', { n: reached() + 1 }); };
syncPlay();
const grid = $('levelGrid');
grid.append(...levels.map(({ difficulty }, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = i + 1;
  b.className = { Hard: 'hard', 'Very Hard': 'veryHard' }[difficulty] ?? '';
  b.addEventListener('click', () => start(i));
  return b;
}));
scrollHints([grid]);
function openLevels() {
  const at = reached();
  [...grid.children].forEach((b, i) => { b.disabled = i > at; b.classList.toggle('done', i < at); b.classList.toggle('now', i === at); });
  show('levels-menu', true);
  grid.children[at].scrollIntoView({ block: 'center' });
  grid.children[at].focus({ preventScroll: true });
}
const closeLevels = () => show('levels-menu', false);

async function start(i = reached()) {
  mode = 'run';
  closeLevels();
  show('menu', false);
  show('pause-menu', false);
  show('over', false);
  homeCanvas.hidden = true;
  show('hud', true);
  audioPage?.wake?.();
  const fresh = !boardPromise;
  pfPick(i); // a board loading now starts on this level
  const mod = await ensureBoard();
  if (!fresh) mod.play(i);
  mod.setPaused(false);
}

function pause() {
  if (mode !== 'run') return;
  mode = 'paused';
  boardMod?.setPaused(true);
  show('pause-menu', true);
}

function resume() {
  if (mode !== 'paused') return;
  mode = 'run';
  show('pause-menu', false);
  boardMod?.setPaused(false);
}

function toMenu() {
  mode = 'menu';
  boardMod?.setPaused(true);
  show('pause-menu', false);
  show('over', false);
  show('hud', false);
  homeCanvas.hidden = false;
  syncPlay();
  show('menu', true);
}

$('play').addEventListener('click', () => start());
$('levels').addEventListener('click', openLevels);
$('levelsClose').addEventListener('click', closeLevels);
$('pause').addEventListener('click', pause);
$('resume').addEventListener('click', resume);
$('quit').addEventListener('click', toMenu);

// Music toggle (Plassa's shared preference)
const musicBtn = $('menu-music');
const syncMusicBtn = () => {
  const on = musicPref.get();
  musicBtn.setAttribute('aria-pressed', String(on));
  musicBtn.classList.toggle('off', !on);
};
syncMusicBtn();
musicBtn.addEventListener('click', () => { musicPref.set(!musicPref.get()); syncMusicBtn(); });

// Back to /jocs/ with location.replace (docs/jocs/README.md)
$('back').addEventListener('click', e => {
  e.preventDefault();
  location.replace('/jocs/');
});

// Settings button (placeholder until account/settings sheets are wired)
$('settings').hidden = true;

// Plassa shared contracts
const topCover = () => (!$('levels-menu').hidden ? $('levels-menu') : !$('pause-menu').hidden ? $('pause-menu') : !$('over').hidden ? $('over') : $('menu'));
setupSheetKeys({ top: topCover });
closeOnBackdrop(() => { if (!$('levels-menu').hidden) closeLevels(); else if (mode === 'paused') resume(); });
onEveryGesture(() => audioPage?.wake?.());
onPageLeave(() => pause());
setupOrientation(() => pause());
stopDoubleTapZoom();
errors.context({ game: 'pixel-fire' });
errors.start();
watchUpdates({ quiet: () => mode === 'menu' });

if (directBoard) {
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
      onGo: () => audioPage?.wake?.(),
      into: $('menu').querySelector('.sheet-actions'),
      title: $('menu').querySelector('.pf-title'),
    });
  }
  document.documentElement.classList.add('ready');
}
