// One content, two renderings: /about/ (HTML) and /about/index.md + /tap/index.md (Markdown for agents; /index.md is the home's, from the pages' own head words), written into dist/
// after the build. Edit the text in tools/deploy/seo-content/<lang>.json only; llms.txt, robots.txt and sitemap.xml are plain files in public/.
import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { PAGES, pageLangs, editionPath, writePageVariants, slug } from './page-variants.mjs';
import { collectPublicMedia, versionMediaRefs } from './version-public-media.mjs';
import { langSegment, localHref } from '../../packages/plassa/src/locale.js';

const SITE = 'https://mulassa.cat';
// The game's tiled cover pattern (tap/index.html #loader.page::before), so the pages share one background; still here, it drifts only in the game.
const PATTERN = (await readFile(new URL('../../tap/index.html', import.meta.url), 'utf8')).match(/#loader\.page::before[^}]*?background: (url\("data:image\/svg\+xml,[^"]*"\) 0 0 \/ 180px 180px);/)[1];
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const html = (s, code = 'ca') => esc(s).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, href) => `<a href="${code === 'ca' ? href : localHref(href, `${base(code)}/`)}">${text}</a>`);

// One JSON per language in tools/deploy/seo-content/ (schema: README.md); ca first, the rest alphabetical.
export async function loadContent() {
  const dir = new URL('./seo-content/', import.meta.url);
  const codes = (await readdir(dir)).filter(f => /^[a-z]{2,3}(?:-[A-Za-z]{2,4})?\.json$/.test(f)).map(f => f.slice(0, -5)).sort((a, b) => (b === 'ca') - (a === 'ca') || a.localeCompare(b));
  return Object.fromEntries(await Promise.all(codes.map(async c => [c, JSON.parse(await readFile(new URL(`${c}.json`, dir), 'utf8'))])));
}
const base = code => (code === 'ca' ? '' : `/${langSegment(code)}`);
const projectPath = code => `${base(code)}/about/`;

const toMd = (p, ui, code = 'ca') => `${mdLinks(toMdRaw(p, ui), code)}`;
const mdLinks = (md, code) => (code === 'ca' ? md : md.replace(/\]\((\/[^)]*)\)/g, (_, href) => `](${localHref(href, `${base(code)}/`)})`));
const toMdRaw = (p, ui) => `# ${p.title}\n\n${p.lead}\n\n${(p.captures ?? []).map(([src, alt]) => `![${alt}](${SITE}${src})`).join('\n\n')}${p.captures ? '\n\n' : ''}${p.sections.map(([h, ps]) => `## ${h}\n\n${ps.join('\n\n').replace('{cor}', '♥').replace(/ ?\{campanar\}/, '').replace(/ ?\{uaf\}/, '')}`).join('\n\n')}${p.videos ? `\n\n## ${ui.videos}\n\n${p.videos.map(([src,, t,,, size]) => `- [${ui.downloadMd.replace('{title}', t).replace('{size}', size)}](${SITE}${src})`).join('\n')}` : ''}\n`;

const HEART = '<svg class="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.2 3.6 13A5.2 5.2 0 0 1 12 6.6a5.2 5.2 0 0 1 8.4 6.4z"/></svg>';
const inline = (s, code) => html(s, code).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace('{cor}', HEART).replace('{campanar}', '<img class="campanar" src="/campanar-valls.svg" alt="" width="29" height="65">')
  .replace(/ ?\{uaf\}/, '<a class="uaf" href="https://uaf.cat"><img src="/uaf-logo.jpg" alt="Unió Anelles de la Flama, Valls" width="640" height="327" loading="lazy"></a>');
