// The SEO/agent files: tools/deploy/seo-pages.mjs writes /about/ (HTML + Markdown) and /index.md; public/ holds robots, sitemap, llms.txt.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, access, rm, readdir, mkdir, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { writeSeoPages, loadContent, sitemapXml, llmsTxt } from '../../tools/deploy/seo-pages.mjs';
import { PAGES, pageLangs, editionPath, writePageVariants } from '../../tools/deploy/page-variants.mjs';
import { LANGS, langSegment } from '../../src/i18n/locale.js';

const dist = await mkdtemp(join(tmpdir(), 'mulassa-seo-'));
const pub = name => readFile(new URL(`../../public/${name}`, import.meta.url), 'utf8');
try {
  await writeSeoPages(dist);
  const page = await readFile(join(dist, 'about/index.html'), 'utf8');
  const md = await readFile(join(dist, 'about/index.md'), 'utf8');
  assert.equal(page.match(/<h1>/g).length, 1, 'one H1');
  assert.match(page, /<link rel="canonical" href="https:\/\/mulassa\.cat\/about\/">/);
  // /about/ and the 404 sit on the game's loading cover: its dark (base.css --page-edge) under the same tiles, and the bar in it
  const edge = (await readFile(new URL('../../src/styles/base.css', import.meta.url), 'utf8')).match(/--page-edge: (#[0-9a-f]{6})/)[1];
  for (const [name, html] of [['/about/', page], ['404.html', await pub('404.html')]]) {
    assert.match(html, new RegExp(`body \\{[^}]*background: ${edge};`), `${name}: the loading cover's background (${edge})`);
    assert(html.includes(`<meta name="theme-color" content="${edge}">`), `${name}: the browser bar in the same colour`);
  }
  assert.match(page, /rel="icon"[^>]*favicon-32\.png/, 'the page has the game\'s favicon');
  assert.match(page, /rel="alternate" type="text\/markdown" href="\/about\/index\.md"/);
  assert.match(page, /og:image:width" content="1200"[\s\S]*og:image:height" content="630"[\s\S]*og:image:alt" content="Logotip de Mulassa sobre les cinc icones/); // the launcher's card: /about/ is about Mulassa
  assert(page.includes('<meta property="og:image" content="https://mulassa.cat/og-jocs.jpg">') && page.includes('content="max-image-preview:large"'), 'the launcher\'s preview and large images');
  assert(page.includes('<a href="/pop/">Mulassa Pop</a>') && page.includes('<a href="/alchemy/">Mulassa Alchemy</a>') && page.includes('<a href="/">Mulassa</a>'), '/about/ links the home and the games');
  assert.match(page, /mailto:holi@mulassa\.cat/, 'the contact address is a link');
  const ld = JSON.parse(page.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)[1]);
  assert.equal(ld['@type'], 'AboutPage');
  assert.equal(ld.video.length, 2);
  assert(!/\{cor\}|\{campanar\}|\{uaf\}/.test(page + md), 'every placeholder is rendered');
  assert(/Marc Güell Segarra/.test(page + md) && !/Marc Güell(?! Segarra)/.test(page + md), 'always both surnames');
  for (const file of ['index.md', 'tap/index.md', 'about/index.md']) await access(join(dist, file));
  // everything the page points at is a file we ship (public/ or generated)
  for (const [, url] of page.matchAll(/(?:src|href|poster)="(\/[^"#]+)"/g)) {
    if (url.endsWith('/') || url.endsWith('/index.md')) continue; // the game pages (index.html at the root of each) and the Markdown twins
    await access(new URL(`../../public${url}`, import.meta.url));
  }
  assert(page.includes('id="autoria-i-credits"') && /href="\/about\/#autoria-i-credits"[^>]*>Crèdits</.test(await readFile(new URL('../../tap/index.html', import.meta.url), 'utf8')), 'Configuració\'s «Crèdits» link lands on the credits section');
  const home = await readFile(new URL('../../tap/index.html', import.meta.url), 'utf8');
  const title = home.match(/<title>([^<]*)<\/title>/)[1];
  const desc = home.match(/<meta name="description" content="([^"]*)"/)[1];
  assert(title.length >= 30 && title.length <= 70, `title ${title.length} chars`);
  assert(desc.length >= 120 && desc.length <= 160, `description ${desc.length} chars`);
  const graph = JSON.parse(home.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)[1])['@graph'];
  assert.deepEqual(graph.map(n => n['@type']), ['WebSite', 'Person', 'VideoGame']);
  assert(graph[1].sameAs.length >= 3 && graph[1].contactPoint.email, 'the author node has profiles and a contact');
  const robots = await pub('robots.txt');
  assert.match(robots, /Sitemap: https:\/\/mulassa\.cat\/sitemap\.xml/);
  const sitemap = await pub('sitemap.xml');
  for (const loc of ['https://mulassa.cat/', 'https://mulassa.cat/tap/', 'https://mulassa.cat/about/']) assert(sitemap.includes(`<loc>${loc}</loc>`), loc);
  const llms = await pub('llms.txt');
  assert(llms.startsWith('# Mulassa\n'));
  for (const [, url] of llms.matchAll(/\]\((https:\/\/mulassa\.cat\/[^)]+)\)/g)) {
    const path = new URL(url).pathname;
    if (path.endsWith('.md')) await access(join(dist, path));
    else if (path.endsWith('/')) await access(new URL(`../..${path}index.html`, import.meta.url)); // a page of its own
    else await access(new URL(`../../public${path}`, import.meta.url));
  }
  // The generated sitemap/llms.txt equal the Catalan base while only `ca` exists
  assert.equal(sitemapXml(['ca']), sitemap);
  assert.equal(llmsTxt(llms, { ca: {} }), llms);
  assert((page.match(/hreflang="[^"]+"/g) ?? []).length === (await readdir(new URL('../../tools/deploy/seo-content/', import.meta.url))).filter(f => f.endsWith('.json')).length + 1, 'the Catalan page lists every edition and x-default');

  // Multi-language: a fixture (never a persistent file) copied from ca with changed text
  const ca = (await loadContent()).ca;
  const fx = structuredClone(ca);
  fx.lang = 'xx'; fx.ogLocale = 'xx_XX'; fx.projecte.title = 'Titol xx'; fx.projecte.lead = 'Lead xx'; fx.ui.play = 'Play xx';
  const multi = await mkdtemp(join(tmpdir(), 'mulassa-seo-xx-'));
  try {
    await writeSeoPages(multi, { ca, xx: fx });
    const pages = { ca: 'about/', xx: 'xx/about/' };
    const hrefs = { ca: 'https://mulassa.cat/about/', xx: 'https://mulassa.cat/xx/about/' };
    const shape = c => JSON.stringify({ s: c.projecte.sections.map(([, ps]) => ps.length), c: c.projecte.captures.length, v: c.projecte.videos.length, k: Object.keys(c.ui) });
    assert.equal(shape(fx), shape(ca), 'same structure in every language');
    for (const [l, dir] of Object.entries(pages)) {
      const h = await readFile(join(multi, dir, 'index.html'), 'utf8');
      await access(join(multi, dir, 'index.md'));
      assert(h.includes(`<link rel="canonical" href="${hrefs[l]}">`), `${l} canonical`);
      for (const [m, url] of Object.entries(hrefs)) assert(h.includes(`<link rel="alternate" hreflang="${m}" href="${url}">`), `${l} -> ${m} hreflang`);
      assert(h.includes(`hreflang="x-default" href="${hrefs.ca}"`), `${l} x-default is Catalan`);
      assert(h.includes(`<html lang="${l === 'ca' ? 'ca' : 'xx'}" translate="no">`) && h.includes(`"inLanguage":"${l === 'ca' ? 'ca' : 'xx'}"`), `${l} lang`);
      assert(h.includes(`href="/about/index.md"`) === (l === 'ca'), `${l} md twin is its own`);
    }
    const xx = await readFile(join(multi, 'xx/about/index.html'), 'utf8');
    assert(xx.includes('href="/xx/">Play xx</a>'), 'Play keeps the page\'s language');
    assert(!xx.includes('?lang='), 'no ?lang= link on public pages');
    const sm = await readFile(join(multi, 'sitemap.xml'), 'utf8');
    for (const url of ['https://mulassa.cat/tap/', ...Object.values(hrefs)]) assert(sm.includes(`<loc>${url}</loc>`), url);
    assert((await readFile(join(multi, 'llms.txt'), 'utf8')).includes('(https://mulassa.cat/xx/about/index.md)'));
    await assert.rejects(access(join(multi, 'yy/about/index.html')), 'no page outside the language list');
  } finally {
    await rm(multi, { recursive: true, force: true });
  }
  // The game pages' editions: every supported language, its own head, one reciprocal hreflang set of canonicals + x-default
  const content = await loadContent();
  const built = await mkdtemp(join(tmpdir(), 'mulassa-editions-'));
  try {
    const root = new URL('../../', import.meta.url);
    for (const page of Object.values(PAGES)) {
      await mkdir(dirname(join(built, page.src)), { recursive: true });
      await copyFile(new URL(page.src, root), join(built, page.src));
    }
    const es = structuredClone(content.es);
    es.pages = { ...es.pages, tap: { title: 'T "es"', description: 'D es', ogTitle: 'OT es', summary: 'Resumen es' }, jocs: { ...es.pages.jocs, description: 'J es', summary: 'Inicio es' } };
    es.ui = { ...es.ui, os: 'OS es', genre: 'Genre es', notFound: { title: 'Ups! Perdida', text: 'No existe', home: 'Inicio es' } };
    await writePageVariants(built, { ...content, es });
    await writePageVariants(built, { ...content, es }); // again: no doubled links
    for (const [id, page] of Object.entries(PAGES)) {
      assert.deepEqual(pageLangs(page), LANGS, `${id}: every released language`);
      assert.equal(editionPath('zh-Hans', page.canonical), `/zh${page.canonical}`, 'short lower-case address, the language stays zh-Hans');
      const expected = [...LANGS.map(l => [l, `https://mulassa.cat${editionPath(l, page.canonical)}`]), ['x-default', `https://mulassa.cat${page.canonical}`]];
      // the Catalan words in ca.json are the heads' own: the source a translator works from
      const source = await readFile(new URL(page.src, root), 'utf8'), words = content.ca.pages[id];
      const unescape = s => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
      assert.equal(unescape(source.match(/<title>([^<]*)<\/title>/)[1]), words.title, `${id}: title`);
      for (const [key, tag] of [['description', 'name="description"'], ['ogTitle', 'property="og:title"'], ['ogDescription', 'property="og:description"'], ['ogImageAlt', 'property="og:image:alt"']])
        assert.equal(unescape(source.match(new RegExp(`<meta ${tag} content="([^"]*)"`))[1]), words[key], `${id}: ${key}`);
      for (const l of LANGS) for (const path of page.paths) {
        const html = await readFile(join(built, `.${editionPath(l, path)}index.html`), 'utf8');
        const url = `https://mulassa.cat${editionPath(l, page.canonical)}`;
        assert.deepEqual([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => [m[1], m[2]]), expected, `${l} ${path}: hreflang`);
        assert(html.includes(`<link rel="canonical" href="${url}">`) && html.includes(`<meta property="og:url" content="${url}">`), `${l} ${path}: canonical`);
        assert(new RegExp(`<html lang="${l}"`).test(html) && html.includes(`<meta property="og:locale" content="${content[l].ogLocale}">`), `${l} ${path}: language`);
        const ld = html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)[1];
        assert.deepEqual([...new Set([...ld.matchAll(/"inLanguage":"([^"]+)"/g)].map(m => m[1]))], [l], `${l} ${path}: JSON-LD language`);
        assert(ld.includes(`"url":"${url}"`), `${l} ${path}: JSON-LD address`);
        // the body's changes: its in-site links stay in the language and the crawler block is the language's own
        const bare = h => h.slice(h.indexOf('</head>')).replace(/(<div class="sr-only"[^>]*>)[\s\S]*?<\/div>/, '$1</div>');
        assert.equal(bare(html).replaceAll(`href="/${langSegment(l)}/`, 'href="/'), bare(source), `${l} ${path}: same body`);
        assert.equal(/<meta name="robots" content="noindex">/.test(html), !!page.unlisted, `${l} ${path}: noindex follows the unlisted flag`);
        if (id !== 'jocs' && !page.unlisted) assert(html.includes('content="max-image-preview:large"') || id === 'tap', `${l} ${path}: large previews`);
      }
    }
    const tap = await readFile(join(built, 'es/tap/index.html'), 'utf8');
    assert(tap.includes('<title>T &quot;es&quot;</title>') && tap.includes('<meta name="twitter:title" content="OT es">') && tap.includes('"description":"D es"'), 'a translated head');
    assert(tap.includes(`<meta property="og:description" content="${content.ca.pages.tap.ogDescription}">`), 'a missing key keeps the Catalan one');
    assert(tap.includes('<p>Resumen es <a href="/es/about/" tabindex="-1">') && tap.includes('href="/es/about/#autoria-i-credits"'), 'Tap\'s crawler block: the summary, the about and credits links in the language');
    assert(!(await readFile(join(built, 'es/lane/index.html'), 'utf8')).includes('Resumen'), 'no summary, no text, no error');
    assert((await readFile(join(built, 'es/index.html'), 'utf8')).includes('<div class="sr-only" id="seo-summary"><p>Inicio es</p><p><a href="/es/about/" tabindex="-1">'), 'the launcher\'s block');
    assert(tap.includes('"operatingSystem":"OS es"') && tap.includes('"genre":"Genre es"'), 'JSON-LD takes ui.os and ui.genre');
    assert((await readFile(join(built, 'es/index.html'), 'utf8')).includes('rel="alternate" type="text/markdown" href="/es/index.md"'), 'the launcher\'s Markdown twin in the language');
    // 404 per language (ui.notFound), the home of that language; /about/'s ids are the Catalan headings' slugs in every language
    await writeSeoPages(built, { ca: content.ca, es });
    const nf = await readFile(join(built, 'es/404.html'), 'utf8');
    assert(nf.includes('<html lang="es"') && nf.includes('<h1>Ups!<span>Perdida</span></h1>') && nf.includes('href="/es/">Inicio es</a>') && nf.includes('href="/es/about/"'), 'es/404.html');
    assert((await readFile(join(built, 'es/about/index.html'), 'utf8')).includes('id="autoria-i-credits"'), 'about ids come from the Catalan headings');
    assert((await readFile(join(built, 'es/index.md'), 'utf8')).includes('(https://mulassa.cat/es/tap/)'), 'the home Markdown of a language links its own pages');
    const home = await readFile(join(built, 'es/index.html'), 'utf8');
    assert(home.includes('<a class="game-card" href="/es/tap/"'), 'the home links the dance in its language');
    assert.equal(home, await readFile(join(built, 'es/jocs/index.html'), 'utf8'), '/<lang>/ and /<lang>/jocs/ are one page');
  } finally {
    await rm(built, { recursive: true, force: true });
  }
  console.log('seo pages ok');
} finally {
  await rm(dist, { recursive: true, force: true });
}
