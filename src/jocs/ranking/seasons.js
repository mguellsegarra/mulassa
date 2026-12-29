// Seasonal header and switcher for mini-game boards (Pop, Lane): shows the open season's name and days left,
// and lets players switch to archived seasons (e.g. Tardor 2026) once a new season starts.
const DAY = 864e5;
const CAT_SEASONS = ['Hivern', 'Primavera', 'Estiu', 'Tardor'];

function madridOffset(t) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid', hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(t).map(x => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(t / 6e4) * 6e4;
}

export function calendarSeason(t, now = Date.now()) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: 'numeric' }).formatToParts(now);
  const y = Number(p.find(x => x.type === 'year').value);
  const q = Math.floor((Number(p.find(x => x.type === 'month').value) - 1) / 3);
  const end = Date.UTC(q === 3 ? y + 1 : y, (q + 1) % 4 * 3, 1);
  return { name: `${t(`rank.season.${q}`)} ${y}`, endsAt: end - madridOffset(end) };
}

export function localizeSeasonName(name, t) {
  const m = String(name ?? '').match(/^(Hivern|Primavera|Estiu|Tardor)\s+(\d{4})$/);
  if (!m) return String(name ?? '');
  const q = CAT_SEASONS.indexOf(m[1]);
  return `${t(`rank.season.${q}`)} ${m[2]}`;
}

export function seasonSubline(season, t, now = Date.now(), withName = true, closed = false) {
  const label = localizeSeasonName(season.name, t);
  if (!closed && season.endsAt != null && season.endsAt > now) {
    const days = Math.ceil((season.endsAt - now) / DAY);
    const rest = days <= 1 ? t('rank.seasonEndsToday') : t('rank.seasonDays', { days });
    return withName ? t('rank.seasonLine', { name: label, rest }) : rest;
  }
  const n = Number(season.participants ?? 0);
  const players = t('rank.players', { count: n, n: n.toLocaleString(document.documentElement.lang || 'ca') });
  return withName ? `${label} · ${players}` : players;
}

export function createSeasonBar(sheet, { t, onPick }) {
  if (!sheet || typeof document.createElement !== 'function') return { paint: () => null };
  const wrap = document.createElement('div');
  wrap.className = 'board-season';
  const tabs = document.createElement('div');
  tabs.className = 'board-season-tabs';
  tabs.setAttribute('role', 'tablist');
  const sub = document.createElement('p');
  sub.className = 'board-season-sub';
  wrap.append(tabs, sub);
  sheet?.querySelector('h2')?.after(wrap);

  function paint(seasons, selectedId, now = Date.now()) {
    const list = seasons?.length ? seasons : null;
    if (!list) {
      tabs.hidden = true;
      tabs.replaceChildren();
      sub.textContent = seasonSubline(calendarSeason(t, now), t, now, true);
      return null;
    }
    const active = list.find(s => s.id === selectedId) ?? list[0];
    const multi = list.length > 1;
    const hadFocus = tabs.contains(document.activeElement);
    tabs.hidden = !multi;
    let activeBtn = null;
    if (multi) {
      tabs.replaceChildren(...list.map(s => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'board-season-tab';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(s.id === active.id));
        b.textContent = localizeSeasonName(s.name, t);
        if (s.id === active.id) { b.classList.add('on'); activeBtn = b; }
        b.addEventListener('click', () => { if (s.id !== active.id) onPick(s.id); });
        return b;
      }));
      if (hadFocus && activeBtn) activeBtn.focus({ focusVisible: false });
    } else {
      tabs.replaceChildren();
    }
    sub.textContent = seasonSubline(active, t, now, !multi, active.id !== list[0].id);
    return active.id;
  }

  return { paint };
}