const toHtml = (p, code, c, langs, ca) => { const { ui } = c; const ids = ca.projecte.sections.map(([h]) => slug(h)); const description = p.description ?? p.lead; const shown = id => (c.pages?.[id]?.title ?? ca.pages[id].title).split(' |')[0]; const canonical = projectPath(code); const alternate = `${canonical}index.md`; return `<!doctype html>
<html lang="${c.lang}" translate="no">
<head>
<meta charset="utf-8">
<meta name="google" content="notranslate">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="max-image-preview:large">
<link rel="canonical" href="${SITE}${canonical}">
<link rel="alternate" type="text/markdown" href="${alternate}">
${langs.length > 1 ? `${langs.map(l => `<link rel="alternate" hreflang="${l}" href="${SITE}${projectPath(l)}">`).join('\n')}\n<link rel="alternate" hreflang="x-default" href="${SITE}${projectPath('ca')}">\n` : ''}<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="icon" type="image/png" sizes="512x512" href="/icon-512.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preload" href="/fonts/baloo-2-latin.woff2" as="font" type="font/woff2" crossorigin>
<meta name="theme-color" content="#140c07">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${canonical}">
<meta property="og:image" content="${SITE}/og-jocs.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(c.pages?.jocs?.ogImageAlt ?? ca.pages.jocs.ogImageAlt)}">
<meta property="og:locale" content="${c.ogLocale}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}/og-jocs.jpg">
<meta name="twitter:image:alt" content="${esc(c.pages?.jocs?.ogImageAlt ?? ca.pages.jocs.ogImageAlt)}">
<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'AboutPage', name: p.title, inLanguage: c.lang, url: `${SITE}${canonical}`,
  about: { '@type': 'VideoGame', name: 'Mulassa Tap Tap Dance', url: `${SITE}${base(code)}/tap/`, inLanguage: c.lang, genre: ui.genre, applicationCategory: 'GameApplication', operatingSystem: ui.os, isAccessibleForFree: true,
    author: { '@type': 'Person', name: 'Marc Güell Segarra', url: 'https://ondori.dev' } },
  ...(p.videos && { video: p.videos.map(([src, poster, t]) => ({ '@type': 'VideoObject', name: t, description: ui.videoDescription, thumbnailUrl: `${SITE}${poster}`, contentUrl: `${SITE}${src}`, uploadDate: '2026-10-01T00:00:00+02:00', duration: 'PT34S', inLanguage: c.lang })) }),
})}</script>
<style>
  body { margin: 0; background: #140c07; color: #fff3d6; font: 400 18px/1.6 'Baloo 2', system-ui, sans-serif; }
  body::before { content: ''; position: fixed; inset: 0; z-index: -1; background: ${PATTERN}; } /* still pattern, the page scrolls over it (iOS ignores background-attachment: fixed) */
  @font-face { font-family: 'Baloo 2'; font-weight: 400 800; font-display: swap; src: url(/fonts/baloo-2-latin.woff2) format('woff2'); }
  main { max-width: 42rem; margin: 0 auto; padding: 32px 20px 64px; }
  h1 { font-size: 2rem; line-height: 1.15; color: #f5c518; font-weight: 800; } h2 { margin: 0 0 .4em; color: #f5c518; font-weight: 800; }
  /* the game's dark card (tap/index.html .boot-fail), one per section, so the text reads over the pattern */
  section, header, .shots { margin-top: 20px; padding: 20px 24px 12px; border-radius: 20px; background: #0000008c; -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px); }
  section p:last-child { margin-bottom: 0; }
  header { padding-bottom: 24px; } h1 { margin: 0; } b { font-weight: 700; } a { font-weight: 600; }
  a { color: #ff7a1a; } .play { display: inline-block; margin-top: 8px; padding: 10px 22px; border-radius: 999px; background: #f5c518; color: #2a1a10; font-weight: 800; text-decoration: none; }
  p { margin: .8em 0; }
  .videos { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 12px; margin: 24px 0; } .videos figure:first-child { flex: 2 1 340px; } .videos figure:last-child { flex: 1 1 200px; max-width: 260px; } video { width: 100%; height: auto; display: block; border-radius: 12px; border: 2px solid #f5c518; box-sizing: border-box; background: #000; }
  .shots { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; padding-bottom: 20px; } figure { margin: 0; } img { width: 100%; height: auto; display: block; border-radius: 12px; border: 2px solid #f5c518; box-sizing: border-box; } figcaption { font-size: 13px; line-height: 1.4; margin-top: 6px; opacity: .85; }
  @media (max-width: 560px) { .shots { display: flex; flex-wrap: wrap; justify-content: center; padding-inline: 16px; } .shots figure { flex: 0 0 calc((100% - 12px) / 2); } }
  .heart { width: .9em; height: .9em; vertical-align: -.1em; fill: #c0283c; } img.campanar { display: inline; width: auto; height: .95em; border: 0; border-radius: 0; margin-left: .08em; }
  .uaf { display: block; width: min(100%, 320px); margin: 12px auto 0; } .uaf img { border: 0; } /* the entitat's logo as sent: on its own white, never recoloured */
  nav.games { margin-top: 28px; text-align: center; font-size: 15px; }
  footer { margin-top: 1em; padding-top: 1em; border-top: 1px solid #f5c51855; font-size: 15px; text-align: center; }
</style>
</head>
<body>
<main>
<header>
<h1>${esc(p.title)}</h1>
<p>${html(p.lead, code)}</p>
<a class="play" href="${base(code)}/">${esc(ui.play)}</a>
</header>
${p.captures ? `<div class="shots">${p.captures.map(([src, alt]) => `<figure><img src="${src}" alt="${esc(alt)}" width="540" height="1169" loading="lazy"><figcaption>${esc(alt)}</figcaption></figure>`).join('')}</div>` : ''}
${p.sections.map(([h, ps], i) => `<section>\n<h2 id="${ids[i]}">${esc(h)}</h2>\n${ps.map(t => `<p>${inline(t, code)}</p>`).join('\n')}\n</section>`).join('\n')}
${p.videos ? `<section>\n<h2>${esc(ui.videos)}</h2>\n<div class="videos">${p.videos.map(([src, poster, t, w, h, size]) => `<figure><video controls preload="none" poster="${poster}" width="${w}" height="${h}" aria-label="${esc(t)}"><source src="${src}" type="video/mp4"></video><figcaption>${esc(t)} · <a href="${src}" download>${esc(ui.download.replace('{size}', size))}</a></figcaption></figure>`).join('')}</div>\n</section>` : ''}
<nav class="games">${['jocs', 'tap', 'pop', 'lane', 'memory', 'alchemy'].map(id => `<a href="${editionPath(code, PAGES[id].canonical)}">${esc(shown(id))}</a>`).join(' · ')}</nav>
<footer><a href="${base(code)}/tap/">${esc(ui.footerGame)}</a> · <a href="${canonical}">${esc(ui.footerProject)}</a> · <a href="https://github.com/mguellsegarra/mulassa-tap-tap-dance">${esc(ui.footerCode)}</a> · <a href="https://ondori.dev">ondori.dev</a></footer>
</main>
</body>
</html>
`; };

