import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import musicEditor from './tools/music/music-editor/vite-plugin.mjs';
import { unreleasedFigure } from './tools/deploy/unreleased-figure.mjs';
import { versionPublicMedia } from './tools/deploy/version-public-media.mjs';
import { UNRELEASED_IDS } from './src/figures/index.js';
import { bootAliases, langPath, URL_SEGMENTS } from './src/i18n/locale.js';

// The build's version, shown in Configuració and sent with feedback and crash reports (src/core/version.js):
// The release version comes from package.json; the build adds the short Git SHA.
const { version: pkg } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const git = cmd => { try { return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const version = pkg;
// QA_BUILD=1: the debug flags on any host (src/core/flags.js), for a device farm's phone through a tunnel. A local build only.
const qa = !!process.env.QA_BUILD;
if (qa && process.env.CI) throw new Error('QA_BUILD opens the debug flags on every host: never built in CI or deployed');
const build = `${version}+${git('rev-parse --short=7 HEAD') || 'dev'}${qa ? '-qa' : ''}`;
// `DEV_HTTPS=1 npm run dev`: https on the LAN with a self-signed certificate (.cert/, gitignored; made once with `openssl req -x509 -newkey rsa:2048 -nodes -keyout .cert/dev.key -out .cert/dev.crt -subj /CN=mulassa-dev -addext subjectAltName=IP:<LAN-IP>`
// «?final»). Phones need a secure context for Web Share with files and the clipboard; http://192.168.x.x has neither.
const https = process.env.DEV_HTTPS ? { key: readFileSync('.cert/dev.key'), cert: readFileSync('.cert/dev.crt') } : undefined;
// A home-screen app on iOS wakes from memory instead of reloading: src/services/update.js compares this file with its own build.
// tap/index.html's #build-check carries the same build, so a page kept from before a deploy reloads before the game boots.
const buildStamp = { name: 'build-stamp', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) }); },
  transformIndexHtml: html => html.replace("'__MULASSA_BUILD__'", JSON.stringify(build)) };
// One page per mini-game (docs/jocs/README.md): a full navigation is what frees the main game's memory.
// index.html is the launcher, the site's home; each game has its folder at the root (a new one adds its line here).
const pages = ['index.html', 'tap/index.html', 'pop/index.html', 'lane/index.html', 'memory/index.html', 'alchemy/index.html'];
// A game page's boot watchdog must run even when its module fails to load: inlined as a classic script, never bundled.
// Its boot screen's running Mulassa is painted before any script: one copy for every game (packages/plassa/src/mula-load.html).
const WATCHDOG = '<script id="boot-watchdog" src="/packages/plassa/src/boot-watchdog.js"></script>';
// and its first funny line, before the first paint (packages/plassa/src/boot-first-line.js), from every language's boot catalogue
function bootLinesTable(withLines) {
  const aliases = bootAliases(), lines = {}, recovery = {};
  for (const code of new Set(Object.values(aliases))) {
    const words = JSON.parse(readFileSync(`src/jocs/menu/locales/${code}.json`, 'utf8'));
    recovery[code] = { title: words['fail.title'], text: words['fail.text'], retry: words['fail.retry'] };
    if (withLines) {
      const boot = JSON.parse(readFileSync(`src/i18n/locales/${code}/boot.json`, 'utf8'));
      lines[code] = Object.entries(boot).filter(([key]) => key.startsWith('boot.joke.')).map(([, line]) => line);
    }
  }
  return JSON.stringify({ aliases, segments: URL_SEGMENTS, lines, recovery });
}
// mulassa.cat's own sheets (Configuració, Perfil, Bústia, Privadesa…), one copy in tap/index.html: a game page names them in
// <!-- mulassa-sheets: id … --> and gets those <dialog>s as they are, in a <template> (no DOM on the boot); their code is
// mulassa.cat's, loaded by the game, which puts them in the page
const mainSheet = id => readFileSync('tap/index.html', 'utf8').match(new RegExp(`<dialog id="${id}"[\\s\\S]*?</dialog>`))?.[0] ?? (() => { throw new Error(`tap/index.html has no <dialog id="${id}">`); })();
const jocsPage = { name: 'jocs-page', transformIndexHtml: { order: 'pre', handler: html => html
  .replace(/<!-- mulassa-sheets: ([\w\s-]+?) -->/, (_, ids) => `<template id="mulassa-sheets">${ids.split(/\s+/).map(mainSheet).join('\n')}</template>`)
  .replace('<!-- boot-first-line -->', () => `<script id="boot-first-line">${readFileSync('packages/plassa/src/boot-first-line.js', 'utf8').replace('__BOOT_LINES__', () => bootLinesTable(html.includes('id="boot-line"')))}</script>`)
  .replace(WATCHDOG, () => `<script id="boot-watchdog">${readFileSync('packages/plassa/src/boot-watchdog.js', 'utf8')}</script>`)
  .replace('<!-- mula-load -->', () => readFileSync('packages/plassa/src/mula-load.html', 'utf8').trim())
  .replaceAll(/<!-- (music-icon|dice-icon) -->/g, (_, icon) => readFileSync(`packages/plassa/src/${icon}.html`, 'utf8').trim()) } }; // every game's ♫ button, one copy
