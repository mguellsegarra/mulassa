// The home's screens painted once under the page cover (select-warm.js), each as it will look: Chrome compiles a GPU
// program for every kind of paint a page has not drawn yet, and each step or the gallery paid it under the tap that opened it.
import { rehearsalScreens, rehearsalScreen } from './select-warm.js';

const SCREENS = [['songs', 1], ['figures', 1], ['figures', 1, true], ['figures', 2], ['figures', 3]]; // [first choice, step, the gallery over it]

// gallery: the all-figures sheet (home-select-modal.js); at() gives the home's [first choice, step] and go(startBy, step) sets it; paint() draws it
export function createHomeRehearsal(gallery, { at, go, paint }) {
  let shown = -1, home = null;
  rehearsalScreens(SCREENS.length);
  return {
    frame() {
      if (shown === rehearsalScreen()) return;
      home ??= at();
      shown = rehearsalScreen();
      const [startBy, step, open = false] = SCREENS[shown];
      go(startBy, step); paint(); gallery.rehearse(open);
    },
    end() { // the home as it was before, for its real opening
      if (!home) return;
      gallery.rehearse(false); go(...home);
      shown = -1; home = null;
    },
  };
}