export const sitemapXml = langs => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.values(PAGES).filter(page => !page.unlisted).flatMap(page => pageLangs(page).filter(l => langs.includes(l)).map(l => `  <url><loc>${SITE}${editionPath(l, page.canonical)}</loc></url>`)).join('\n')}
${langs.map(l => `  <url><loc>${SITE}${projectPath(l)}</loc></url>`).join('\n')}
</urlset>
`;

// public/llms.txt is the Catalan base, in llmstxt.org's sections; every further language lists its home and project twin in the closing `## Optional`.
export const llmsTxt = (baseTxt, content) => {
  const extra = Object.entries(content).filter(([l]) => l !== 'ca').flatMap(([l, c]) => [
    ...(pageLangs(PAGES.jocs).includes(l) ? [`- [${c.pages.jocs.title.split(' |')[0]} (${l})](${SITE}${base(l)}/index.md): ${c.pages.jocs.description}`] : []),
    `- [${c.projecte.title} (${l})](${SITE}${projectPath(l)}index.md): ${c.projecte.description ?? c.projecte.lead}`]);
  return extra.length ? `${baseTxt.trimEnd()}\n${extra.join('\n')}\n` : baseTxt;
};

// the home in Markdown: the launcher's words and every game's, no copy of its own
const homeMd = ({ pages }, code) => `# ${pages.jocs.title.split(' |')[0]}\n\n${pages.jocs.description}\n\n${['tap', 'pop', 'lane', 'memory', 'alchemy'].filter(id => !PAGES[id].unlisted).map(id => `- [${pages[id].title.split(' |')[0]}](${SITE}${editionPath(code, PAGES[id].canonical)}): ${pages[id].description}`).join('\n')}\n`;

