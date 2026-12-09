// Gaming analytics (docs/ops/analytics.md): no SDK, nothing per frame. track() only pushes to an array; what is queued goes
// with a keepalive fetch (text/plain: no preflight, no header) after page_open, at a run's start and end (the panel's «playing
// now») and when the page hides. Not sendBeacon: content blockers drop every third-party beacon by its type (EasyPrivacy's
// $ping rules), whatever the URL. A page with a Supabase session adds its access token as a batch leaves (in the body: a
// header would need a preflight a closing page may not get to). Only production and beta real visits, and only with
// VITE_ANALYTICS_ENABLED=true. What cannot be sent waits in localStorage for the next flush.
import { APP_BUILD } from '../../../src/core/version.js';
import { visitChannel } from './errors.js';
import { lang } from './locale.js';
import { CAP_APP, onAppInactive } from './native.js';
import { store } from './storage.js';

const INSTALL_KEY = 'analytics-install', SESSION_KEY = 'analytics-session', QUEUE_KEY = 'analytics-queue', INTERNAL_KEY = 'analytics-internal';
const TRIES_KEY = 'analytics-tries';
const IDLE_MS = 30 * 60e3, PER_BATCH = 50, MAX_EVENTS = 200, MAX_CHARS = 32 * 1024;
// The function drops a body over 32 KB after the request has gone: a batch's events stop well short of it (they are
// ASCII ids and numbers, so chars are bytes), and one run's detail is capped under the server's 2 KB.
const BATCH_CHARS = 12 * 1024, DETAIL_CHARS = 1500;
const newId = c => c?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)); // iOS < 15.4

