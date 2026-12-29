// Dev only, a dev server with no Supabase (as the main game's MOCK_BOARD): service.js's calls over an invented board in memory,
// so a game's screens can be seen. ?sense-nom plays a player with no name yet; ?jugadors=N a board of N players (default 10),
// ?posicio=P the player already on it at place P (the long board's paging, the gap, the jump to the own row), ?falla-pagina
// fails every other page after the first (its retry). Nothing is sent anywhere, nothing kept.
// scoreOf(run): a run's points; extra(i): a game's own columns for row i; mine(run): the same for the player's best run;
// named(): whether the mock's profile steps made a name (the game's settings, ?sense-nom)
const NAMES = ['Gegantó', 'Mulassaire', 'Colla_Vella', 'Xiquet', 'Tronada', 'Bastoner', 'Calçotaire', 'Campanera', 'Drac_Petit', 'Grallera']; // i18n-ok: invented players of the dev mock board, never shown on a real one
const BADGES = ['colla-vella', null, 'senyera', null, 'town:valls', null, null, 'uaf', null, null]; // some confirmed, some with a badge
const wait = v => new Promise(go => setTimeout(() => go(v), 400));
const fail = code => Object.assign(new Error(code), { code });

export function rankingMock({ scoreOf, extra = () => ({}), mine: mineOf = () => ({}), named: madeName, step: k = 1, compare = (a, b) => b.score - a.score, sameRank = (a, b) => a.score === b.score, seedRows = null, seedMineCols = () => ({}), mergeMine = null, seasonal = false }) {
  const q = new URLSearchParams(location.search);
  const N = Math.min(Math.max(Number(q.get('jugadors')) || NAMES.length, 1), 100000);
  const step = (N > NAMES.length ? 4 : 17) * k; // the short board keeps its old points
  const rows = seedRows ? seedRows(N, NAMES, BADGES) : Array.from({ length: N }, (_, i) => ({ alias: i < NAMES.length ? NAMES[i] : `${NAMES[i % NAMES.length]}${i}`, score: 10 * k + (N - i) * step, ...extra(i), is_self: false, released: false, verified: i % 3 !== 1, badge_id: BADGES[i % BADGES.length], public_id: `mock-${i}` }));
  const startNamed = !q.has('sense-nom');
  const at = Number(q.get('posicio')) || 0; // between the players at P-1 and P: place P
  let mine = startNamed && at ? (rows[Math.min(at, N) - 1].score + (at > N ? -2 : 2)) : null;
  if (mine != null && seedRows) mine = Math.max(5, Math.min(211, mine));
  let mineCols = mine != null ? seedMineCols(mine) : {}; // a new player: on the board only once a run is published, as on the real one (a fresh page starts over)
  let pages = 0, kept = null, lastAlias = 'Tu_mateix'; // i18n-ok: dev mock fallback alias
  async function selfAlias() {
    const made = madeName ? await Promise.resolve(madeName()).catch(() => null) : null;
    const alias = typeof made === 'string' && made ? made : made === true ? 'Tu_mateix' : startNamed ? 'Tu_mateix' : null;
    if (alias) lastAlias = alias;
    return alias;
  }
  const HIVERN_AT = Date.parse('2027-01-01T00:00:00+01:00');
  const isWinter = () => seasonal && (Date.now() >= HIVERN_AT || q.has('hivern'));
  const currentSeasonId = () => (isWinter() ? 2 : 1);
  const ranked = (alias, season = currentSeasonId()) => {
    const base = isWinter() && season === 2 ? [] : rows;
    const includeMine = mine != null && (!isWinter() || season === 2);
    const all = [...base, ...(includeMine ? [{ alias: alias || lastAlias, score: mine, ...mineCols, is_self: Boolean(alias), released: false, verified: false, badge_id: null, public_id: 'mock-me' }] : [])]
      .sort(compare);
    let pos = 0;
    return all.map((r, i) => ({ ...r, position: pos = i && sameRank(r, all[i - 1]) ? pos : i + 1, total: all.length }));
  };
  return {
    async me(season = null) {
      const alias = await selfAlias();
      const self = ranked(alias, season ?? currentSeasonId()).find(r => r.is_self);
      return wait({ name: alias, released: false, uid: alias ? 'mock-uid' : null, place: self ? { ...self, score: self.score, position: self.position, public_id: self.public_id } : null });
    },
    async board(offset = 0, limit = 50, season = null) {
      if (offset && q.has('falla-pagina') && ++pages % 2) return new Promise((_, no) => setTimeout(() => no(fail('unavailable')), 400));
      return wait(ranked(await selfAlias(), season ?? currentSeasonId()).slice(offset, offset + Math.min(limit, 50)));
    },
    async player(publicId, season = null) {
      const r = ranked(await selfAlias(), season ?? currentSeasonId()).find(o => o.public_id === publicId);
      return wait(r && { ...r, best: r.score, runs: 3 + r.score % 17, average: Math.round(r.score * .6) });
    },
    async seasons() {
      if (!seasonal) return null;
      const alias = await selfAlias();
      const s1 = ranked(alias, 1);
      if (!isWinter()) {
        return wait([{ id: 1, name: 'Tardor 2026', startsAt: Date.parse('2026-10-01T00:00:00+02:00'), endsAt: HIVERN_AT, participants: s1.length, podium: s1.slice(0, 3) }]);
      }
      const s2 = ranked(alias, 2);
      return wait([
        { id: 2, name: 'Hivern 2027', startsAt: HIVERN_AT, endsAt: Date.parse('2027-04-01T00:00:00+02:00'), participants: s2.length, podium: s2.slice(0, 3) },
        { id: 1, name: 'Tardor 2026', startsAt: Date.parse('2026-10-01T00:00:00+02:00'), endsAt: HIVERN_AT, participants: s1.length, podium: s1.slice(0, 3) },
      ]);
    },
    async publish(run) {
      const alias = await selfAlias();
      if (!alias) throw fail('noname'); // ?sense-nom until the name step makes one
      if (mergeMine) {
        const next = mergeMine({ score: mine, cols: mineCols }, run);
        mine = next.score; mineCols = next.cols;
        return wait({ score: mine, best: mine, improved: next.improved, position: ranked(alias).find(r => r.is_self).position, ...mineCols });
      }
      const improved = mine == null || scoreOf(run) > mine;
      if (improved) { mine = scoreOf(run); mineCols = mineOf(run); }
      return wait({ score: scoreOf(run), best: mine, improved, position: ranked(alias).find(r => r.is_self).position });
    },
    keep: run => { if (!kept || scoreOf(run) > scoreOf(kept)) kept = run; },
    pending: () => kept,
    forget: () => { kept = null; },
  };
}