// The 404 page of each language (Pages serves the closest 404.html up the path): public/404.html, Catalan, with `ui.notFound` and the language's links
async function notFoundPage(c, code) {
  const nf = c.ui?.notFound;
  if (!nf) return null;
  let html = await readFile(new URL('../../public/404.html', import.meta.url), 'utf8');
  const put = (re, value) => { if (!re.test(html)) throw new Error(`public/404.html: no ${re.source}`); html = html.replace(re, (_, a, b) => a + value + b); };
  const two = /^([^!?.]{1,20}[!?])\s+(.+)$/.exec(nf.title);
  put(/(<html lang=")ca(")/, c.lang);
  put(/(<title>)[^<]*(<\/title>)/, `${esc(nf.title)} · Mulassa`);
  put(/(<h1>)[\s\S]*?(<\/h1>)/, two ? `${esc(two[1])}<span>${esc(two[2])}</span>` : esc(nf.title));
  put(/(<p>)[^<]*(<\/p>)/, esc(nf.text));
  put(/(<a class="btn btn-primary" href=")[^"]*">[^<]*()/, `${base(code)}/">${esc(nf.home)}`);
  put(/(<a class="btn btn-secondary" href=")[^"]*">[^<]*()/, `${projectPath(code)}">${esc(c.ui.footerProject)}`);
  return html;
}

export async function writeSeoPages(dist, content) {
  content ??= await loadContent();
  const langs = Object.keys(content);
  const { files: mediaFiles } = collectPublicMedia(fileURLToPath(new URL('../../public', import.meta.url)));
  await mkdir(resolve(dist, 'about'), { recursive: true });
  await writeFile(resolve(dist, 'index.md'), homeMd(content.ca, 'ca'));
  await mkdir(resolve(dist, 'tap'), { recursive: true });
  await writeFile(resolve(dist, 'tap/index.md'), toMd(content.ca.home, content.ca.ui));
  for (const l of langs) {
    await mkdir(resolve(dist, base(l).slice(1), 'about'), { recursive: true });
    await writeFile(resolve(dist, base(l).slice(1), 'about/index.md'), toMd(content[l].projecte, content[l].ui, l));
    if (l !== 'ca' && pageLangs(PAGES.jocs).includes(l)) await writeFile(resolve(dist, base(l).slice(1), 'index.md'), homeMd(content[l], l));
    const notFound = await notFoundPage(content[l], l);
    if (notFound) await writeFile(resolve(dist, base(l).slice(1), '404.html'), versionMediaRefs(notFound, mediaFiles));
    await writeFile(resolve(dist, base(l).slice(1), 'about/index.html'), versionMediaRefs(toHtml(content[l].projecte, l, content[l], langs, content.ca), mediaFiles));
  }
  await writeFile(resolve(dist, 'sitemap.xml'), sitemapXml(langs));
  await writeFile(resolve(dist, 'llms.txt'), llmsTxt(await readFile(new URL('../../public/llms.txt', import.meta.url), 'utf8'), content));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dist = fileURLToPath(new URL('../../dist', import.meta.url)), content = await loadContent();
  await writeSeoPages(dist, content);
  await writePageVariants(dist, content);
  console.log('SEO pages written: /about/, /about/index.md, /index.md, /tap/index.md (+ /<lang>/about/ per tools/deploy/seo-content/*.json); game pages per language, with hreflang');
}
