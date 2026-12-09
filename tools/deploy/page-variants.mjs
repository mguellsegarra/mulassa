// Every released language's own address for the game pages (/es/, /es/tap/, /es/pop/…; Catalan stays at the root and is x-default):
// the built page copied, its <head> translated and its in-site links kept in the language, with reciprocal hreflang on every copy. Run after `vite build` (seo-pages.mjs).
// Head words: tools/deploy/seo-content/<code>.json `pages.<id>`; a missing key keeps the Catalan one. Never a redirect by browser language.
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { LANGS, DEFAULT_LANG, localHref, langSegment } from '../../packages/plassa/src/locale.js';

const SITE = 'https://mulassa.cat';
// src: the built page; paths: where it is served; canonical: the one search keeps; words: what proves a language is supported
export const PAGES = {
  jocs: { src: 'index.html', paths: ['/', '/jocs/'], canonical: '/', words: l => `src/jocs/menu/locales/${l}.json` }, // the site's home
  tap: { src: 'tap/index.html', paths: ['/tap/'], canonical: '/tap/', words: l => `src/i18n/locales/${l}/ui.json` },
  pop: { src: 'pop/index.html', paths: ['/pop/'], canonical: '/pop/', words: l => `src/jocs/games/pop/locales/${l}.json` },
  lane: { src: 'lane/index.html', paths: ['/lane/'], canonical: '/lane/', words: l => `src/jocs/games/lane/locales/${l}.json` },
  memory: { src: 'memory/index.html', paths: ['/memory/'], canonical: '/memory/', words: l => `src/jocs/games/memory/locales/${l}.json` },
  alchemy: { src: 'alchemy/index.html', paths: ['/alchemy/'], canonical: '/alchemy/', unlisted: true, // out of 1.6.0: no sitemap or llms.txt entry until it ships
    words: l => `src/jocs/games/alquimia/locales/${l}.json` },
};
export const pageLangs = page => LANGS.filter(l => existsSync(new URL(`../../${page.words(l)}`, import.meta.url)));
export const editionPath = (code, path) => (code === DEFAULT_LANG ? path : `/${langSegment(code)}${path}`);

const attr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// which tags carry each head word
const TAGS = {
  title: [], description: ['name="description"'], ogTitle: ['property="og:title"', 'name="twitter:title"'],
  ogDescription: ['property="og:description"', 'name="twitter:description"'], ogImageAlt: ['property="og:image:alt"', 'name="twitter:image:alt"'],
};

export function editionHtml(html, page, code, content) {
  const cut = html.indexOf('</head>');
  let head = html.slice(0, cut);
  // a pattern that finds nothing means the page's head changed shape: fail the build, never ship a copy half translated
  const put = (re, value) => { if (!re.test(head)) throw new Error(`${page.src}: no ${re.source} in <head>`); head = head.replace(re, (_, a, b) => a + value + b); };
  head = head.replace(/<link rel="alternate" hreflang="[^>]*>\n/g, '');
  const links = [...pageLangs(page).map(l => [l, l]), ['x-default', DEFAULT_LANG]]
    .map(([hreflang, l]) => `<link rel="alternate" hreflang="${hreflang}" href="${SITE}${editionPath(l, page.canonical)}">\n`).join('');
  put(/()(<link rel="canonical")/, links);
  if (code !== DEFAULT_LANG) {
    const url = `${SITE}${editionPath(code, page.canonical)}`, words = content[code]?.pages?.[Object.keys(PAGES).find(id => PAGES[id] === page)] ?? {};
    put(/(<html lang=")ca(")/, code);
    put(/(<link rel="canonical" href=")[^"]*(")/, url);
    put(/(<meta property="og:url" content=")[^"]*(")/, url);
    put(/(<meta property="og:locale" content=")[^"]*(")/, content[code].ogLocale);
    if (words.title) put(/(<title>)[^<]*(<\/title>)/, attr(words.title));
    for (const [key, tags] of Object.entries(TAGS)) if (words[key]) for (const tag of tags) put(new RegExp(`(<meta ${tag} content=")[^"]*(")`), attr(words[key]));
    // JSON-LD: the language everywhere, and the address and description of the node that is this page (the WebSite node keeps its own)
    head = head.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, open, json, close) => open + JSON.stringify(JSON.parse(json, (key, value) => {
      if (key === 'inLanguage') return code;
      if (value?.url === `${SITE}${page.canonical}` && value['@type'] !== 'WebSite') return { ...value, url, ...(words.description && { description: words.description }) };
      return value;
    })).replace(/</g, '\\u003c') + close);
  }
  const body = html.slice(cut); // static links too, for a crawler or a new tab
  return head + (code === DEFAULT_LANG ? body : body.replace(/(<a\s[^>]*?href=")(\/[^"]*)(")/g, (_, a, href, b) => a + localHref(href, `/${langSegment(code)}/`) + b));
}

export async function writePageVariants(dist, content) {
  for (const page of Object.values(PAGES)) {
    const built = await readFile(resolve(dist, page.src), 'utf8');
    for (const code of pageLangs(page).filter(l => content[l])) {
      const html = editionHtml(built, page, code, content);
      for (const path of page.paths) {
        const file = resolve(dist, `.${editionPath(code, path)}index.html`);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, html);
      }
    }
  }
}
