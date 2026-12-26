// The ranking line («Una línia a tot arreu»): «Posició 18 de 46 · Tardor 2026» (no gendered ordinal), else how many
// play, else empty; no answer yet: the name alone.
import { num } from './sheet-kit.js';
import { tr } from '../i18n/messages.js';
import { calendarSeason } from './seasons-ui.js';

export function rankText(s, season = calendarSeason().name) {
  if (!s) return tr('ui.standings.title');
  if (s.pos) return s.total ? tr('ui.standings.positionOf', { pos: num(s.pos), total: num(s.total), season }) : tr('ui.standings.position', { pos: num(s.pos), season });
  return s.total ? tr('ui.standings.players', { count: s.total, n: num(s.total) }) : tr('ui.standings.empty');
}
