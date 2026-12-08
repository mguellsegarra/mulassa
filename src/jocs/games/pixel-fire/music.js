// Pixel Fire's music (owner, 8 Dec 2026): loops rendered once to files, so nothing is synthesised at run time. The home
// has the whistle lead in front; play has three tunes in one sound (bell lead low behind the bed, same loudness), one per
// level in turn so a long session doesn't wear one thin. Played by the base's menu-music.js; the ♪ (music-pref.js) silences all.
import menuUrl from './music-menu.mp3?url';
import run1 from './music-joc-1.mp3?url';
import run2 from './music-joc-2.mp3?url';
import run3 from './music-joc-3.mp3?url';
import loops from './music.json' with { type: 'json' };
import { createMenuMusic } from '#plassa/menu-music.js';
import { musicPref } from '#plassa/music-pref.js';

export function createMusic(ctx, out) {
  const menu = createMenuMusic(ctx, out, { url: menuUrl, loop: loops.menu });
  const runs = [run1, run2, run3].map((url, k) => createMenuMusic(ctx, out, { url, loop: loops.joc[k] }));
  let now = null; // null until the first tap: nothing sounds under the boot lines
  const sync = () => { for (const track of [menu, ...runs]) (track === now && musicPref.get() ? track.play() : track.stop()); };
  return {
    hearing: () => now != null && musicPref.get(),
    menu() { now = menu; sync(); },
    // a level (its pause and end sheet too): retrying keeps its tune, the next level moves to the next one
    level(i) { now = runs[i % runs.length]; sync(); },
    sync,
  };
}
