# Public pages, SEO and agents

- `/about/` (and the Markdown twins `/about/index.md`, `/index.md`) are written into `dist/` by `tools/deploy/seo-pages.mjs` from the per-language JSON files in
  `tools/deploy/seo-content/`: edit those files, never the generated output. `npm run build:pages` runs it after `vite build`.
  Plain files in `public/`: `robots.txt`, `sitemap.xml`, `llms.txt` (list a new public page in the sitemap and llms.txt), `captures/`
  (screenshots), `videos/` (1080p promo MP4s, each < 25 MB: the Pages file limit; the originals are not in the repo).
- **Addresses.** `/` is the launcher (`index.html`, its words `pages.jocs`), Tap Tap Dance is `/tap/` (`tap/index.html`), the
  mini-games `/pop/`, `/lane/`, `/memory/`; each its own canonical. `/jocs/` is a byte copy of the launcher (`vite.config.js`
  `launcherCopy`; installed Games icons and the app open it), canonical `/`, not in the sitemap, never redirected. Every released
  language has its copies under `/<segment>/` (the code, except `zh-Hans` at `/zh/`: `locale.js` `URL_SEGMENTS`; `lang` and
  `hreflang` keep the code; Catalan at the root, `x-default`), written by `tools/deploy/page-variants.mjs`: the
  `<head>` from `seo-content/<code>.json` `pages`, reciprocal `hreflang`, and in-site links kept in the language (`locale.js`
  `localHref`, which the pages also apply at boot). The path's prefix picks the language (`pathLang`); never a redirect by the
  browser's language. A new public page: `PAGES` there, `PUBLIC_PATHS` in `locale.js`, `vite.config.js`, `public/_headers` (one
  `Cache-Control` rule per address) and `prepare-pages.mjs`. Files are named from the root (`/music/…`).
- **Old links.** The launcher's first script (`#old-links`) acts at `/` only: `#nom-pop`/`#nom-lane` goes to `/tap/` with it, and
  so does an installed launch (display-mode or `navigator.standalone`, no same-site page behind it: Tap's old icon). `?lang=xx` goes
  to that language's address; every other query and `#jocs` stay; `?repte` (challenges are gone) is stripped. In the app
  (`window.Capacitor`) it first sends a bare path to its `index.html`. `public/_redirects` sends `/jocs/lane/`, `/jocs/memory/`,
  `/projecte/` (and `/<segment>/…`) and `/zh-Hans/` to the new paths. Manifest `id`s never change; `start_url` follows the page.
- **Markdown.** `/index.md` and `/<lang>/index.md` are the launcher's (built from each language's `pages` words), `/tap/index.md` is Tap's (`seo-content` `home`, Catalan only: Tap's editions keep pointing at it).
  `public/llms.txt` follows llmstxt.org (`## Jocs`, `## Projecte`, `## Optional`, one link per bullet); the build appends every other language's home and /about/ Markdown to `## Optional`.
- **Crawler text.** Every game page has a hidden `.sr-only` block (Tap's own; `#seo-summary` on the others) that `page-variants.mjs` fills per edition, Catalan included, from `pages.<id>.summary` plus the links to /about/
  (Tap adds its credits and contact). The visible words of the page (`data-t`) are still Catalan until the script runs: not pre-rendered. The page's own `<title>` stays: `words.js` only sets the catalogue title when
  the language shown is not the one the page was served in (the app, a saved language at `/`).
- **Robots.** A page with `unlisted: true` in `PAGES` gets `<meta name="robots" content="noindex">` in every edition (the flag drives it); the others carry `max-image-preview:large`. `public/_headers` sends
  `X-Robots-Tag: noindex` on beta and on `mulassa-tap-tap-dance.pages.dev`.
- **404.** `public/404.html` is the Catalan page; the build writes `/<segment>/404.html` per language from `ui.notFound` (Pages serves the closest `404.html` up the path) and replaces `/404.html` once Catalan has it.
- `tools/deploy/prepare-pages.mjs` allowlists every public file; a new kind of file needs a line there. `public/_headers` sets the `charset` of the `.md`/`llms.txt`.
- The game's own page carries only an `sr-only` H1/summary, JSON-LD and `rel="alternate"` for crawlers: no visible SEO text in the game. Catalan is the source language, with translated pages per released language.
  Always use "Marc Güell Segarra" (both surnames), and no jargon (no engine or genre names). `tests/build/seo.mjs` checks the output.
- Link previews (og:image, 1200×630 JPEG under 300 KB, absolute `https://mulassa.cat/…` URLs: the beta deploy rewrites og:url, og:image and
  twitter:image to beta by `sed`). `tools/social/og/build.py` renders every preview: `public/og.jpg` (the main game, TAP TAP DANCE over the menu's night hero `public/jocs/menu/hero/tap.jpg`) and the mini-games' with the MULASSA logo
  above each composition and the gold mulassa.cat pill below it. The owner's J1 Fila layout for `public/og-jocs.jpg` (the launcher, `/`) puts the
  four text-free icons from `tools/social/og/jocs-icons/` in a row on a warm dark background. Its square twin uses a 2×2 grid.
  `public/og-pop.jpg` (/pop/) uses the Pop still from `public/jocs/menu/` full bleed, with POP under the logo.
  `public/og-alchemy.jpg` (/alchemy/) is the Mulassa at her cauldron (`tools/social/og/alchemy-mulassa.jpg`, the menu's old hero) full bleed, lettering and pill on the bare wall to the left.
  Each page's og:title and og:description carry its copy. A new game's page: one more entry in the script's `PAGES`, its file in
  `prepare-pages.mjs`'s list, and the tags in its page's head, copied from `tap/index.html`'s block. Render with
  `python3 tools/social/og/build.py` (headless Chrome, `--html` for the HTML only, in `output/og/`) and look at the result before committing.
- Google's result thumbnail is square, cut from the middle of the image it picks: each page's JSON-LD `image` lists a 1200×1200 twin
  first (`og-1x1.jpg`, `og-jocs-1x1.jpg`, `og-pop-1x1.jpg`, same script) and its 1200×630 preview second; the home also carries
  `max-image-preview:large`. A hint, not an order: Google may still choose. The launcher and `/pop/` are indexed (owner, 11 Nov 2026): no
  `noindex`, their own canonical, a line in `sitemap.xml` (and `seo-pages.mjs`'s `sitemapXml`). `tests/jocs/og-preview.mjs` checks it all.
