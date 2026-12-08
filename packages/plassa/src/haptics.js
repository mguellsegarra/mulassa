// Haptics, shared by the game's pad and the mini-games. Android vibrates; iPhone (iOS 18+) gives a system tick when a
// native switch is toggled, so a hidden one is flicked from inside the tap. Only works during a real touch.
const HAPTICS = {
  tap: 8, hit: 15, miss: [45, 60, 45], big: [20, 40, 20, 40, 70], combo: [15, 35, 20], boom: [90, 40, 60, 40, 50, 40, 160],
  // Pixel Flow's own FX (its Nice Vibrations assets): Android buzzes this long, the iOS app plays PRESETS' system haptic
  press: 5, shoot: 5, cannot: 10, win: 10, fireworkHeavy: 30, fireworkSoft: 10,
};
const PRESETS = { press: 'medium', shoot: 'rigid', cannot: 'soft', win: 'success', fireworkHeavy: 'heavy', fireworkSoft: 'soft' };
const IOS_TICKS = { miss: 2, big: 2, boom: 4, win: 2 }; // the switch has one strength: a pattern is a few ticks, 100 ms apart
const hapticSwitch = (() => {
  const l = document.createElement('label'), i = document.createElement('input');
  i.type = 'checkbox'; i.setAttribute('switch', '');
  i.tabIndex = -1; i.setAttribute('aria-hidden', 'true');
  l.style.cssText = 'position:fixed;left:-100px;top:0;opacity:0;pointer-events:none';
  l.appendChild(i); document.body.appendChild(l);
  return l;
})();
let hushed = false;
// a game fast-forwarding a saved play (Pixel Fire's runSave.js) buzzes nothing on the way
export const hushHaptics = (on) => { hushed = !!on; };
export function haptic(kind) {
  if (hushed) return;
  // the app's linked page (LinkedPage.swift) takes the preset; a build without presets still reads at/ms
  const app = PRESETS[kind] && window.webkit?.messageHandlers?.vibrate;
  if (app) { app.postMessage({ at: 0, ms: HAPTICS[kind], preset: PRESETS[kind] }); return; }
  if (navigator.vibrate) { navigator.vibrate(HAPTICS[kind]); return; }
  hapticSwitch.click();
  for (let k = 1; k < (IOS_TICKS[kind] || 1); k++) setTimeout(() => hapticSwitch.click(), k * 100);
}
