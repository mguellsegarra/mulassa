// «Novetats»: a new game told once, in the greeting's queue, only to who had played before it existed (who starts today
// finds it in the menu). Several unseen ones tell only the newest. A later game is one more line in NEWS.
// Seen once per profile on any device: the seen-notices registry (`news:<id>`, on the server); without a profile, or
// offline, this device's own list (SEEN_KEY), which is also sent up once a profile reads the registry.
import { tr } from '../i18n/messages.js';
import { localHref } from '../i18n/locale.js';
import { createSeenNotices } from '../services/seen-notices.js';
import { mediaUrl } from '../core/media-url.js';
import { HIVERN_2027_AT, songById } from '../game/figure-song.js';
import { songNoteSvg } from './song-covers.js';
const NEWS_POSTERS = { lane: '/news-lane.jpg', memory: '/news-memory.jpg', alchemy: '/news-alchemy.jpg' };
const SEEN_KEY = 'news-seen';
const HIVERN_2027_NEWS_UNTIL = Date.parse('2027-02-01T00:00:00+01:00');
export const NEWS = [
  { id: 'jocs-1', title: 'ui.news.title', text: 'ui.news.text', games: [{ id: 'pop', name: 'Mulassa Pop' }] }, // a game's name is its brand, the same in every language
  { id: '1.5.0', title: 'ui.news.twoGames', games: [
    { id: 'lane', name: 'Mulassa Lane', desc: 'ui.news.laneDesc' },
    { id: 'memory', name: 'Mulassa Memory', desc: 'ui.news.memoryDesc' },
  ] },
  { id: '1.7.0', title: 'ui.news.newGame', games: [{ id: 'alchemy', name: 'Mulassa Alchemy', desc: 'ui.news.alchemyDesc' }] },
  // `from`/`until`: shown only inside the window; before `from` or after `until` the entry does not exist
  { id: 'hivern-2027', from: HIVERN_2027_AT, until: HIVERN_2027_NEWS_UNTIL, title: 'ui.news.winterTitle', text: 'ui.news.winterText', go: 'ui.select.pickSong',
    songs: ['bequetero', 'polca-ours', 'polca-cervesa', 'aligot'] },
];

function newsGameCard(template, game) {
  const card = template.content.firstElementChild.cloneNode(true);
  const img = card.querySelector('img');
  img.src = NEWS_POSTERS[game.id] ?? `/news-${game.id}.jpg`;
  img.alt = game.name; // the poster carries the game's name in its logo: no title under it
  card.querySelector('p').textContent = tr(game.desc);
  const link = card.querySelector('a');
  link.id = `news-play-${game.id}`;
  link.href = localHref(`/${game.id}/`);
  link.setAttribute('aria-label', tr('ui.news.playGame', { name: game.name }));
  link.querySelector('span').textContent = tr('ui.news.play');
  return card;
}

// a song as the news shows it: its cover, its title under it
function newsSong(doc, entry) {
  const li = doc.createElement('li'), art = doc.createElement('span'), name = doc.createElement('b');
  art.className = 'news-song-art'; art.style.setProperty('--c1', entry.hero[0]); art.style.setProperty('--c2', entry.hero[1]);
  art.innerHTML = songNoteSvg(entry); name.textContent = entry.title;
  li.append(art, name);
  return li;
}

