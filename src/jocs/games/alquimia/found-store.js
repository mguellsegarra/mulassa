// The player's collection in this browser: the only owner of its storage keys (game.js, main.js's merge and ?valls).
const FOUND_KEY = 'minijocs.alquimia.found';
const OLD_CATALANA_KEY = 'minijocs.alquimia.catalana'; // progress from when there were two collections

export const stored = () => {
  const read = k => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch { return []; } };
  return [...new Set([...read(FOUND_KEY), ...read(OLD_CATALANA_KEY)])];
};
// a saved list now holds the old second collection too, so that key goes
export function saveFound(list) {
  localStorage.setItem(FOUND_KEY, JSON.stringify(list));
  localStorage.removeItem(OLD_CATALANA_KEY);
}
export function wipeFound() {
  localStorage.removeItem(FOUND_KEY);
  localStorage.removeItem(OLD_CATALANA_KEY);
}
