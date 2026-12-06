// ⚙'s chunk (settings.js), loaded once per page and mounted with the game's options. A chunk that cannot load (a page from
// before a deploy, the dev server restarted) is reported and the page reloads, once; anything else that fails in it is
// reported (the sheet would otherwise just not open). First in Pop's main.js.
import { errors } from '#plassa/errors.js';

export function settingsLoader(opts) {
  let loading = null;
  return () => (loading ??= import('./settings.js').then(m => m.mountSettings(opts)).catch(e => {
    loading = null;
    errors.capture(e, { game: opts.game, where: 'settings' });
    if (!/dynamically imported module|Importing a module script failed|error loading/i.test(String(e?.message))) throw e;
    let again = false;
    try { again = !sessionStorage.getItem(`${opts.game}-settings-reload`); sessionStorage.setItem(`${opts.game}-settings-reload`, '1'); } catch { /* no storage: no reload loop either */ }
    if (again) location.reload();
    throw e;
  }));
}
