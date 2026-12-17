// The selector's local records and leaderboard cache. An old request can't replace a more recent song or player's rows.
import { ownerKey } from '../services/leaderboard-identity.js';
import { DIFFS } from '../game/chart.js';
import { readSongRecord } from '../game/figure-song.js';
import { ONLINE_SCORE_VERSIONS } from '../game/score-scale.js';
import { DEMO_RECS } from './home-select-demo.js';

export function createSongStandings({ store, demo, ranked, standing, update }) {
  const seen = new Map();
  const keyOf = entry => `${entry.id}:${ownerKey(store)}`;
  let request = 0;

  function loadStanding(entry) {
    if (!ranked || !ONLINE_SCORE_VERSIONS.has(entry.version)) return;
    const key = keyOf(entry), mine = ++request;
    const done = rows => {
      if (mine !== request || key !== keyOf(entry)) return;
      seen.set(key, rows || false);
      update(entry, rows || false);
    };
    standing(entry.id).then(done, () => done(false));
  }

  return {
    recordsOf: entry => DIFFS.map((_, level) => (demo ? DEMO_RECS[entry.id]?.[level] : readSongRecord(store, entry, level)) || null),
    standingOf: entry => seen.get(keyOf(entry)) ?? null,
    loadStanding,
    clear() { request++; seen.clear(); },
  };
}
