// Gaming analytics (docs/ops/analytics.md): no SDK, nothing per frame. track() only pushes to an array; what is queued goes
// with sendBeacon (text/plain: no preflight, no header) after page_open, at a run's start and end (the panel's «playing now»)
// and when the page hides. Only production and beta real visits, and only with
// VITE_ANALYTICS_ENABLED=true. What cannot be sent waits in localStorage for the next flush.
import { APP_BUILD } from '../../../src/core/version.js';
import { visitChannel } from './errors.js';
import { lang } from './locale.js';
import { CAP_APP, onAppInactive } from './native.js';
import { store } from './storage.js';

const INSTALL_KEY = 'analytics-install', SESSION_KEY = 'analytics-session', QUEUE_KEY = 'analytics-queue', INTERNAL_KEY = 'analytics-internal';
const IDLE_MS = 30 * 60e3, PER_BATCH = 50, MAX_EVENTS = 200, MAX_CHARS = 32 * 1024;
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
  const queue = [], viewed = new Set();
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

  function head() {
    let c = {};
    try { c = context() || {}; } catch { /* the events still go */ }
    const h = { v: 1, install, session: session.id, page, build, lang: language(), platform,
      internal: kv.get(INTERNAL_KEY) === '1', ephemeral };
    if (c.pid !== undefined) h.pid = c.pid; // null: signed out; absent: this page does not know
    if (c.deviceId) h.device = c.deviceId;
    if (device && !deviceSent) { h.dev = { ...device, gl: c.gl, q: c.quality }; deviceSent = true; }
    return h;
  }
  function batches() {
    const list = [];
    while (queue.length) list.push({ ...head(), events: queue.splice(0, PER_BATCH) });
    return list;
  }
  const waiting = () => { try { const q = JSON.parse(kv.get(QUEUE_KEY)); return Array.isArray(q) ? q : []; } catch { return []; } };
  function keep(list) { // oldest batches go first when the queue is full
    const all = waiting().concat(list);
    const events = () => all.reduce((n, b) => n + (b.events?.length || 0), 0);
    while (all.length && (events() > MAX_EVENTS || JSON.stringify(all).length > MAX_CHARS)) all.shift();
    if (all.length) kv.set(QUEUE_KEY, JSON.stringify(all)); else kv.remove(QUEUE_KEY);
  }
  function send(batch) {
    try { return nav.onLine !== false && nav.sendBeacon(url, JSON.stringify(batch)); } catch { return false; }
  }
  function flush() {
    if (!page) return;
    const all = waiting().concat(batches());
    keepSession();
    if (!all.length) return;
    kv.remove(QUEUE_KEY);
    const failed = all.filter(b => !send(b));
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
      if (run) Object.assign(p, { run_game: run.game, run_level: run.level, run_ms: now() - run.at });
      track('page_hide', { p });
      shownAt = null;
    }
    flush();
  }
  function show() {
    if (shownAt !== null) return;
    if (now() - session.last >= IDLE_MS) adopt(fresh());
    shownAt = now();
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
    // once per page, when it is ready; context(): { pid, deviceId, gl, quality }, whatever the page already knows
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
      started = track('run_start', { game: fields.game, level: fields.level, ...(fields.p && { p: fields.p }) });
      soon();
    },
    // one run_end per open run, so a second ending (quit after the end sheet) adds nothing
    runEnd(fields) {
      if (!run) return;
      const { at, p, ...begun } = run;
      track('run_end', { ...begun, ...fields, ms: Math.round(fields.ms ?? now() - at), p: { ...p, ...fields.p } });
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
const standalone = () => w.navigator.standalone === true || !!w.matchMedia?.('(display-mode: standalone)').matches;

export const analytics = createAnalytics({
  on: env.VITE_ANALYTICS_ENABLED === 'true' && !!env.VITE_SUPABASE_URL && (channel === 'production' || channel === 'beta'),
  win: w, kv: store, build: APP_BUILD, language: lang,
  url: `${env.VITE_SUPABASE_URL}/functions/v1/track`,
  platform: !w ? 'web' : CAP_APP ? `${globalThis.Capacitor.getPlatform()}-app` : standalone() ? 'pwa' : 'web',
});
if (analytics.on) onAppInactive(analytics.flush);
