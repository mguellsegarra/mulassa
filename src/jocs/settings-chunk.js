// A game's ⚙ chunk (its settings.js, on src/jocs/settings.js), loaded at the boot and opened by a tap. A chunk that cannot load
// (a page from before a deploy, the dev server restarted) is reported and the page reloads, once; anything else that fails in it
// is reported (the sheet would otherwise just not open).
import { errors } from '#plassa/errors.js';

const LOAD_ERR = /dynamically imported module|Importing a module script failed|error loading/i;

export const settingsChunk = (game, load) => () => load().catch(e => {
  errors.capture(e, { game, where: 'settings' });
  if (!LOAD_ERR.test(String(e?.message))) throw e;
  let again = false;
  try { again = !sessionStorage.getItem(`${game}-settings-reload`); sessionStorage.setItem(`${game}-settings-reload`, '1'); } catch { /* no storage: no reload loop either */ }
  if (again) location.reload();
  throw e;
});

// Report a game's ranking chunk evaluation failure once (skip offline/network chunk load errors, which callers ignore on purpose).
export const rankingChunk = (game, load) => {
  let reported = false;
  return () => Promise.resolve().then(load).catch(e => {
    if (!reported && !LOAD_ERR.test(String(e?.message))) { reported = true; errors.capture(e, { game, where: 'ranking' }); }
    throw e;
  });
};
