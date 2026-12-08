// Pixel Fire's effects: the block's pop, «Suro» (owner, 8 Dec 2026): a cork «toc», a sine dropping 900→380 Hz in 30 ms
// under a 3 ms tick of noise, low and warm so it leaves the music's leads their register. Rendered once into a few buffers
// on the page's context and bus (main.js), so nothing is shipped and a pop costs one buffer source. The diables walk silently.
// The ♪ is the music's only: the pops always play. A board pops 10 to 20 blocks a second, with seconds of 40 to 58, so
// the voice rule below thins them out.
const POP_GAP = 0.045; // at most one pop per 45 ms (22 a second)
const POP_VARIANTS = 4;

// One «Suro» as samples; each render draws its own pitch (±12%) and noise. Peak about 0.25, the level its demo had
// against the play music's file (the music plays at 1 on the same bus).
export function renderSuro(sr, rand = Math.random) {
  const n = Math.floor(0.08 * sr), fade = Math.floor(0.004 * sr), out = new Float32Array(n), j = 0.88 + 0.24 * rand();
  // raised-cosine attack, exponential decay, 4 ms fade to exact zero: no click at either end
  const env = (i, attack, tau) => {
    const a = Math.max(2, Math.floor(attack * sr)), k = i - (n - fade);
    return Math.exp(-i / sr / tau) * (i < a ? 0.5 - 0.5 * Math.cos(Math.PI * i / a) : 1) * (k >= 0 ? 0.5 + 0.5 * Math.cos(Math.PI * k / fade) : 1);
  };
  const hp = suroBiquad(1500, sr, true), lp = suroBiquad(4000, sr, false); // the tick: noise between 1.5 and 4 kHz
  for (let i = 0, phase = 0; i < n; i++) {
    phase += 2 * Math.PI * 900 * j * (380 / 900) ** Math.min(i / sr / 0.03, 1) / sr;
    const tock = Math.sin(phase) * env(i, 0.0015, 0.022), tick = lp(hp(rand() * 2 - 1)) * env(i, 0.001, 0.003);
    out[i] = 0.25 * (tock + 0.25 * tick) * env(i, 0.001, 1);
  }
  return out;
}
// a Butterworth high- or low-pass (RBJ biquad, Q 0.707), sample by sample
function suroBiquad(f, sr, high) {
  const w = 2 * Math.PI * f / sr, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al;
  const b1 = (high ? -(1 + c) : 1 - c) / a0, b0 = Math.abs(b1) / 2, a1 = -2 * c / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b0 * (x + x2) + b1 * x1 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}

// The voice rule: a hit within POP_GAP of the last pop plays nothing (null) and makes the next one fuller (+15% each, up
// to +50%), so a dense burst reads as louder, not as noise. Each pop: a variant never the same twice running, its speed
// 0.94 to 1.06 and its loudness ±10%. `t` in seconds.
export function createPopVoice(rand = Math.random) {
  let last = -Infinity, was = -1, swallowed = 0;
  return (t) => {
    if (t - last < POP_GAP) { swallowed++; return null; }
    const variant = (was + 1 + Math.floor(rand() * (POP_VARIANTS - 1))) % POP_VARIANTS;
    const gain = Math.min(1.5, 1 + 0.15 * swallowed) * (0.9 + 0.2 * rand());
    last = t; was = variant; swallowed = 0;
    return { variant, rate: 0.94 + 0.12 * rand(), gain };
  };
}

let popCtx = null, popOut = null, popBuffers = null, popQuiet = false;
const popVoice = createPopVoice();
export function setupPopSound(ctx, out) { popCtx = ctx; popOut = out; }
// a saved play fast-forwarding (game.js's replay) pops in silence, as its haptics
export const hushPopSound = (on) => { popQuiet = !!on; };
// a block pops (shots.js, where the spark lands)
export function popSound() {
  if (!popCtx || popQuiet || popCtx.state !== 'running') return; // a context not running would queue them against a frozen clock
  const v = popVoice(performance.now() / 1000);
  if (!v) return;
  popBuffers ??= Array.from({ length: POP_VARIANTS }, () => {
    const data = renderSuro(popCtx.sampleRate), b = popCtx.createBuffer(1, data.length, popCtx.sampleRate);
    b.getChannelData(0).set(data);
    return b;
  });
  const src = popCtx.createBufferSource(), g = popCtx.createGain();
  src.buffer = popBuffers[v.variant];
  src.playbackRate.value = v.rate;
  g.gain.value = v.gain;
  src.connect(g).connect(popOut);
  src.start();
}
