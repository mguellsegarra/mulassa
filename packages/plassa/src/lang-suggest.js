// The one-time language suggestion, on whichever page a visitor lands first (the launcher, Tap, a game): the pure rule, its words,
// the switch and the card. From mulassa.cat's src/ui/lang-rules.js and lang-ui.js, which now take them from here. Seen anywhere =
// never again (same origin, one key). It never switches by itself.
import { LANGS, DEFAULT_LANG, SAVED_LANG_KEY, lang, langPath, pathLang, resolveTag } from './locale.js';
import { analytics } from './analytics.js';
import { store as shared } from './storage.js';

export const SUGGESTED_KEY = 'ui-language-suggested';

// A public page moves to the language's own path (/es/…, Catalan at the root; `editions: false` in the app, whose files have none).
// Elsewhere a saved choice (`persisted`) is the whole story: no `lang` in the address (a stale one would beat it), and only blocked
// storage keeps `?lang=` for this visit. Every other parameter (and the hash) stay as they are.
export function reloadUrl(href, code, { persisted = true, base = DEFAULT_LANG, editions = true } = {}) {
  const url = new URL(href), path = editions ? langPath(url.pathname, code) : null;
  if (path) url.pathname = path;
  if (path || code === base || persisted) url.searchParams.delete('lang'); else url.searchParams.set('lang', code);
  return url.href;
}

// The card's words live here, not in a catalogue: the suggested language is not loaded yet (and `ca` is, so these would be dead weight there).
// One entry per released language other than `ca`; a language without one is never suggested.
export const SUGGEST = {
  es: { text: '¿Prefieres jugar en castellano?', yes: 'Sí', no: 'Continuar en català' }, // i18n-ok
  en: { text: 'Would you like to play in English?', yes: 'Yes', no: 'Continue in Catalan' }, // i18n-ok
  de: { text: 'Möchtest du auf Deutsch spielen?', yes: 'Ja', no: 'Weiter auf Katalanisch' }, // i18n-ok
  fr: { text: 'Tu veux jouer en français ?', yes: 'Oui', no: 'Continuer en catalan' }, // i18n-ok
  it: { text: 'Vuoi giocare in italiano?', yes: 'Sì', no: 'Continua in catalano' }, // i18n-ok
  pt: { text: 'Queres jogar em português?', yes: 'Sim', no: 'Continuar em catalão' }, // i18n-ok
  gl: { text: 'Queres xogar en galego?', yes: 'Si', no: 'Continuar en catalán' }, // i18n-ok
  eu: { text: 'Euskaraz jokatu nahi duzu?', yes: 'Bai', no: 'Katalanez jarraitu' }, // i18n-ok
  oc: { text: 'Vòs jogar en aranés?', yes: 'Òc', no: 'Contunhar en catalan' }, // i18n-ok
  ro: { text: 'Vrei să joci în română?', yes: 'Da', no: 'Continuă în catalană' }, // i18n-ok
  ru: { text: 'Хочешь играть на русском?', yes: 'Да', no: 'Оставить каталонский' }, // i18n-ok
  uk: { text: 'Хочеш грати українською?', yes: 'Так', no: 'Залишити каталонську' }, // i18n-ok
  ja: { text: '日本語で遊びますか？', yes: 'はい', no: 'カタルーニャ語で続ける' }, // i18n-ok
  ko: { text: '한국어로 플레이할까요?', yes: '네', no: '카탈루냐어로 계속' }, // i18n-ok
  'zh-Hans': { text: '想用中文玩吗？', yes: '好的', no: '继续用加泰罗尼亚语' }, // i18n-ok
};

// First visit only: no saved choice, no language in the address (?lang= or /<code>/), not seen before; the browser's first language
// is a released one other than `ca` and `ca` is nowhere in its list.
export function suggestion({ languages = [], saved = null, url = null, seen = null, released, base = DEFAULT_LANG }) {
  if (saved || url || seen || released.length < 2) return null;
  const tags = languages.map(l => String(l).toLowerCase().split('-')[0]);
  if (!tags.length || tags.includes(base)) return null;
  const code = resolveTag(String(languages[0]), released) ?? released.find(c => c === tags[0]); // zh-CN → zh-Hans
  return code && code !== base && SUGGEST[code] ? code : null;
}

// The language the address itself names, which beats any suggestion.
export const askedLang = ({ search, pathname }) => new URLSearchParams(search).get('lang') ?? pathLang(pathname);

// Accepting: save it and reload at the language's address, with no extra history entry (the catalogue is fixed per page).
function switchLang(code) {
  shared.set(SAVED_LANG_KEY, code);
  analytics.track('lang_change', { p: { from: lang(), to: code } }, true); // urgent: the page reloads
  const editions = !globalThis.Capacitor?.isNativePlatform?.();
  history.replaceState(history.state, '', reloadUrl(location.href, code, { persisted: shared.get(SAVED_LANG_KEY) === code, editions }));
  location.reload();
}

// Tap's card (a sheet's frame) and place (bottom, centred), in each page's own tokens; the buttons are the page's .btn.
const CSS = `#lang-tip{position:fixed;z-index:5;left:50%;transform:translateX(-50%);box-sizing:border-box;
bottom:calc(16px + env(safe-area-inset-bottom));
display:flex;flex-direction:column;gap:12px;width:min(360px,calc(100vw - 24px));padding:16px;
border:2px solid var(--accent,#f5c518);border-radius:var(--sheet-radius,18px);box-shadow:0 16px 60px #0008;
background:var(--sheet-bg,#2a1a10);color:var(--button-text,#fff3d6);font:700 18px/1.25 'Baloo 2',system-ui,sans-serif;text-align:center}
#lang-tip p{margin:0;text-wrap:balance}#lang-tip .row{display:flex;flex-direction:column;gap:8px}`;

// Shows the card if the rule says so. here(): is the page still on the screen that may hold it (a home, never play)?
// Gone by the next frame once it is not, or it would sit over the next screen's controls. onYes: how this page switches.
export function showLangSuggest({ here = () => true, onYes = switchLang, store = shared, doc = document,
  address = location, languages = navigator.languages, released = LANGS } = {}) {
  const code = suggestion({ languages, saved: store.get(SAVED_LANG_KEY), url: askedLang(address), seen: store.get(SUGGESTED_KEY), released });
  if (!code || !here()) return;
  store.set(SUGGESTED_KEY, '1'); // seen, answered or not
  analytics.track('lang_suggest', { result: 'shown', p: { to: code } });
  const el = (tag, props) => Object.assign(doc.createElement(tag), props);
  const words = SUGGEST[code], tip = el('div', { id: 'lang-tip', lang: code });
  tip.setAttribute('role', 'status');
  const done = () => { cancelAnimationFrame(watch); tip.remove(); };
  const yes = el('button', { type: 'button', className: 'btn btn-primary', textContent: words.yes });
  const no = el('button', { type: 'button', className: 'btn btn-secondary', textContent: words.no });
  yes.addEventListener('click', () => {
    done();
    analytics.track('lang_suggest', { result: 'accepted', p: { to: code } }, true);
    onYes(code);
  });
  no.addEventListener('click', done);
  const row = el('div', { className: 'row' });
  row.append(yes, no);
  tip.append(el('style', { textContent: CSS }), el('p', { textContent: words.text }), row);
  doc.body.append(tip);
  let watch = requestAnimationFrame(function look() { if (here()) watch = requestAnimationFrame(look); else done(); });
}