export function setupNews({
  focusIn, store, played, onGames, onSongs = () => {}, service = null,
  notices = createSeenNotices({ service, kv: store }), force = false, doc = document, news: all = NEWS, now = () => Date.now(),
}) {
  const by = id => doc.getElementById(id), menu = by('news-menu');
  let back = null, toGames = false, songs = false, news = all;
  const seen = () => { try { const v = JSON.parse(store.get(SEEN_KEY)); return Array.isArray(v) ? v : []; } catch { return []; } };
  const noticeId = id => `news:${id}`;
  const markAll = owner => { store.set(SEEN_KEY, JSON.stringify(news.map(n => n.id))); for (const n of news) notices.mark(owner, noticeId(n.id)); }; // mark(null): device only
  // the profile's owner and its registry; null without a session or offline (this device's list answers alone)
  const reader = async () => { try { const owner = await service?.ownerId?.(); if (owner) await notices.load(owner); return owner ?? null; } catch { return null; } };
  // The games button and its «Més jocs!» stay bright through the sheet's dimming: a hole in the backdrop round them (the
  // backdrop takes --spot from the sheet, base.css), so «el botó lila, a dalt a la dreta» points at something one can see
  const spot = () => {
    const btn = by('free'), tip = btn?.nextElementSibling?.classList?.contains('games-tip') ? btn.nextElementSibling : null, win = doc.defaultView;
    menu.style.removeProperty?.('--spot'); tip?.classList.remove('games-tip-on');
    if (!menu.open || songs || !btn?.checkVisibility?.() || !win) return; // the songs' news points at the selector, not the games button
    tip?.classList.add('games-tip-on'); // held up while the sheet tells of it (it comes and goes otherwise)
    const rs = [btn, tip].filter(e => e?.checkVisibility?.()).map(e => e.getBoundingClientRect()), pad = 8;
    const x = Math.min(...rs.map(r => r.left)) - pad, y = Math.min(...rs.map(r => r.top)) - pad;
    const w = Math.max(...rs.map(r => r.right)) + pad - x, h = Math.max(...rs.map(r => r.bottom)) + pad - y;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${win.innerWidth}' height='${win.innerHeight}'><mask id='m'><rect width='100%' height='100%' fill='white'/>`
      + `<rect x='${x}' y='${y}' width='${w}' height='${h}' rx='${Math.min(h / 2, 40)}'/></mask><rect width='100%' height='100%' mask='url(#m)'/></svg>`;
    menu.style.setProperty('--spot', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  };
  doc.defaultView?.addEventListener?.('resize', spot);
  by('news-x').addEventListener('click', () => menu.close());
  by('news-go').addEventListener('click', () => { toGames = true; menu.close(); });
  menu.addEventListener('close', () => {
    spot();
    const b = back, go = toGames; back = null; toGames = false;
    if (go) (songs ? onSongs : onGames)(); else b?.();
  });
  return {
    get isOpen() { return Boolean(menu?.open); },
    // true once shown; still(): the selector is still idle and its owner the same after the read
    async show(onBack = null, still = () => true) {
      if (menu.open) return false;
      const t = now();
      news = all.filter(n => (!n.from || t >= n.from) && (!n.until || t < n.until)); // outside its window the entry is neither shown nor marked seen
      const owner = await reader(), here = seen();
      for (const id of here) if (owner && !notices.seen(owner, noticeId(id))) notices.mark(owner, noticeId(id)); // seen here before the registry: sent up once
      const unseen = force ? news : news.filter(n => !here.includes(n.id) && !(owner && notices.seen(owner, noticeId(n.id))));
      if (!unseen.length || menu.open || !still()) return false;
      if (!force && !played()) { markAll(owner); return false; }
      const n = unseen[unseen.length - 1];
      by('news-title').textContent = tr(n.title);
      const cards = !n.text;
      songs = Boolean(n.songs);
      menu.classList?.toggle('news-with-songs', songs);
      by('news-go').textContent = tr(n.go ?? 'html.news.go');
      menu.classList?.toggle('news-with-cards', cards);
      menu.setAttribute?.('aria-describedby', cards ? 'news-where' : 'news-text');
      by('news-text').textContent = cards ? '' : tr(n.text);
      if (songs) {
        const list = doc.createElement('ul'); list.className = 'news-songs';
        list.append(...n.songs.map(songById).filter(Boolean).map(e => newsSong(doc, e)));
        by('news-pics').replaceChildren(list);
      } else by('news-pics').replaceChildren(...n.games.map(g => { // the game's still, its name under it in the game's colour
        if (cards) return newsGameCard(by('news-card-template'), g);
        const fig = doc.createElement('figure'), img = doc.createElement('img'), name = doc.createElement('figcaption');
        img.src = mediaUrl(`/jocs/menu/cards/${g.id}.jpg`); img.alt = ''; img.width = 600; img.height = 750;
        name.className = `news-${g.id}`; name.textContent = g.name;
        fig.append(img, name);
        return fig;
      }));
      if (!force) markAll(owner);
      back = onBack;
      menu.showModal(); spot(); focusIn(menu, cards ? `news-play-${n.games[0].id}` : 'news-go');
      return true;
    },
  };
}
