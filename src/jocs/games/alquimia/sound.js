// Short synth blips, so the game needs no audio files, on the page's one AudioContext (#plassa/page-audio.js): it fades
// on leaving and comes back on return. The browser lets it sound after a tap: unlock() runs on every one (main.js).
import { createPageAudio } from '#plassa/page-audio.js';
import { blipOn } from '#plassa/ui-sound.js';

let ctx = null, out = null, life = null;
function audio() {
  if (ctx) return true;
  try { ctx = new AudioContext(); } catch { return false; } // no Web Audio: a silent game
  out = ctx.createGain();
  out.connect(ctx.destination);
  life = createPageAudio(ctx, out, { hearing: () => true }); // every tap may blip, so it should always sound while the page is up
  return true;
}
export const unlock = () => { if (audio()) life.gesture(); };
export const watchAudio = now => life?.watch(now);
export const uiBlip = () => { if (ctx) blipOn(ctx, out)(); };
export function blip(freq, ms = 90, type = 'triangle', gain = .12) {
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
