// The cards' faces, drawn on canvases: the figure's picture with its name below.
const W = 480, H = 640, CAPTION = 160; // a tall caption: on a 320 px phone's last level a card is ~50 px wide

const canvasOf = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };

export function paintFront(c, { name }, picture) {
  // The face is a WebGL upload source. A CPU canvas avoids allocating another GPU surface per figure.
  const g = c.getContext('2d', { willReadFrequently: true }), panel = H - CAPTION;
  if (!g || g.isContextLost?.()) return c;
  const scale = Math.max(W / picture.width, panel / picture.height), w = picture.width * scale, h = picture.height * scale;
  g.drawImage(picture, (W - w) / 2, (panel - h) / 2, w, h);
  // the name
  g.fillStyle = '#1a110b'; g.fillRect(0, panel, W, CAPTION);
  g.fillStyle = '#f5c518'; g.fillRect(0, panel, W, 4);
  g.fillStyle = '#fff3d6'; g.textAlign = 'center'; g.textBaseline = 'middle';
  // the biggest type that fits with room around it (PAD each side): on one line, or a long name on two
  const PAD = 44;
  const fit = (lines, max) => {
    let size = max;
    do { g.font = `800 ${size}px 'Baloo 2', system-ui, sans-serif`; size -= 2; } while (lines.some(l => g.measureText(l).width > W - 2 * PAD));
    return size + 2;
  };
  const words = name.split(' '), one = fit([name], 84);
  const cut = words.length > 1 && [...words.keys()].slice(1).map(i => [words.slice(0, i).join(' '), words.slice(i).join(' ')])
    .map(l => ({ l, size: fit(l, 60) })).reduce((a, b) => (b.size > a.size ? b : a));
  const mid = panel + CAPTION / 2 + 6;
  if (cut && cut.size > one * 1.15) {
    g.font = `800 ${cut.size}px 'Baloo 2', system-ui, sans-serif`;
    cut.l.forEach((l, i) => g.fillText(l, W / 2, mid + (i - .5) * cut.size * .92));
  } else { g.font = `800 ${one}px 'Baloo 2', system-ui, sans-serif`; g.fillText(name, W / 2, mid); }
  return c;
}
export const frontCanvas = (figure, picture) => paintFront(canvasOf(), figure, picture);

export const BACK_SRC = '/jocs/memory/cards/back.svg';
export const CARD_FONT = "800 40px 'Baloo 2'";

// Wait for the card caption font without blocking boot if the network fails or stalls.
export function loadCardFont(timeoutMs = 5000) {
  let load;
  try { load = document.fonts?.load?.(CARD_FONT); } catch { return Promise.resolve(); }
  if (!load) return Promise.resolve();
  return new Promise(done => {
    let settled = false;
    const finish = () => { if (settled) return; settled = true; clearTimeout(id); done(); };
    const id = setTimeout(finish, timeoutMs);
    Promise.resolve(load).then(finish, finish);
  });
}

// Load the card-back SVG via the load event (decode() rejects valid assets on some Android GPUs) and never fail boot.
export function loadBackImage(src = BACK_SRC, timeoutMs = 5000) {
  return new Promise(done => {
    const img = new Image();
    let settled = false, loaded = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      clearTimeout(id);
      img.onload = img.onerror = null;
      done(value);
    };
    const id = setTimeout(() => finish(loaded ? img : null), timeoutMs);
    const ready = () => (img.naturalWidth ?? img.width) > 0;
    const onLoad = () => {
      if (settled) return;
      img.onload = img.onerror = null;
      if (!ready()) return finish(null);
      loaded = true;
      const ok = () => finish(img);
      if (typeof img.decode === 'function') {
        try { Promise.resolve(img.decode()).then(ok, ok); } catch { ok(); }
      } else ok();
    };
    img.onload = onLoad;
    img.onerror = () => finish(null);
    img.src = src;
    if (!settled && img.complete) {
      if (ready()) onLoad();
      else finish(null);
    }
  });
}

// The same back for all: its SVG plus the game's pill, in the pill's own type (Baloo 2 Extra Bold), all of it in the back's reds: quiet, the faces stand out.
export function paintBack(c, picture) {
  const g = c.getContext('2d'), s = W / 480;
  if (!g || g.isContextLost?.()) return c;
  let drawn = false;
  if (picture && (picture.naturalWidth ?? picture.width) > 0) {
    try { g.drawImage(picture, 0, 0, W, H); drawn = true; } catch { /* fall back to the red card stock below */ }
  }
  if (!drawn) {
    g.fillStyle = '#c0283c'; g.fillRect(0, 0, W, H);
    g.beginPath(); g.roundRect(14 * s, 14 * s, 452 * s, 612 * s, 26 * s);
    g.strokeStyle = '#fff3d6'; g.lineWidth = 28 * s; g.stroke();
  }
  g.beginPath(); g.roundRect(70 * s, 492 * s, 340 * s, 72 * s, 36 * s);
  g.fillStyle = '#a32435'; g.fill();
  g.strokeStyle = '#8a1c2b'; g.lineWidth = 6 * s; g.stroke();
  g.fillStyle = '#fff3d6'; g.font = `800 ${50 * s}px 'Baloo 2', system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('mulassa.cat', 240 * s, 531 * s);
  return c;
}
export const backCanvas = picture => paintBack(canvasOf(), picture);