export function createAnalytics({ on, win, url, build, kv, platform = 'web', language = () => undefined, now = Date.now }) {
  const off = { on: false, start() {}, track() {}, runStart() {}, runEnd() {}, pick() {}, visit() {}, flush() {} };
  if (!on || !win) return off;
  if (win.__mulassaAnalytics) return win.__mulassaAnalytics; // one tracker a page, as the crash reporter
  const doc = win.document, nav = win.navigator ?? {};
  let query = new URLSearchParams();
  try { query = new URLSearchParams(win.location.search); } catch { /* none */ }
  if (query.get('internal') === '1') kv.set(INTERNAL_KEY, '1'); // the owner's own play, filtered out by the views
  else if (query.get('internal') === '0') kv.remove(INTERNAL_KEY);
  let install = kv.get(INSTALL_KEY);
  const first = !install;
  if (first) { install = newId(win.crypto); kv.set(INSTALL_KEY, install); }
  const ephemeral = kv.get(INSTALL_KEY) !== install; // blocked storage: left out of unique counts

  // The session lives across page hops in sessionStorage and ends after 30 idle minutes.
  // shortcut: a duplicated tab copies it, and its events collide with the first tab's; give each tab its own if that shows.
  let session = null, page = '', context = () => ({}), device = null, deviceSent = false, run = null, started = null, shownAt = null, pending = false;
  const queue = [], viewed = new Set(), streak = { key: null, row: 0, fails: 0 };
  let away = 0, hiddenAt = null; // the open run's time with the page hidden
  const fresh = () => ({ id: newId(win.crypto), seq: 0, last: now() });
  const adopt = s => { session = s; win.__mulassaSid = s.id; }; // errors.js tags crash reports with it
  const keepSession = () => {
    session.last = now();
    try { win.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { /* one session a page */ }
  };
  let saved = null;
  try { saved = JSON.parse(win.sessionStorage.getItem(SESSION_KEY)); } catch { /* a new one */ }
  adopt(saved?.id && now() - saved.last < IDLE_MS ? saved : fresh());
  keepSession();

  const facts = () => { try { return context() || {}; } catch { return {}; } }; // the events still go
  function head() {
    const c = facts();
    const h = { v: 1, install, session: session.id, page, build, lang: language(), platform,
      internal: kv.get(INTERNAL_KEY) === '1', ephemeral };
    if (c.deviceId) h.device = c.deviceId;
    if (device && !deviceSent) { h.dev = { ...device, gl: c.gl, q: c.quality }; deviceSent = true; }
    return h;
  }
  function batches() {
    const list = [];
    while (queue.length) {
      let n = 0, chars = 0;
      while (n < queue.length && n < PER_BATCH && (chars += JSON.stringify(queue[n]).length) <= BATCH_CHARS) n++;
      list.push({ ...head(), events: queue.splice(0, n || 1) });
    }
    return list;
  }
  const waiting = () => { try { const q = JSON.parse(kv.get(QUEUE_KEY)); return Array.isArray(q) ? q : []; } catch { return []; } };
  function keep(list) { // oldest batches go first when the queue is full
    const all = waiting().concat(list);
    const events = () => all.reduce((n, b) => n + (b.events?.length || 0), 0);
    while (all.length && (events() > MAX_EVENTS || JSON.stringify(all).length > MAX_CHARS)) all.shift();
    if (all.length) kv.set(QUEUE_KEY, JSON.stringify(all)); else kv.remove(QUEUE_KEY);
  }
  // token: added here only, so the queue written to localStorage never holds it. null: no session in this browser;
  // undefined: this page cannot say (JSON drops the key)
  function send(batch, token) {
    const body = JSON.stringify(token === null ? { ...batch, signed_out: true } : { ...batch, token });
    if (nav.onLine === false) return false;
    // refused (a blocker, the network): the batch, without its token, waits for the next flush
    try { win.fetch(url, { method: 'POST', body, keepalive: true, credentials: 'omit' }).catch(() => keep([batch])); return true; } catch { return false; }
  }
  function flush() {
    if (!page) return;
    const all = waiting().concat(batches());
    keepSession();
    if (!all.length) return;
    kv.remove(QUEUE_KEY);
    const { token } = facts();
    const failed = all.filter(b => !send(b, token));
    if (failed.length) keep(failed);
  }
  // offline it all waits for page_hide as one batch: many small ones would hit the server's rate limit later
  const sendNow = () => { pending = false; if (nav.onLine !== false) flush(); };
  function soon() { // never inside the tap or the frame that starts a run
    if (pending) return;
    pending = true;
    if (win.requestIdleCallback) win.requestIdleCallback(sendNow, { timeout: 2000 });
    else win.setTimeout(sendNow, 300);
  }
  // urgent: the page is about to navigate or reload, so the queue is written down now
  function track(name, fields = {}, urgent = false) {
    const event = { seq: ++session.seq, t: now(), n: name, ...fields };
    queue.push(event);
    if (queue.length > MAX_EVENTS) queue.shift();
    if (urgent && page) { keep(batches()); keepSession(); }
    return event;
  }
  function hide() {
    if (shownAt !== null) { // visibilitychange and pagehide both fire on a navigation: one page_hide
      const p = { active_ms: now() - shownAt };
      if (run) Object.assign(p, { run_game: run.game, run_level: run.level, run_ms: now() - run.at - away });
      track('page_hide', { p });
      shownAt = null;
      hiddenAt = now();
    }
    flush();
  }
  function show() {
    if (shownAt !== null) return;
    if (now() - session.last >= IDLE_MS) adopt(fresh());
    shownAt = now();
    if (run && hiddenAt !== null) away += shownAt - hiddenAt; // a run's time is the time it could be played
    hiddenAt = null;
  }

  // Attempts, for every game: tries and the first success of a level per install (raw events live 30 days, so it is counted
  // here), runs of it in a row and the failures before this one. A run succeeds on 'clear' or a new record (endless games).
  function attempts(key, ok, ms) {
    let all = {};
    try { all = JSON.parse(kv.get(TRIES_KEY)) || {}; } catch { /* count again */ }
    const [tries = 0, cleared = 0, spent = 0] = Array.isArray(all[key]) ? all[key] : [];
    if (streak.key !== key) Object.assign(streak, { key, row: 0, fails: 0 });
    const out = { try: tries + 1, row: ++streak.row, fails: streak.fails };
    streak.fails = ok ? 0 : streak.fails + 1;
    if (ok && !cleared) Object.assign(out, { first: true, first_ms: spent + ms });
    all[key] = [tries + 1, cleared || +ok, cleared ? spent : spent + ms];
    kv.set(TRIES_KEY, JSON.stringify(all));
    return out;
  }

  // Once, when the browser is idle. Nothing here probes the GPU: `gl` comes from context() where a page already has it.
  function describe() {
    const d = { ua: nav.userAgent, w: win.screen?.width, h: win.screen?.height, dpr: win.devicePixelRatio,
      cores: nav.hardwareConcurrency, mem: nav.deviceMemory, langs: nav.languages?.slice(0, 5).join(',') };
    try { d.tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* unknown */ }
    try { const r = new URL(doc.referrer); if (r.origin !== win.location.origin) d.ref = r.hostname; } catch { /* none */ }
    const utm = ['utm_source', 'utm_medium', 'utm_campaign'].map(k => query.get(k)?.slice(0, 60) || '');
    if (utm.some(Boolean)) d.utm = utm.join('/');
    device = d;
    const hints = nav.userAgentData?.getHighEntropyValues?.(['model', 'platformVersion'])
      .then(v => { d.model = v.model; d.os = v.platformVersion; }, () => {});
    // page_open leaves now, not before: the server keeps the first batch's device facts (referrer)
    if (hints) hints.then(sendNow); else sendNow();
  }

  const api = {
    on: true,
    // once per page, when it is ready; context(): { token, deviceId, gl, quality }, whatever the page already knows
    start({ page: name, context: get = () => ({}) }) {
      if (page) return;
      page = name;
      context = get;
      let from;
      try { const r = new URL(doc.referrer); if (r.origin === win.location.origin) from = r.pathname.slice(0, 64); } catch { /* typed or external */ }
      shownAt = doc.visibilityState === 'hidden' ? null : now();
      track('page_open', { p: { boot_ms: Math.round(win.performance?.now() ?? 0), first, from } });
      // not page-leave.js: its blur would send on every touch of the URL bar
      doc.addEventListener('visibilitychange', () => (doc.visibilityState === 'hidden' ? hide() : show()));
      win.addEventListener('pagehide', hide);
      win.addEventListener('pageshow', show);
      win.addEventListener('mulassa-exit', flush); // native.js exitGame: the app may drop the web view with no pagehide
      if (win.requestIdleCallback) win.requestIdleCallback(describe, { timeout: 4000 });
      else win.setTimeout(describe, 1000);
    },
    track,
    // a run that counts has begun (null: forget it, and its run_start if still here: Tap's demo starts as a run first)
    runStart(fields) {
      if (!fields) {
        const i = queue.indexOf(started);
        if (i >= 0) queue.splice(i, 1);
        run = null;
        return;
      }
      run = { ...fields, at: now() };
      away = 0;
      hiddenAt = null;
      started = track('run_start', { game: fields.game, level: fields.level, ...(fields.p && { p: fields.p }) });
      soon();
    },
    // one run_end per open run, so a second ending (quit after the end sheet) adds nothing. fields.d: how the run went
    // (docs/ops/analytics.md), dropped when oversized: a game's bug costs the detail, not the run
    runEnd({ d, ...fields }) {
      if (!run) return;
      const { at, p, ...begun } = run, end = { ...begun, ...fields };
      end.ms = Math.round(fields.ms ?? now() - at - away - (hiddenAt === null ? 0 : now() - hiddenAt));
      end.p = { ...p, ...fields.p };
      Object.assign(end.p, attempts(`${end.game}:${end.level ?? ''}`, end.result === 'clear' || end.p.record === true, end.ms));
      if (d && JSON.stringify(d).length <= DETAIL_CHARS) end.d = d;
      track('run_end', end);
      run = null;
      soon();
    },
    // a selector's option: 'viewed' once per option until the next visit(), 'chosen' every time
    pick(what, id, step) {
      if (step === 'viewed') {
        if (viewed.has(`${what}:${id}`)) return;
        viewed.add(`${what}:${id}`);
      }
      track('pick', { p: { what, id: String(id), step } });
    },
    visit: () => viewed.clear(),
    flush,
  };
  win.__mulassaAnalytics = api;
  return api;
}

const env = import.meta.env ?? {};
const w = typeof window === 'undefined' ? null : window;
const channel = w && visitChannel({ hostname: w.location?.hostname, search: w.location?.search, webdriver: w.navigator?.webdriver });
const standalone = () => w.navigator.standalone === true || !!w.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches;

export const analytics = createAnalytics({
  on: env.VITE_ANALYTICS_ENABLED === 'true' && !!env.VITE_SUPABASE_URL && (channel === 'production' || channel === 'beta'),
  win: w, kv: store, build: APP_BUILD, language: lang,
  url: `${env.VITE_SUPABASE_URL}/functions/v1/ev`, // not «track»: content blockers drop URLs with that word
  platform: !w ? 'web' : CAP_APP ? `${globalThis.Capacitor.getPlatform()}-app` : standalone() ? 'pwa' : 'web',
});
if (analytics.on) onAppInactive(analytics.flush);
