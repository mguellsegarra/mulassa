// Alchemy's gaming analytics (plassa/analytics.js; docs/ops/analytics.md). It has no runs of its own, so one is a stretch on the
// board: from entering it (or the first element picked after the page was hidden) to the menu or the page hiding.
import { analytics } from '#plassa/analytics.js';
import { sessionToken } from '../../../services/supabase-client.js';

// The elements found, as strings of at most 64 chars (the server's limit): got, got2 … got8, about 60 ids, Valls' first.
// shortcut: a longer stretch drops the rest from the lists (hits still counts them); more keys if that shows.
function gotLists(ids) {
  const lists = [''];
  for (const id of ids) {
    const i = lists.length - 1, next = lists[i] ? `${lists[i]},${id}` : id;
    if (next.length <= 64) lists[i] = next;
    else if (lists.length < 8) lists.push(id);
    else break;
  }
  return Object.fromEntries(lists.filter(Boolean).map((list, i) => [i ? `got${i + 1}` : 'got', list]));
}
// stretch: { fails, repeats, valls: ids, other: ids, total: elements known now, hints, book, wipe }
export const alchemyDetail = ({ fails, repeats, valls, other, total, hints = 0, book = 0, wipe = false }) => {
  const hits = valls.length + other.length;
  return {
    prog: total, acts: hits + fails + repeats, hits, fails, repeats, valls: valls.length,
    ...(hints && { hints }), ...(book && { book }), ...(wipe && { wipe: 1 }),
    ...gotLists([...valls, ...other]),
  };
};

export function createAlchemyReport(tracker) {
  let stretch = null;
  const begin = total => {
    if (stretch) return;
    stretch = { fails: 0, repeats: 0, valls: [], other: [], total, hints: 0, book: 0, wipe: false };
    tracker.runStart({ game: 'alchemy' });
  };
  // record: the collection grew, so the tracker's `fails` counts stretches in a row with nothing new
  const end = () => {
    if (!stretch) return;
    const d = alchemyDetail(stretch);
    tracker.runEnd({ result: 'leave', score: d.hits, p: { record: d.hits > 0 }, d });
    stretch = null;
  };
  return {
    begin,
    end,
    // a combination's outcome (result: null for none); total: elements known after it
    mixed(result, isNew, total, local) {
      if (!stretch) return; // hidden while it brewed
      stretch.total = total;
      if (!result) stretch.fails++;
      else if (!isNew) stretch.repeats++;
      else (local ? stretch.valls : stretch.other).push(result);
    },
    hinted() { if (stretch) stretch.hints++; },
    bookOpened() { if (stretch) stretch.book++; },
    wiped(total) { if (!stretch) return; stretch.wipe = true; if (total != null) stretch.total = total; },
    // once, when the page is ready. These listeners go in before the tracker's, so run_end leaves with that hide's batch
    ready(win) {
      win.document.addEventListener('visibilitychange', () => { if (win.document.visibilityState === 'hidden') end(); });
      win.addEventListener('pagehide', end);
      tracker.start({ page: 'alchemy', context: () => ({ token: sessionToken() }) });
    },
  };
}
export const report = createAlchemyReport(analytics);
