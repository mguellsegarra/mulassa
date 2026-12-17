// The launcher (index.html): its own page, every card with its picture and its game's page; nothing of it left in the
// main game, whose gamepad and old links lead there.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const html = readFileSync('index.html', 'utf8'), main = readFileSync('tap/index.html', 'utf8');
const ids = [...html.matchAll(/data-game="([\w-]+)"/g)].map(m => m[1]);
assert.deepEqual(ids, ['alchemy', 'tap', 'pop', 'memory', 'lane'], 'games home card order');
const ribbons = [...html.matchAll(/data-game="([\w-]+)"[\s\S]*?<\/a>/g)].filter(m => m[0].includes('class="ribbon"')).map(m => m[1]);
assert.deepEqual(ribbons, ['alchemy'], 'only Alchemy carries the Nou! ribbon');
for (const id of ids.filter(i => !i.startsWith('aviat-'))) assert(html.includes(`<a class="game-card" href="/${id}/" data-chooses data-game="${id}"`), `${id}'s card is a real link to its page`);
assert(/<a id="games-hero-play" href="\/alchemy\/"/.test(html), '«Juga» defaults to the first card');
assert(!ids.includes('lliure'), 'free play is not a card: its door is the help sheet\'s #howto-walk');
assert(main.includes('id="howto-walk"'), 'free play keeps a way in');
for (const id of ids) {
  readFileSync(`public/jocs/menu/cards/${id}.jpg`);
  for (const attr of ['data-hero', 'data-video', 'data-video-tall']) {
    const file = html.match(new RegExp(`data-game="${id}"[^>]*${attr}="([^"]+)"`))?.[1];
    if (file) readFileSync(`public${file}`);
    if (file?.endsWith('.mp4')) readFileSync(`public${file.replace(/\.mp4$/, '.jpg')}`); // the clip's first frame, the hero's still while it loads (hero-video.js)
  }
  if (id !== 'tap' && !id.startsWith('aviat-')) readFileSync(`${id}/index.html`);
}
// one «Juga» for the whole page, in the hero, last: one height whatever the name's lines
assert.equal((html.match(/class="game-play"/g) ?? []).length, 1, 'one play button, in the hero');
assert(html.indexOf('id="games-hero-play"') > html.indexOf('id="games-hero-desc"'), '«Juga» comes after the game\'s description');
assert(html.includes('id="games-music"'), 'the page has its speaker');

