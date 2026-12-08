// Pixel Fire's block pop (src/jocs/games/pixel-fire/sfx.js). A board pops up to 58 blocks in a second: the voice rule
// keeps it to one pop per 45 ms and never the same variant twice running; the rendered «Suro» starts and ends at zero
// (a click on every block otherwise) at the level set against the music; and a saved play's catch-up, or a context
// that is not running, plays nothing.
import assert from 'node:assert/strict';
import { renderSuro, createPopVoice, setupPopSound, hushPopSound, popSound } from '../../src/jocs/games/pixel-fire/sfx.js';

{ // a hit every 10 ms for a second: at most one pop per 45 ms
  const voice = createPopVoice(), at = [];
  for (let k = 0; k < 100; k++) if (voice(k * 0.01)) at.push(k * 0.01);
  assert.equal(at.length, 20, 'one pop per 50 ms out of a hit per 10 ms');
  for (let k = 1; k < at.length; k++) assert.ok(at[k] - at[k - 1] >= 0.045 - 1e-9, `pops ${at[k] - at[k - 1]} s apart`);
}
{ // the hits it swallowed make the next pop fuller, up to +50%; a lone pop is plain
  const voice = createPopVoice(() => 0.5); // 0.5: no ±10% on the loudness, the speed at 1
  assert.deepEqual([voice(0).gain, voice(1).gain], [1, 1]);
  assert.equal(voice(1.01), null);
  assert.ok(Math.abs(voice(1.05).gain - 1.15) < 1e-9, 'one swallowed hit: +15%');
  for (let k = 1; k <= 6; k++) assert.equal(voice(1.05 + k * 0.005), null);
  assert.equal(voice(1.1).gain, 1.5, 'six swallowed: capped at +50%');
  assert.equal(voice(1.2).gain, 1, 'and the count starts again');
}
{ // never the same variant twice running, all four used, speed and loudness inside their ranges
  const voice = createPopVoice(), seen = new Set();
  let was = -1;
  for (let k = 0; k < 2000; k++) {
    const v = voice(k);
    assert.notEqual(v.variant, was, `variant ${was} twice running at pop ${k}`);
    assert.ok(v.rate >= 0.94 && v.rate <= 1.06 && v.gain >= 0.9 && v.gain <= 1.1, JSON.stringify(v));
    seen.add(was = v.variant);
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3]);
}
for (const sr of [44100, 48000]) { // the sound itself
  const s = renderSuro(sr), peak = Math.max(...s.map(Math.abs));
  assert.equal(s.length, Math.floor(0.08 * sr), '80 ms');
  assert.ok(Math.abs(s[0]) < 1e-3 && Math.abs(s.at(-1)) < 1e-3, `edges ${s[0]} / ${s.at(-1)}`);
  assert.ok(peak > 0.15 && peak < 0.32, `peak ${peak}`); // the music plays at 1 on the same bus
  // a «toc», not a tone: nearly all of it in the first 40 ms
  const energy = (a, b) => s.slice(a * sr, b * sr).reduce((e, x) => e + x * x, 0);
  assert.ok(energy(0.04, 0.08) < 0.05 * energy(0, 0.04), 'it has died away by half its length');
  // the tock is low: the 20 ms after the attack cross zero as a sine falling from ~800 to ~450 Hz does (±12%)
  let cross = 0;
  for (let i = Math.floor(0.005 * sr); i < 0.025 * sr; i++) if (s[i - 1] < 0 !== s[i] < 0) cross++;
  assert.ok(cross >= 15 && cross <= 32, `${cross} zero crossings in 20 ms`);
}
{ // on the page: played only on a running context, and silent while a saved play catches up
  let started = 0, now = 0;
  const ctx = { state: 'suspended', sampleRate: 48000,
    createBuffer: (ch, n) => { const data = new Float32Array(n); return { getChannelData: () => data }; },
    createBufferSource: () => ({ playbackRate: {}, connect: n => n, start() { started++; } }),
    createGain: () => ({ gain: {}, connect: n => n }) };
  globalThis.performance = { now: () => now };
  const hit = () => { now += 100; popSound(); };
  hit();
  assert.equal(started, 0, 'no page audio: nothing');
  setupPopSound(ctx, {});
  hit();
  assert.equal(started, 0, 'a context that is not running queues nothing');
  ctx.state = 'running';
  hit();
  assert.equal(started, 1);
  hushPopSound(true); hit(); hit();
  assert.equal(started, 1, 'the catch-up of a saved play is silent');
  hushPopSound(false); hit();
  assert.equal(started, 2);
  popSound(); // 0 ms later
  assert.equal(started, 2, 'the page plays through the voice rule');
}
console.log('pixel fire sfx: one pop per 45 ms, no variant twice running, a clean «Suro», silent when it must be');
