// A small «loading» sheet with a moving bar, for a wait the player would otherwise watch as a still screen (Pixel Fire's
// first board, 7 Dec 2026). It shows only past `delay`, so a quick load never blinks it. No percentage: a lazy module's
// download gives no progress to show, and a made-up one would lie.
export function createLoadingCover(label, { delay = 300 } = {}) {
  const cover = document.createElement('div');
  cover.className = 'cover loading-cover';
  cover.hidden = true;
  cover.setAttribute('role', 'status');
  cover.innerHTML = '<div class="sheet"><p></p><div class="loading-bar"><i></i></div></div>';
  cover.querySelector('p').textContent = label;
  document.body.append(cover);
  let timer = 0;
  return {
    show() { clearTimeout(timer); timer = setTimeout(() => { cover.hidden = false; }, delay); },
    hide() { clearTimeout(timer); cover.hidden = true; },
  };
}
