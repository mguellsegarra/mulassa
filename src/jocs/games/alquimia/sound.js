// Music and short synth blips on one AudioContext (#plassa/page-audio.js): fades on leaving and comes back on return.
// The music is Alchemy's loop (Polca d'Ours + Polca de la cervesa on Memory's felt keys, tools/music/build_alchemy_music.mjs),
// played by #plassa/menu-music.js with Memory's phone-safe low-shelf. The ♪ switch (#plassa/music-pref.js) toggles music only.
import url from './music.mp3?url';
import loopAt from './music.json' with { type: 'json' };
import { createMenuMusic } from '#plassa/menu-music.js';
import { createPageAudio } from '#plassa/page-audio.js';
import { musicPref } from '#plassa/music-pref.js';
import { errors, errorName } from '#plassa/errors.js';
import { blipOn } from '#plassa/ui-sound.js';

const MUTE_URL = new URLSearchParams(location.search).has('mute'); // ?mute: silent for this visit, the saved choice stays
const running = () => ctx?.state === 'running';
let on = !MUTE_URL && musicPref.get(), playing = false, ctx = null, out = null, life = null, loop = null, broken = false;
const hearing = () => on || playing;
const buttons = new Set();

function audio(preparing = false) {
  if (ctx) return true;
  if (broken) return false;
  try {
    ctx = new AudioContext();
    if (!(ctx.sampleRate > 0)) throw new RangeError('no sample rate'); // WebKit's broken context
    out = ctx.createGain();
    out.connect(ctx.destination);
    const music = ctx.createGain();
    music.gain.value = 1.8; // matches Memory's level (≈ -21 LUFS after the phone-safe low-shelf below)
    // the bass 9 dB down below 150 Hz: at Memory's ×1.8 it made a phone's speaker buzz (Memory, mobile, 3 Dec 2026)
    const bass = Object.assign(ctx.createBiquadFilter(), { type: 'lowshelf' });
    bass.frequency.value = 150; bass.gain.value = -9;
    music.connect(bass).connect(out);
    // a stall mid-game is the game's, as in Lane and Pop: no report, the next tap wakes it (no clock to pause);
    // hushed only while running (a frozen clock), as audio-wake's stalled(): a resume in flight is left alone
    life = createPageAudio(ctx, out, { hearing, stall: () => playing && (running() && life.hush(), true) }); // 'ambient' on idle menu with music off so iOS never pauses other apps
    loop = createMenuMusic(ctx, music, { url, loop: loopAt });
    return true;
  } catch (e) {
    if (!preparing) { // a browser that requires activation gets another try inside the gesture
      errors.report('audio-unavailable', { name: errorName(e) });
      broken = true;
    }
    ctx?.close?.()?.catch?.(() => {});
    ctx = null;
    return false;
  }
}

// Open the output device and fetch the music under the loading cover: asked for on the tap, a first visit on 4G heard nothing for 6 s.
// Resume and playback still belong to the gesture. Settles once the music is ready to sound (or could not load).
export function prepareAudio() {
  // Effects use the same device even with music off. Prime it under the cover, except on a silent
  // audio session: on iOS opening the output there can interrupt another app's music.
  const prime = on || !navigator.audioSession;
  if (!ctx && prime && audio(true) && ctx.state === 'running') {
    ctx.suspend().catch(e => errors.report('audio-suspend-failed', { name: errorName(e) }));
  }
  return on ? loop?.prepare() : undefined;
}

export const musicOn = () => on;
function syncButtons() {
  for (const b of buttons) {
    b.setAttribute('aria-pressed', String(on));
    b.querySelector('.music-off')?.toggleAttribute('hidden', on);
  }
}
// Bind a ♪ button (menu or bench) so all stay in sync; returns an unbind function for the bench's teardown.
export function bindMusicButton(btn) {
  if (!btn) return () => {};
  const toggle = () => { setMusicOn(!on); };
  buttons.add(btn);
  btn.addEventListener('click', toggle);
  syncButtons();
  return () => { buttons.delete(btn); btn.removeEventListener('click', toggle); };
}

export function setPlaying(active) {
  playing = active;
  if (active && audio()) life.wake();
  else if (!hearing()) life?.hush();
}

export function setMusicOn(v) {
  on = v;
  if (!MUTE_URL) musicPref.set(v);
  syncButtons();
  if (!audio()) return;
  if (v) { loop.play(); life.wake(); } else { loop.stop(); if (!hearing()) life.hush(); }
}

// Every tap or key (gesture.js): the first one the browser counts starts the loop.
export function unlock() {
  if (!hearing() && !ctx) return;
  if (!audio()) return;
  life.gesture();
  if (on) { loop.play(); life.wake(); }
}

export const watchAudio = now => life?.watch(now);
export const uiBlip = () => { if (ctx) blipOn(ctx, out)(); };
export function blip(freq, ms = 90, type = 'triangle', gain = .2) {
  if (ctx?.state !== 'running') return;
  const t = ctx.currentTime, osc = ctx.createOscillator(), amp = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(.0001, t + ms / 1000);
  osc.connect(amp).connect(out);
  osc.start(t);
  osc.stop(t + ms / 1000);
}
