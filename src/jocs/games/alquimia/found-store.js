// The player's collection in this browser: the only owner of its storage keys (game.js, main.js's merge and ?valls).
import { store } from '#plassa/storage.js';

export const FOUND_KEY = 'minijocs.alquimia.found';
const OLD_CATALANA_KEY = 'minijocs.alquimia.catalana'; // progress from when there were two collections

let unsaved = null; // the list the browser refused to keep (storage full or blocked): the page plays on with it

export const stored = () => {
  if (unsaved) return [...unsaved];
  const read = k => { try { const v = JSON.parse(store.get(k)); return Array.isArray(v) ? v : []; } catch { return []; } };
  return [...new Set([...read(FOUND_KEY), ...read(OLD_CATALANA_KEY)])];
};
// a saved list now holds the old second collection too, so that key goes
export function saveFound(list) {
  const text = JSON.stringify(list);
  store.set(FOUND_KEY, text);
  unsaved = store.get(FOUND_KEY) === text ? null : [...list];
  if (!unsaved) store.remove(OLD_CATALANA_KEY);
}
export function wipeFound() {
  unsaved = null;
  store.remove(FOUND_KEY);
  store.remove(OLD_CATALANA_KEY);
}
