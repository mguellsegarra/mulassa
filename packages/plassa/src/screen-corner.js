// The phone screen's corner radius, for buttons that sit beside a notch or a Dynamic Island in the app (which hides the
// status bar there). The web cannot read it, so it is looked up by the screen's size in points; the safe area's top tells
// apart the models that share a size. An unknown phone falls back to that top inset, within a few points of the real
// radius on every iPhone with a notch. Sets --corner (px) and the `corner` class on <html>, only where there is a notch
// strip (a top inset): Safari with its own bar, an iPhone SE and an iPad keep their usual layout.
const RADIUS = { // portrait width x height in points: [radius, radius when the top inset is 48 or more]
  '375x812': [39, 44], // X, XS, 11 Pro | 12 and 13 mini
  '414x896': [39, 41.5], // XS Max, 11 Pro Max | XR, 11
  '390x844': [47.33, 47.33], // 12, 13, 14, 12 and 13 Pro
  '428x926': [53.33, 53.33], // 12 and 13 Pro Max, 14 Plus
  '393x852': [55, 55], // 14 Pro, 15, 15 Pro, 16
  '430x932': [55, 55], // 14 Pro Max, 15 Plus and Pro Max, 16 Plus
  '402x874': [62, 62], // 16 Pro
  '440x956': [62, 62], // 16 Pro Max
};

export function cornerRadius(width, height, inset) {
  const r = RADIUS[`${Math.min(width, height)}x${Math.max(width, height)}`];
  return r ? r[inset >= 48 ? 1 : 0] : inset;
}

// The top cutout's rects (CSS px, [left, top, right, bottom]) sorted by where they sit: how far a corner one reaches in from
// its side (l, r) and how low one across the middle third comes (c). shortcut: a hole in a side third counts as a corner
// one even when it sits clear of the corner; every phone seen keeps it near the corner.
export function cutoutReach(rects, width) {
  let l = 0, r = 0, c = 0;
  for (const [left, , right, bottom] of rects) {
    if (right < width / 3) l = Math.max(l, right);
    else if (left > width * 2 / 3) r = Math.max(r, width - left);
    else c = Math.max(c, bottom);
  }
  return { l, r, c };
}

// Android's app knows the real values (GameSession.kt, API 31+) and sends them once the page has loaded:
// window.plassaScreen = { corner: [top left, top right], cutouts: [[left, top, right, bottom]] } in CSS px, then a
// `plassa-screen` event. They set --cutout-l, --cutout-r and --cutout-c, which only exist when the app sent them.
export function setupScreenCorner() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px)';
  document.body.append(probe);
  const update = () => {
    const inset = parseFloat(getComputedStyle(probe).paddingTop) || 0, root = document.documentElement;
    const native = inset > 0 ? window.plassaScreen : null; // an old WebView padded by the app keeps the page off the cutout
    root.classList.toggle('corner', inset > 0);
    // a radius of 0 is an emulator or an unknown corner: the inset, as on an unknown iPhone
    const corner = native ? Math.max(inset, ...native.corner) : cornerRadius(screen.width, screen.height, inset);
    root.style.setProperty('--corner', `${corner}px`);
    const reach = native && cutoutReach(native.cutouts, innerWidth);
    for (const k of ['l', 'r', 'c']) {
      if (reach) root.style.setProperty(`--cutout-${k}`, `${reach[k]}px`); else root.style.removeProperty(`--cutout-${k}`);
    }
  };
  update();
  addEventListener('resize', update);
  // the values come after the first layout: a resize, so whatever fits itself under the HUD fits again
  addEventListener('plassa-screen', () => dispatchEvent(new Event('resize')));
}