// /jocs/ stays the launcher, byte for byte: installed launcher icons start there and the app opens /jocs/index.html.
const launcherCopy = { name: 'launcher-copy', enforce: 'post', generateBundle(_, bundle) { this.emitFile({ type: 'asset', fileName: 'jocs/index.html', source: bundle['index.html'].source }); } };
// tap/index.html boots through src/tap-boot.js (dynamic import('./main.js') to catch WebKit async-module throws);
// preload main's chunk and its static imports in HTML so the dynamic boundary adds no extra network round-trip.
const tapPreload = { name: 'tap-preload', transformIndexHtml: { order: 'post', handler(html, ctx) {
  if (!ctx.path?.endsWith('tap/index.html') || !ctx.bundle) return html;
  const main = Object.values(ctx.bundle).find(c => c.type === 'chunk' && (c.facadeModuleId?.endsWith('/src/main.js') || Object.keys(c.modules || {}).some(m => m.endsWith('/src/main.js'))));
  if (!main) return html;
  const seen = new Set(), queue = [main.fileName];
  while (queue.length) {
    const f = queue.shift();
    if (seen.has(f)) continue;
    seen.add(f);
    const chunk = ctx.bundle[f];
    if (chunk?.imports) queue.push(...chunk.imports);
  }
  const links = [...seen].filter(f => !html.includes(`/${f}"`)).map(f => `  <link rel="modulepreload" crossorigin href="/${f}">`).join('\n');
  return links ? html.replace('</head>', `${links}\n</head>`) : html;
} } };
// The dev server answers /jocs/ and /<lang>/… with the page they copy; the build writes real files (tools/deploy/page-variants.mjs).
const editionPaths = { name: 'edition-paths', configureServer: server => { server.middlewares.use((req, _, next) => {
  const [path, ...query] = req.url.split('?'), bare = langPath(path, 'ca');
  if (bare) req.url = [bare === '/jocs/' ? '/' : bare, ...query].join('?');
  next();
}); } };
// Opaque chunk and asset names: content blockers match words like install-app, install or sentry in Rollup's default
// [name]-[hash] filenames, breaking mini-game settings/publish chunks and /tap/'s boot. Entries stay index-[hash].js for the boot watchdogs.
const rollupOptions = { input: pages, output: { chunkFileNames: 'assets/c-[hash].js', assetFileNames: 'assets/a-[hash][extname]' } };
// Keep playtests intact until a manual reload; file watching still invalidates cached modules.
export default defineConfig({ define: { __APP_VERSION__: JSON.stringify(version), __APP_BUILD__: JSON.stringify(build), __QA_BUILD__: JSON.stringify(qa) }, build: { rollupOptions }, server: { https, hmr: false }, plugins: [jocsPage, musicEditor(), unreleasedFigure(UNRELEASED_IDS), buildStamp, versionPublicMedia(), launcherCopy, tapPreload, editionPaths] }); // dev-only backends; buildStamp: the build's /version.json
