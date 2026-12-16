// Opening a song row while the old one closes: one motion on one clock. Every frame sets the row heights and the list's scroll
// together, so the rings, the gaps, the centring and the scroll edges are the layout's own and cannot drift apart
// (transforms run on the compositor and clips on the main thread: they came a frame apart, and the scroll came afterwards).

const MS = 340, MAX_STEP = 34; // a slow frame delays the motion, it does not skip it
const ease = t => 1 - (1 - t ** 1.4) ** 3; // leaves gently, lands slowly
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const EDGE = 32; // the open row stays clear of the list's edge fades
const GUTTER = 6; // .hs-body leaves room for the focus outline
const idOf = el => el.dataset.songId || el.dataset.lockedSong;

// onSettled: the list is in its final layout (before the motion, to read it, and after)
export function createSongFlip(win, bodyEl, { onFrame, onSettled }) {
  let run = null; // while it moves: the rows, where they came from and the time spent

  const rowsOf = () => [...bodyEl.querySelectorAll('.hs-song')];
  // Under CSS zoom, getBoundingClientRect() returns screen px while style.height, scrollTop and clientHeight use CSS px.
  const zoomOf = (box = bodyEl.getBoundingClientRect()) => (bodyEl.offsetWidth > 0 ? box.width / bodyEl.offsetWidth : 1) || 1;

  // Before a repaint: where every row is now, even halfway through a motion
  function capture() {
    const z = zoomOf(), rows = new Map();
    for (const el of rowsOf()) {
      const r = el.getBoundingClientRect(), body = el.querySelector('.hs-song-body');
      rows.set(idOf(el), { top: r.top / z, height: r.height / z, body, alpha: body ? Number(body.style.opacity || 1) : 0 });
    }
    return { rows, scroll: bodyEl.scrollTop };
  }

  // The final scroll: the open row as near as possible to where it was tapped, whole and clear of the fades
  function finalScroll(open, y0, z) {
    const box = bodyEl.getBoundingClientRect(), r = open.getBoundingClientRect(), view = bodyEl.clientHeight;
    const offset = (r.top - box.top) / z + bodyEl.scrollTop, h = r.height / z, pad = clamp((view - h) / 2, 2, EDGE);
    const scroll = clamp(offset - clamp(y0, pad, Math.max(pad, view - h - pad)), 0, Math.max(0, bodyEl.scrollHeight - view));
    // When just the previous title would be clipped, give it the spare room below the open card.
    const previous = open.previousElementSibling;
    if (!previous) return scroll;
    const top = (previous.getBoundingClientRect().top - box.top) / z + bodyEl.scrollTop;
    if (scroll <= top || scroll > top + EDGE) return scroll;
    return clamp(offset + h + GUTTER - view, Math.max(0, top - GUTTER), scroll);
  }

  function frame() {
    const { rows, open, drift, scroll, steer, steered, step } = run, p = ease(Math.min(1, run.t / MS)), left = 1 - p;
    // What gets rounded is each edge's way on the screen (its own minus the list's drift), not each height: rounded apart,
    // an edge that hardly moves would tremble by 1 px
    const part = v => Math.round(v * left / step) * step, shift = v => part(drift) + part(v - drift);
    let sum = 0;
    for (const r of rows) {
      const above = shift(sum);
      sum += r.extra;
      r.el.style.height = `${r.height + shift(sum) - above}px`;
      if (!r.body) continue;
      const fade = r.el === open ? r.alpha + (1 - r.alpha) * clamp((p - 0.1) / 0.7, 0, 1) : r.alpha * clamp(1 - p * 1.5, 0, 1);
      r.body.style.opacity = fade.toFixed(3);
    }
    if (steer && steered) bodyEl.scrollTop = scroll + part(drift);
    onFrame();
  }

  function tick(now) {
    if (!run) return;
    run.t += clamp(now - (run.last ?? now - 16), 0, MAX_STEP);
    run.last = now;
    if (run.t >= MS) { finish(); return; }
    frame();
    run.raf = win.requestAnimationFrame(tick);
  }

  function finish() {
    const { rows, open, scroll, steer, steered } = run;
    for (const r of rows) {
      r.el.style.height = r.el.style.background = '';
      if (r.el === open) { if (r.body) r.body.style.opacity = ''; } else r.body?.remove();
    }
    if (steer && steered) bodyEl.scrollTop = scroll;
    run = null;
    onSettled();
  }

  function stop() {
    if (run) win.cancelAnimationFrame?.(run.raf);
    run = null;
  }

  // After the repaint; `key` names the open song: painted again halfway, the same motion goes on with the new rows
  function start(before, key) {
    const was = run?.key === key ? run : null;
    stop();
    const open = bodyEl.querySelector('.hs-song.on'), old = open && before.rows.get(idOf(open));
    if (!old) return;
    const z = zoomOf();
    const from = was?.from ?? before, y0 = from.rows.get(idOf(open)).top - bodyEl.getBoundingClientRect().top / z;
    const scroll = finalScroll(open, y0, z);
    bodyEl.scrollTop = scroll;
    onSettled();
    if (!win.requestAnimationFrame || win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
    const centred = bodyEl.scrollHeight <= bodyEl.clientHeight && !from.scroll;
    const rows = rowsOf().map(el => {
      const height = el.getBoundingClientRect().height / z, then = from.rows.get(idOf(el));
      return { el, height, extra: then ? then.height - height : 0, alpha: then?.alpha ?? 0, body: el.querySelector('.hs-song-body') };
    });
    for (const r of rows) { // a closing row keeps its old board until it is shut
      const body = r.el !== open && before.rows.get(idOf(r.el))?.body;
      if (!body) continue;
      r.body = body; body.inert = true;
      r.el.append(body);
      r.el.style.background = 'var(--hs-panel-strong)';
    }
    const steered = from.scroll > 0 || scroll > 0;
    // how far the list itself travels: its scroll, or half of what a centred one grows
    const drift = centred ? rows.reduce((sum, r) => sum + r.extra, 0) / 2 : from.scroll - scroll;
    run = { key, from, rows, open, drift, scroll, steered, steer: was?.steer ?? true, t: was?.t ?? 0, last: was?.last,
      step: steered ? 1 : 1 / (win.devicePixelRatio || 1) }; // WebKit scrolls by whole pixels
    frame();
    run.raf = win.requestAnimationFrame(tick);
  }

  const release = () => { if (run) run.steer = false; }; // the player scrolls: the list is theirs
  for (const type of ['wheel', 'touchmove']) bodyEl.addEventListener(type, release, { passive: true });

  return { capture, start, stop, release, zoomOf, finalScroll, get running() { return Boolean(run); } };
}