// the page stands on Plassa; of the main game it takes only the install steps (their sheet, in Plassa's sheet look)
const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map(m => m[1]);
assert.deepEqual(links, ['/packages/plassa/src/base.css', '/packages/plassa/src/game.css', '/packages/plassa/src/sheets.css', '/src/styles/hint-sheets.css', '/src/jocs/menu/style.css']);
assert.deepEqual(html.match(/<!-- mulassa-sheets: ([^>]*?) -->/)?.[1].split(/\s+/), ['install-steps-menu'], 'only the install steps come from mulassa.cat');
// …and has the games' boot screen and shared watchdog (a failed module or an early throw would leave a black page), before its module
assert.deepEqual([...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1]), ['/packages/plassa/src/boot-watchdog.js', '/src/jocs/menu/main.js']);
assert(html.includes('<script id="boot-watchdog" src="/packages/plassa/src/boot-watchdog.js"></script>') && html.includes('<div id="boot" class="cover">') && html.includes('<!-- mula-load -->'), 'the boot screen and the shared watchdog');
const menuMain = readFileSync('src/jocs/menu/main.js', 'utf8');
assert(/<video id="games-hero-video"[^>]*\bdisablepictureinpicture\b[^>]*\bdisableremoteplayback\b/.test(html), 'the hero clip is a backdrop: the browser never offers it as picture-in-picture');
// «Juga» answers at once: the page fades (opacity, no layer change from visibility/display) before the next page starts loading
assert(/classList\.add\('leaving'\);[\s\S]{0,120}location\.replace\(/.test(menuMain), 'the fade is asked before the navigation');
const menuCss = readFileSync('src/jocs/menu/style.css', 'utf8');
assert(/html\.leaving body \{ opacity: 0; transition: opacity [^;]+; pointer-events: none; \}/.test(menuCss), 'it fades and takes no second tap');
// cards stay 1:1 square at every viewport (mobile and desktop); desktop caps their height at 33dvh and sizes --row to match
assert(menuCss.includes('width: var(--card-w); height: var(--card-w);')
  && /--card-w:\s*min\([^;]+33dvh/.test(menuCss)
  && /--row:\s*calc\(var\(--card-w\)\s*\+/.test(menuCss), 'game cards stay 1:1 with row height following card width on desktop');
// a mouse's double click plays the card; a finger's double tap (a touch laptop's too) only chooses
assert(/addEventListener\('dblclick'[\s\S]{0,120}cardPointer === 'mouse' && plain\(e\)\) open\(card, 'dblclick'\)/.test(menuMain)
  && /addEventListener\('pointerdown', e => \{ cardPointer = e\.pointerType; \}\)/.test(menuMain), 'only a mouse double click opens the game');
assert(menuMain.includes('window.__gameBootWords') && /word\('fail\.title'\)/.test(menuMain), 'the error card speaks the player\'s language once the words are in');
assert(menuMain.indexOf("classList.add('ready')") > menuMain.indexOf('applyWords()'), 'ready only once the words and the carousel are in');
assert(!html.includes('data-keys-first') && !html.includes('class="games-grid"'), 'no attribute or class nobody reads');
// its words in every language the games speak
const langs = f => f.replace('.json', '');
const ca = JSON.parse(readFileSync('src/jocs/menu/locales/ca.json', 'utf8'));
assert.deepEqual(readdirSync('src/jocs/menu/locales').map(langs).sort(), readdirSync('src/jocs/games/pop/locales').map(langs).sort(), 'the selector speaks Pop\'s languages');
for (const f of readdirSync('src/jocs/menu/locales')) assert.deepEqual(Object.keys(JSON.parse(readFileSync(`src/jocs/menu/locales/${f}`, 'utf8'))), Object.keys(ca), `${f} has the Catalan keys`);
for (const key of html.matchAll(/data-t(?:-aria)?="([\w.]+)"/g)) assert(key[1] in ca, `words for ${key[1]}`);
// its music: the file and its loop points (tools/music/build_games_menu.py)
const loop = JSON.parse(readFileSync('src/jocs/menu/music.json', 'utf8'));
assert(existsSync('src/jocs/menu/music.mp3') && loop.start === 0 && loop.end > 30, 'the music and its loop');

// the main game: no sheet left, an old /#jocs link sent on, the gamepad and a game's way back to the page
assert(!main.includes('games-menu') && !main.includes('games-sheet.css'), 'no games sheet in the main game');
assert(main.includes("if (location.hash === '#jocs') location.replace("), 'an old /#jocs link goes to the page');
assert(readFileSync('src/ui/controls.js', 'utf8').includes("location.replace(localHref('/'))"), 'the gamepad goes to the page');
assert(readFileSync('pop/index.html', 'utf8').includes('<a id="back" class="exit corner-l" href="/">'), 'Pop\'s way back is the page, a real link');
// the click handler lives in the shared base (plassa/exit.js), and Pop wires its corner link through it
assert(/link\.addEventListener\('click'[\s\S]*?exitGame\(link\.href\)/.test(readFileSync('packages/plassa/src/exit.js', 'utf8')), '…replacing the game\'s page as the selector does, so the history does not grow');
assert(/setupExit\(\$\('back'\)/.test(readFileSync('src/jocs/games/pop/main.js', 'utf8')), 'Pop\'s way back goes through the shared exit');
assert(!existsSync('public/jocs/index.html'), 'no redirect stub over the built page');
console.log(`launcher: ${ids.length} cards with their pictures and pages, on Plassa, the main game leads there ok`);
