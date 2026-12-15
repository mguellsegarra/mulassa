// Opening or closing a song row: the rows slide from where they were (FLIP), with transform and opacity only, no height animation

export function captureSongTops(bodyEl) {
  const map = new Map();
  for (const el of bodyEl.querySelectorAll('.hs-song')) {
    const id = el.dataset.songId || el.dataset.lockedSong;
    if (id) map.set(id, el.getBoundingClientRect().top);
  }
  return map;
}

export function runSongFlip(win, bodyEl, prevTops, done) {
  if (!prevTops.size || win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
  const moved = [];
  for (const el of bodyEl.querySelectorAll('.hs-song')) {
    const id = el.dataset.songId || el.dataset.lockedSong;
    if (!id || !prevTops.has(id)) continue;
    const dy = prevTops.get(id) - el.getBoundingClientRect().top;
    if (Math.abs(dy) > 1) {
      el.style.transition = 'none';
      el.style.transform = `translate3d(0, ${dy}px, 0)`;
      moved.push(el);
    }
  }
  const openBody = bodyEl.querySelector('.hs-song.on .hs-song-body');
  if (openBody) {
    openBody.style.transition = 'none';
    openBody.style.opacity = '0';
    openBody.style.transform = 'translate3d(0, -6px, 0)';
  }
  if (!moved.length && !openBody) return;
  bodyEl.getBoundingClientRect();
  win.requestAnimationFrame?.(() => {
    for (const el of moved) {
      el.style.transition = 'transform 210ms cubic-bezier(.22,1,.36,1)';
      el.style.transform = '';
    }
    if (openBody) {
      openBody.style.transition = 'opacity 180ms ease, transform 210ms cubic-bezier(.22,1,.36,1)';
      openBody.style.opacity = '';
      openBody.style.transform = '';
    }
    setTimeout(() => {
      for (const el of moved) el.style.transition = '';
      if (openBody) openBody.style.transition = '';
      done?.();
    }, 230);
  });
}
