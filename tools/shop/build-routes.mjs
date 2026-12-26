#!/usr/bin/env node
// Generates static per-route HTML pages with product/collection Open Graph & SEO tags,
// plus sitemap.xml and robots.txt for Cloudflare Pages.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import vm from 'node:vm';

const SHOP_DIR = new URL('../../shop/', import.meta.url).pathname;
const BASE = 'https://mulassa-shop.pages.dev';
const src = readFileSync(join(SHOP_DIR, 'index.html'), 'utf8');

const mStart = src.indexOf('const P = {');
const mEnd = src.indexOf('const BEST =');
if (mStart < 0 || mEnd < 0) throw new Error('Could not locate catalog block in shop/index.html');

const ctx = {};
vm.runInNewContext(`${src.slice(mStart, mEnd)}\nthis.P = P; this.COLS = COLS;`, ctx);
const { P, COLS } = ctx;

const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const eur = n => n.toLocaleString('ca-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const trimDesc = s => (s.length > 155 ? s.slice(0, 152).replace(/\s+\S*$/, '') + '…' : s);

function renderPage({ path, title, desc, ogTitle, ogDesc, ogType = 'website', ogImg }) {
  const url = `${BASE}${path}`;
  const imgUrl = `${BASE}/img/${ogImg}.jpg?v=16`;
  return src
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${esc(url)}">`)
    .replace(/<meta property="og:type" content="[^"]*">/, `<meta property="og:type" content="${esc(ogType)}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${esc(url)}">`)
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(ogTitle)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(ogDesc)}">`)
    .replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${esc(imgUrl)}">`);
}

function writeRoute(relPath, html) {
  const file = join(SHOP_DIR, relPath, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

const sitemapUrls = [`${BASE}/`];

// Products
for (const [id, p] of Object.entries(P)) {
  const path = `/p/${id}`;
  const short = trimDesc(p.desc);
  writeRoute(`p/${id}`, renderPage({
    path,
    title: `${p.name} · mulassa shop`,
    desc: `${p.name} (${eur(p.price)}). ${short}`,
    ogTitle: `${p.name} · ${eur(p.price)}`,
    ogDesc: short,
    ogType: 'product',
    ogImg: p.imgs[0],
  }));
  sitemapUrls.push(`${BASE}${path}`);
}

// Collections
writeRoute('col', renderPage({
  path: '/col',
  title: 'Tots els productes · mulassa shop',
  desc: 'Tot el catàleg de mulassa shop: dessuadores, samarretes, sets de construcció, roba interior i marxandatge de la Mulassa i el Bou Tradicional de Valls',
  ogTitle: 'Tots els productes · mulassa shop',
  ogDesc: 'Dessuadores, samarretes, sets de construcció i marxandatge de Valls',
  ogImg: 'mulassa-4-posat',
}));
sitemapUrls.push(`${BASE}/col`);

for (const [cat, label] of Object.entries(COLS)) {
  const firstId = Object.keys(P).find(id => P[id].cat === cat) || 'mulassa';
  const path = `/col/${cat}`;
  writeRoute(`col/${cat}`, renderPage({
    path,
    title: `${label} · mulassa shop`,
    desc: `Col·lecció ${label} de mulassa shop: la Mulassa i el Bou Tradicional de Valls`,
    ogTitle: `${label} · mulassa shop`,
    ogDesc: `Descobreix la col·lecció ${label} de mulassa shop`,
    ogImg: P[firstId].imgs[0],
  }));
  sitemapUrls.push(`${BASE}${path}`);
}

// Historia & Cerca
writeRoute('historia', renderPage({
  path: '/historia',
  title: 'La nostra història · mulassa shop',
  desc: 'Som de Valls i vivim la festa tot l\'any. La història de mulassa shop, la Mulassa i el Bou Tradicional de Valls',
  ogTitle: 'La nostra història · mulassa shop',
  ogDesc: 'Som de Valls i vivim la festa tot l\'any',
  ogImg: 'bou-3-detall',
}));
sitemapUrls.push(`${BASE}/historia`);

writeRoute('cerca', renderPage({
  path: '/cerca',
  title: 'Cerca · mulassa shop',
  desc: 'Cerca productes a mulassa shop',
  ogTitle: 'Cerca · mulassa shop',
  ogDesc: 'Cerca productes a mulassa shop',
  ogImg: 'mulassa-4-posat',
}));

writeFileSync(join(SHOP_DIR, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);

writeFileSync(join(SHOP_DIR, 'robots.txt'),
  `User-agent: *\nAllow: /\nSitemap: ${BASE}/sitemap.xml\n`);

console.log(`Generated ${Object.keys(P).length} products + ${Object.keys(COLS).length + 3} pages + sitemap.xml (${sitemapUrls.length} URLs) + robots.txt`);
