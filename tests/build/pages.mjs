import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { v1Song } from '../game/v1-song.mjs';
import { readPage } from '../ui/page.mjs';
import { mkdtemp, mkdir, writeFile, access, readdir, rm, symlink, open, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { preparePages } from '../../tools/deploy/prepare-pages.mjs';
import { collectPublicMedia, versionMediaRefs } from '../../tools/deploy/version-public-media.mjs';
import { LEVELS } from '../../src/jocs/games/memory/figures.js';
import { pagesDeployNeeded } from '../../tools/deploy/pages-deploy-needed.mjs';

const pkg = { version: '1.1.0', scripts: { build: 'vite build', check: 'node check.mjs' }, dependencies: { three: '1' } };
const backupOnly = { ...pkg, scripts: { ...pkg.scripts, check: 'node check.mjs && node tests/db/db-backup.mjs' } };
const backupFiles = ['.github/workflows/db-backup.yml', '.github/workflows/deploy-pages.yml', '.gitignore',
  'README.md', 'package.json', 'docs/ops/db-backup.md', 'tests/db/db-backup.mjs', 'tests/db/db_backup_test.py',
  'tools/data/db_backup.py', 'tools/data/db-backup-requirements.txt', 'tools/deploy/pages-deploy-needed.mjs'];
assert.equal(pagesDeployNeeded(backupFiles, { beforePackage: pkg, afterPackage: backupOnly }), false);
assert.equal(pagesDeployNeeded(['.github/workflows/deploy-pages.yml']), false);
assert.equal(pagesDeployNeeded(['workers/backup-scheduler/src/index.js',
  'workers/backup-scheduler/wrangler.toml', 'tests/db/backup-scheduler.mjs'],
  { beforePackage: pkg, afterPackage: backupOnly }), false);
assert.equal(pagesDeployNeeded(['workers/feedback/src/index.js']), true);
assert.equal(pagesDeployNeeded(['tests/build/pages.mjs', 'docs/example.md']), false);
for (const path of ['src/main.js', 'public/_headers', 'index.html', 'package-lock.json', '.node-version',
  'vite.config.js', 'tools/deploy/seo-pages.mjs', 'tools/deploy/prepare-pages.mjs', 'new-build-input.js']) {
  assert.equal(pagesDeployNeeded([...backupFiles, path], { beforePackage: pkg, afterPackage: backupOnly }), true, path);
}
for (const afterPackage of [{ ...pkg, version: '1.2.0' }, { ...pkg, dependencies: { three: '2' } },
  { ...pkg, scripts: { ...pkg.scripts, build: 'vite build --mode new' } }]) {
  assert.equal(pagesDeployNeeded(['package.json'], { beforePackage: pkg, afterPackage }), true);
}
assert.equal(pagesDeployNeeded(['package.json']), true, 'unknown package content fails toward deploying');
assert.equal(pagesDeployNeeded([], { manual: true }), true, 'manual dispatch always deploys');
assert.equal(pagesDeployNeeded([], { unknownBase: true }), true, 'unknown base cannot hide a game update');
const deployWorkflow = await readFile(new URL('../../.github/workflows/deploy-pages.yml', import.meta.url), 'utf8');
const deploymentQueue = deployWorkflow.match(/^concurrency:\n((?: {2}.+\n)+)/m)?.[1] ?? '';
assert.match(deploymentQueue, /^  queue: max(?:\s+#.*)?$/m, 'a later docs-only push must not cancel a pending migration/deployment');
assert.match(deploymentQueue, /^  cancel-in-progress: false$/m, 'finish the running deployment before starting another');
assert.match(deployWorkflow, /needs: changes\n    if: needs\.changes\.outputs\.deploy == 'true'/);
assert.match(deployWorkflow, /DEPLOY_BASE_SHA: \$\{\{ github\.event\.before \}\}/);
console.log('Pages deployment change detection ok');

const song = { audio: 'music/main.mp3?v=abc123', ambient: 'music/menu.mp3?v=def456' };
const files = ['index.html', '404.html', '_headers', 'favicon.ico', 'favicon.svg', 'favicon-32.png', 'apple-touch-icon.png',
  'news-lane.jpg', 'news-memory.jpg', 'news-alchemy.jpg',
  'icon-512.png', 'manifest.webmanifest', 'tap/index.html', 'jocs/index.html', 'pop/index.html', 'lane/index.html', 'memory/index.html', 'alchemy/index.html', '_redirects', 'es/index.html', 'es/tap/index.html', 'zh/lane/index.html', 'zh/about/index.html', 'about/index.md',
  // Memory's pictures stay under /jocs/memory/ though its page is /memory/
  'jocs/memory/cards/back.svg', 'jocs/memory/cards/table.jpg', ...new Set(LEVELS.flatMap(l => l.figures.map(f => `jocs/memory/cards/${f.id}.jpg`))), 'og.jpg', 'og-jocs.jpg', 'og-pop.jpg', 'og-lane.jpg', 'og-memory.jpg', 'og-alchemy.jpg', 'og-1x1.jpg', 'og-jocs-1x1.jpg', 'og-pop-1x1.jpg', 'og-lane-1x1.jpg', 'og-memory-1x1.jpg', 'og-alchemy-1x1.jpg', 'share/mulassa-valls.jpg', 'share/drac-valls.jpg', 'sfx/applause.mp3', 'pop.webmanifest', 'pop-icon-180.png', 'pop-icon-512.png', 'jocs.webmanifest', 'jocs-icon-180.png', 'jocs-icon-512.png', 'lane.webmanifest', 'lane-icon-180.png', 'lane-icon-512.png',
  'memory.webmanifest', 'memory-icon-180.png', 'memory-icon-512.png', 'alchemy.webmanifest', 'alchemy-icon-180.png', 'alchemy-icon-512.png', 'photo-icons/drac-foc.webp', 'escuts/valls.4c7844e3.44.png', 'assets/index-abc.js', 'music/main.mp3', 'music/menu.mp3',
  'music/mulassa-taiko.wav', 'music/mulassa-taiko.mid', '.DS_Store'];
const root = await mkdtemp(join(tmpdir(), 'mulassa-pages-'));
async function fixture(name) {
  const folder = join(root, name);
  for (const file of files) {
    await mkdir(join(folder, file, '..'), { recursive: true });
    await writeFile(join(folder, file), file);
  }
  return folder;
}
try {
  { // Every file public/ really holds passes the allowlist: one it did not know stopped a deploy after its migrations had run.
    const folder = await fixture('public'), src = new URL('../../public/', import.meta.url);
    const held = (await readdir(src, { recursive: true, withFileTypes: true })).filter(e => e.isFile()).map(e => relative(fileURLToPath(src), join(e.parentPath, e.name)));
    for (const file of [...held, 'assets/c-CBLQHVae.js', 'assets/a-C4SbpsHA.png', 'assets/a-BVnP8Dox.mp3']) { await mkdir(join(folder, file, '..'), { recursive: true }); await writeFile(join(folder, file), ''); }
    const songs = await Promise.all(['mulassa', 'drac', 'bou', 'medley-nadalenc', 'aligot', 'bequetero', 'polca-ours', 'polca-cervesa'].map(async n => JSON.parse(await readFile(new URL(`../../src/song-${n}.json`, import.meta.url), 'utf8'))));
    await preparePages(folder, [song, ...songs]);
  }
  // A client requiring a new schema must never reach Pages before its migration succeeds.
  const deployWorkflow = await readFile(new URL('../../.github/workflows/deploy-pages.yml', import.meta.url), 'utf8');
  const migrationWorkflow = await readFile(new URL('../../.github/workflows/supabase-migrations.yml', import.meta.url), 'utf8');
  assert.match(deployWorkflow, /  migrate:\n    uses: \.\/\.github\/workflows\/supabase-migrations\.yml/);
  // validate (tag == package.json) → test → migrate → functions → Pages: no backend change before the tag check and a green suite
  assert.match(deployWorkflow, /  test:\n    needs: validate\n/);
  assert.match(deployWorkflow, /  migrate:\n    uses: [^\n]+\n    needs: test\n/);
  assert.match(deployWorkflow, /  functions:\n    needs: migrate\n/);
  assert.match(deployWorkflow, /  deploy:\n    needs: functions\n/);
  assert(!/if:.*(?:always\(|failure\(|cancelled\()/.test(deployWorkflow), 'deployment cannot bypass a failed migration');
  assert.match(migrationWorkflow, /  workflow_call:\n(?:    .*\n|      .*\n|        .*\n)*?    secrets:\n      SUPABASE_DB_PASSWORD:\n        required: true/);
  // Two channels from main: a push builds beta on the test project, only a version tag reaches production.
  assert.match(deployWorkflow, /branches: \[main\]\n    tags: \['v\*'\]/);
  assert.match(deployWorkflow, /environment: \$\{\{ github\.ref_type == 'tag' && 'production' \|\| 'beta' \}\}/);
  assert.match(deployWorkflow, /\*oajlkitufibpfvhgtqwr\*\) echo "beta needs the test Supabase/, 'beta never builds against the real leaderboard');
  assert.match(migrationWorkflow, /environment: \$\{\{ inputs\.environment \}\}/);
  assert.match(migrationWorkflow, /"\$PROJECT_REF" = oajlkitufibpfvhgtqwr \]; then echo "beta must not migrate production"; exit 1/);
  assert(!/  push:/.test(migrationWorkflow), 'one migration run per deployment, rather than a parallel push trigger');
  assert.match(migrationWorkflow, /supabase db push --yes --db-url/);
  const valid = await fixture('valid');
  const result = await preparePages(valid, song);
  assert(result.includes('404.html'), 'ship the root 404 to disable the SPA fallback');
  assert(result.includes('music/main.mp3'));
  assert(!result.includes('music/mulassa-taiko.wav'));
  await assert.rejects(access(join(valid, 'music/mulassa-taiko.wav')));
  // the games sheet's pictures and clips ship; a clip anywhere else does not
  const games = await fixture('games');
  for (const name of ['jocs/menu/cards/pop.jpg', 'jocs/menu/hero/pop.jpg', 'jocs/menu/video/pop.mp4', 'jocs/menu/video/pop-tall.mp4', 'jocs/menu/video/pop.jpg', 'assets/menu-music-BVnP8Dox.mp3']) {
    await mkdir(join(games, name, '..'), { recursive: true });
    await writeFile(join(games, name), name);
  }
  const gamesResult = await preparePages(games, song);
  // …and a home's music, which Vite puts in assets/ under a hashed name (the first 1.3.0 deploy to beta stopped on it)
  for (const name of ['jocs/menu/hero/pop.jpg', 'jocs/menu/video/pop.mp4', 'jocs/menu/video/pop-tall.mp4', 'jocs/menu/video/pop.jpg', 'assets/menu-music-BVnP8Dox.mp3']) assert(gamesResult.includes(name), name);
  const strayClip = await fixture('stray-clip');
  await mkdir(join(strayClip, 'jocs/menu/cards'), { recursive: true });
  await writeFile(join(strayClip, 'jocs/menu/cards/pop.mp4'), 'clip');
  await assert.rejects(preparePages(strayClip, song), /Unexpected deployment file/);
  for (const [build, ok] of [['1.4.0+abc1234', true], ['1.4.0+abc1234-qa', false]]) {
    const stamped = await fixture(`stamp-${ok}`);
    await writeFile(join(stamped, 'version.json'), JSON.stringify({ build }));
    if (ok) assert((await preparePages(stamped, song)).includes('version.json'));
    else await assert.rejects(preparePages(stamped, song), /QA build/);
  }
  const multi = await fixture('multi');
  const dracSong = { audio: 'music/drac-taiko.mp3?v=abc123', ambient: 'music/drac-taiko-ambient.mp3?v=def456' };
  for (const name of ['music/drac-taiko.mp3', 'music/drac-taiko-ambient.mp3', 'music/drac-taiko.mid']) await writeFile(join(multi, name), name);
  const multiResult = await preparePages(multi, [song, dracSong]);
  assert(multiResult.includes('music/drac-taiko.mp3'));
  assert(multiResult.includes('music/drac-taiko-ambient.mp3'));
  assert(!multiResult.includes('music/drac-taiko.mid'));
  await assert.rejects(access(join(multi, 'music/drac-taiko.mid')));
  const missingDrac = await fixture('missing-drac');
  await assert.rejects(preparePages(missingDrac, [song, dracSong]), /Missing deployment file: music\/drac-taiko/);
  for (const unexpected of ['xx/index.html', 'zh-Hans/index.html', 'projecte/index.html', 'es/other/index.html', '_worker.js', '.env', 'functions/api.js', 'music/private.wav']) {
    const folder = await fixture(unexpected.replaceAll('/', '-'));
    await mkdir(join(folder, unexpected, '..'), { recursive: true });
    await writeFile(join(folder, unexpected), 'unexpected');
    await assert.rejects(preparePages(folder, song), /Unexpected deployment file/);
    await access(join(folder, 'music/mulassa-taiko.wav')); // Validation fails before trimming.
  }
  const missing = await fixture('missing');
  await rm(join(missing, 'music/main.mp3'));
  await assert.rejects(preparePages(missing, song), /Missing deployment file/);
  const missing404 = await fixture('missing-404');
  await rm(join(missing404, '404.html'));
  await assert.rejects(preparePages(missing404, song), /Missing deployment file: 404\.html/);
  const notFound = await readFile(new URL('../../public/404.html', import.meta.url), 'utf8');
  assert.match(notFound, /<html lang="ca" translate="no">/);
  assert.match(notFound, /<meta name="robots" content="noindex">/);
  assert.match(notFound, /href="\/"/);
  assert.match(notFound, /href="\/about\/"/);
  assert(!/<script\b|http-equiv="refresh"/i.test(notFound), 'the 404 must not load or redirect to the game');
  await assert.rejects(preparePages(missing, { ...song, audio: 'https://example.com/main.mp3' }),
    /Expected local content-versioned MP3/);
  const linked = await fixture('symlink');
  await symlink(join(linked, 'index.html'), join(linked, 'assets/link.js'));
  await assert.rejects(preparePages(linked, song), /Symlink in deployment/);
  const oversized = await fixture('oversized');
  const handle = await open(join(oversized, 'music/main.mp3'), 'w');
  await handle.truncate(25 * 1024 * 1024 + 1);
  await handle.close();
  await assert.rejects(preparePages(oversized, song), /Pages file size exceeded/);
  console.log('Pages deployment contracts ok');

  // public/_headers: hashed assets and versioned music cached for a year, the page always revalidated.
  const rules = {};
  let rule = null;
  for (const line of (await readFile(new URL('../../public/_headers', import.meta.url), 'utf8')).split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    if (!/^\s/.test(line)) rules[rule = line.trim()] = {};
    else { const [k, ...v] = line.trim().split(':'); rules[rule][k.toLowerCase()] = v.join(':').trim(); }
  }
  for (const path of ['/assets/*', '/music/*', '/escuts/*', '/fonts/*', '/sfx/*', '/captures/*', '/videos/*', '/song-notes/*', '/fons/*', '/photo-icons/*', '/share/*', '/jocs/menu/*', '/jocs/pop/*', '/jocs/memory/*', '/jocs/alchemy/*']) {
    assert.match(rules[path]?.['cache-control'] ?? '', /max-age=31536000/, `${path} cached for a year`);
    assert.match(rules[path]['cache-control'], /immutable/);
  }
  const media = collectPublicMedia(fileURLToPath(new URL('../../public', import.meta.url)));
  const dracHash = media.files.get('/song-notes/drac.webp'), brasaHash = media.files.get('/fons/brasa.webp');
  const fontHash = media.files.get('/fonts/baloo-2-latin.woff2'), sfxHash = media.files.get('/sfx/applause.mp3');
  assert.match(dracHash ?? '', /^[0-9a-f]{8}$/, 'song-notes/drac.webp gets an 8-hex content hash');
  assert.match(brasaHash ?? '', /^[0-9a-f]{8}$/, 'fons/brasa.webp gets an 8-hex content hash');
  assert.match(fontHash ?? '', /^[0-9a-f]{8}$/, 'fonts/baloo-2-latin.woff2 gets an 8-hex content hash');
  assert.match(sfxHash ?? '', /^[0-9a-f]{8}$/, 'sfx/applause.mp3 gets an 8-hex content hash');
  assert.match(media.dirs['/jocs/alchemy/cards/'] ?? '', /^[0-9a-f]{8}$/, 'dynamic media folders get a directory hash');
  const sample = '<link rel="preload" href="/fons/brasa.webp"><style>@font-face{src:url(/fonts/baloo-2-latin.woff2)}body{background:url(/fons/brasa.webp)}</style><script>const a="/song-notes/drac.webp",b="https://mulassa.cat/song-notes/drac.webp",c="/sfx/applause.mp3";</script>';
  const rewritten = versionMediaRefs(sample, media.files);
  assert.equal(rewritten, `<link rel="preload" href="/fons/brasa.webp?v=${brasaHash}"><style>@font-face{src:url(/fonts/baloo-2-latin.woff2?v=${fontHash})}body{background:url(/fons/brasa.webp?v=${brasaHash})}</style><script>const a="/song-notes/drac.webp?v=${dracHash}",b="https://mulassa.cat/song-notes/drac.webp",c="/sfx/applause.mp3?v=${sfxHash}";</script>`);
  assert.equal(versionMediaRefs(rewritten, media.files), rewritten, 'media URL versioning is idempotent');
  // every page is named by exactly one Cache-Control rule: Pages joins the headers of all that match
  const matching = url => Object.entries(rules).filter(([p, r]) => r['cache-control'] && new RegExp(`^${p.replace('*', '.*').replace(':lang', '[^/]+')}$`).test(url));
  for (const url of ['/', '/index.html', '/es/', ...['tap', 'jocs', 'pop', 'lane', 'memory', 'alchemy'].flatMap(p => [`/${p}/`, `/${p}/index.html`, `/es/${p}/`, `/es/${p}/index.html`])])
    assert.deepEqual(matching(url).map(([, r]) => r['cache-control']), ['no-cache'], `${url} revalidates, once`);
  // the old mini-game addresses move to the root; nothing catches the launcher at /jocs/ or the pictures under /jocs/<id>/
  const redirects = (await readFile(new URL('../../public/_redirects', import.meta.url), 'utf8')).split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split(' '));
  for (const game of ['lane', 'memory', 'alchemy']) for (const pre of ['', '/:lang']) assert.deepEqual(redirects.find(([from]) => from === `${pre}/jocs/${game}/`)?.slice(1), [`${pre}/${game}/`, '301']);
  for (const [from, to] of [['/projecte/', '/about/'], ['/projecte/index.md', '/about/index.md'], ['/:lang/projecte/', '/:lang/about/'], ['/:lang/projecte/index.md', '/:lang/about/index.md'], ['/zh-Hans/*', '/zh/:splat']])
    assert.deepEqual(redirects.find(r => r[0] === from)?.slice(1), [to, '301'], from);
  assert(redirects.every(([from]) => /(\/jocs\/(lane|memory|alchemy)|\/projecte)(\/|\/index\.(html|md))?$|^\/zh-Hans(\/\*)?$/.test(from)), 'old paths only');
  assert.equal(rules['/*']['cache-control'], undefined, 'no site-wide Cache-Control (Pages would merge it into every rule)');
  assert.equal(rules['/*']['x-content-type-options'], 'nosniff');
  assert.equal(rules['https://beta.mulassa.cat/*']?.['x-robots-tag'], 'noindex', 'beta stays out of search engines');
  assert.equal(rules['/*']['strict-transport-security'], 'max-age=31536000', 'HSTS for a year, never includeSubDomains');
  const real = JSON.parse(await readFile(new URL('../../src/song-mulassa.json', import.meta.url), 'utf8'));
  // An old tab may retry its audio download after the new deployment, without its old cached response.
  assert.notEqual(real.audio.split('?')[0], v1Song.audio.split('?')[0], 'short audio must not replace the original chart\'s URL');
  assert.equal(real.legacyAudio, v1Song.audio, 'keep the exact URL requested by an old client');
  for (const url of [real.audio, real.legacyAudio]) {
    const [path, version] = url.split('?v=');
    const bytes = await readFile(new URL(`../../public/${path}`, import.meta.url));
    assert.equal(createHash('sha1').update(bytes).digest('hex').slice(0, 10), version, `correct recording for ${url}`);
  }
  const compatible = await fixture('legacy-audio');
  await writeFile(join(compatible, 'music/legacy.mp3'), 'legacy recording');
  const withLegacy = { ...song, legacyAudio: 'music/legacy.mp3?v=123abc' };
  assert((await preparePages(compatible, withLegacy)).includes('music/legacy.mp3'), 'deploy the audio needed by old clients');
  await rm(join(compatible, 'music/legacy.mp3'));
  await assert.rejects(preparePages(compatible, withLegacy), /Missing deployment file: music\/legacy\.mp3/);
  for (const url of [real.audio, real.ambient]) assert.match(url, /^music\/[\w-]+\.mp3\?v=[a-f0-9]+$/, 'immutable music needs a versioned URL');
  console.log('Pages cache headers ok');

  // The old Pages host redirects to mulassa.cat before anything else loads (path, query and hash kept), from the dance and from the
  // home; preview deployments and dev hosts stay. No CSP in _headers may block the inline scripts.
  const early = (page, find) => {
    const head = page.slice(0, page.indexOf('</head>'));
    const script = head.match(find)?.[1];
    assert(script, 'inline redirect script in <head>');
    assert(head.indexOf(script) < Math.min(...['<style', '<link rel="preload"', 'type="module"'].map(s => head.indexOf(s)).filter(i => i >= 0)),
      'the redirect runs before styles, preloads and the bundle');
    return script;
  };
  const tapPage = readPage(), home = await readFile(new URL('../../index.html', import.meta.url), 'utf8');
  const redirect = early(tapPage, /<script>([^<]*mulassa-tap-tap-dance\.pages\.dev[^<]*)<\/script>/), oldLinks = early(home, /<script id="old-links">([^<]*)<\/script>/);
  assert.match(tapPage, /<link rel="canonical" href="https:\/\/mulassa\.cat\/tap\/">/);
  assert.match(home, /<link rel="canonical" href="https:\/\/mulassa\.cat\/">/);
  assert.match(home, /<a [^>]*href="\/tap\/"/, 'a crawlable link to the dance');
  assert(!Object.values(rules).some(r => /(script|default)-src/.test(r['content-security-policy'] ?? '')), 'no CSP that would block the inline redirect (frame-ancestors alone is fine)');
  assert(Object.values(rules).some(r => /frame-ancestors 'none'/.test(r['content-security-policy'] ?? '') && r['x-frame-options'] === 'DENY'), 'the game cannot be framed');
  const { runInNewContext } = await import('node:vm');
  const visit = (script, { hostname = 'mulassa.cat', pathname = '/', search = '', hash = '', installed = false, standalone, referrer = '', Capacitor } = {}) => {
    const went = { to: null, rewritten: null };
    const location = { hostname, origin: `https://${hostname}`, pathname, search, hash, replace(url) { went.to = url; } };
    runInNewContext(script, { window: { Capacitor }, location, history: { replaceState: (_, __, url) => { went.rewritten = url; } }, navigator: { standalone },
      matchMedia: () => ({ matches: installed }), document: { referrer } });
    return went;
  };
  for (const script of [redirect, oldLinks]) {
    const old = { hostname: 'mulassa-tap-tap-dance.pages.dev' };
    assert.equal(visit(script, { ...old, search: '?ref=abc123&mute', hash: '#x' }).to, 'https://mulassa.cat/?ref=abc123&mute#x');
    assert.equal(visit(script, { ...old, pathname: '/index.html' }).to, 'https://mulassa.cat/index.html');
  }
  for (const hostname of ['abc123.mulassa-tap-tap-dance.pages.dev', 'mulassa.cat', 'localhost', '192.168.1.20'])
    assert.equal(visit(redirect, { hostname, search: '?ref=abc123' }).to, null, `${hostname} stays`);
  // the home's old links (docs/agents/seo.md)
  const to = from => visit(oldLinks, from).to;
  assert.equal(to({}), null, 'a plain visit stays');
  for (const search of ['?figura=drac-valls', '?perf', '?autoplay&from=40', '?lang=xx', '?lang=constructor']) assert.equal(to({ search }), null, `${search} stays on the launcher`);
  for (const hash of ['#nom-pop', '#nom-lane-canvi']) assert.equal(to({ hash }), `/tap/${hash}`);
  assert.equal(to({ hash: '#nom-pop', search: '?lang=es' }), '/tap/?lang=es#nom-pop');
  assert.equal(to({ search: '?lang=es' }), '/es/');
  assert.equal(to({ search: '?perf&lang=zh-CN&repte=1-1', hash: '#jocs' }), '/zh/?perf#jocs');
  assert.equal(to({ search: '?lang=ca&perf' }), '/?perf');
  assert.equal(to({ hash: '#jocs', installed: true, search: '?perf' }), null);
  assert.deepEqual(visit(oldLinks, { search: '?repte=94-2' }), { to: null, rewritten: '/' });
  assert.deepEqual(visit(oldLinks, { search: '?perf&repte=94-2', installed: true }), { to: null, rewritten: '/?perf' });
  // the app: bare paths get their file; its start goes to the dance only with the old app's plugin; no editions there
  const app = { Plugins: {} };
  assert.equal(to({ Capacitor: app, pathname: '/tap', search: '?perf', hash: '#a' }), '/tap/index.html?perf#a');
  assert.equal(to({ Capacitor: app, pathname: '/pop/' }), '/pop/index.html');
  assert.equal(to({ Capacitor: app, pathname: '/index.html' }), null);
  assert.equal(to({ Capacitor: { Plugins: { Mulassa: {} } }, pathname: '/index.html' }), '/tap/index.html');
  assert.equal(to({ Capacitor: app, search: '?lang=es' }), null);
  assert.equal(to({ installed: true }), '/tap/', 'the old installed icon');
  assert.equal(to({ standalone: true }), '/tap/', 'iOS');
  assert.equal(to({ installed: true, referrer: 'https://mulassa.cat/lane/' }), null, 'the way back from a game stays');
  for (const pathname of ['/jocs/', '/es/']) assert.equal(to({ pathname, installed: true, search: '?perf' }), null, `${pathname} is never moved`);
  console.log('Canonical host redirect ok');
} finally {
  await rm(root, { recursive: true, force: true });
}
