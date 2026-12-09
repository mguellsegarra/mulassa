# Public pages per language

One `<code>.json` per language (`ca` is the base, `x-default` and the only one with `home`). `tools/deploy/seo-pages.mjs` emits
`/<segment>/about/index.{html,md}` for every file here (Catalan lives at `/about/`; segments: `locale.js` `URL_SEGMENTS`), with reciprocal `hreflang`,
and lists them in `sitemap.xml` / `llms.txt`. A new language = a new file with the same keys and structure as `ca.json`:

- `lang` (`<html lang>`, JSON-LD `inLanguage`), `ogLocale` (e.g. `es_ES`).
- `ui`: page chrome (`play` links to the games launcher `/` of the page's language (`/<lang>/`); `videos`, `download` / `downloadMd` with `{size}` / `{title}`, `footer*`, `ogImageAlt`, `videoDescription`, `genre`, `os`; the JSON-LD of every edition takes `genre` and `os` from here), `notFound`: `{title, text, home}`, the 404 page
  (`title` splits into a big word and a line when it starts with a short «Ups!»-like exclamation; `home` is the button to that language's home).
- `projecte`: `title` (about Mulassa Games), `description` (the /about/ meta description; `lead` while missing), `lead`, `captures` / `videos` (same number and order; tuples, only texts translated), `sections` (same count and order,
  `[heading, [paragraphs]]`; the section ids are the Catalan headings' slugs by index, so keep the order). In-site links (`/pop/`, `/lane/`…) are root paths: the build keeps them in the page's language. Markers `**bold**`, `[text](url)`, `{cor}`, `{campanar}`, `{uaf}` stay as in `ca.json`.
- `home` is read from `ca` only.
- `pages`: the head of each game page, per language (`tap`, `jocs`, `pop`, `lane`, `memory`, `alchemy`): `title`, `description`, `ogTitle`,
  `ogDescription` (also Twitter's), `ogImageAlt`, `summary` (2-4 plain sentences: the page's text for crawlers, in its hidden `.sr-only` block with the links to /about/;
  Catalan while a language lacks it, nothing if Catalan lacks it too). /about/'s og:image alt is `pages.jocs.ogImageAlt`. `tools/deploy/page-variants.mjs` writes them into `/<code>/…`; a missing key
  keeps the Catalan one. `ca.json` repeats the HTML heads (the source to translate; tests/build/seo.mjs keeps them equal).

Never translate GUA, PA, GUAPA!, CRE/MA/CREMA or proper names.
