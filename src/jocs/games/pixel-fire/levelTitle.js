// Mulassa Pixel Fire — a level's title line and, for a hard one, the pill that shows for a moment as it starts.
import { t } from './i18n.js';

export function showLevelTitle(L, i, n) {
  // the reference's levels carry their own difficulty ('Very Hard' → veryHard)
  const hard = (L.difficulty ?? '').replace(/ (\w)/, (m, c) => c.toUpperCase()).replace(/^\w/, (c) => c.toLowerCase());
  const tough = /hard/i.test(hard);
  document.getElementById('title').textContent = [L.name, `${i + 1}/${n}`, tough && t(`level.${hard}`)].filter(Boolean).join(' · ');
  const tag = document.getElementById('levelTag');
  tag.hidden = !tough; tag.className = hard; tag.textContent = tough ? t(`level.${hard}`) : '';
  const num = document.getElementById('levelNum');
  num.textContent = t('level.n', { n: i + 1 });
  for (const el of [tag, num]) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; } // a retry shows them again
}
