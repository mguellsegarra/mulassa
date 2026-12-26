const ALLOWED = new Set([
  'page_view', 'product_view', 'add_to_cart', 'buy_click',
  'prank_shown', 'aixeta_click', 'share', 'search',
]);

const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : null) || null;

export async function onRequestPost({ request, env }) {
  if (!env.DB) return new Response(null, { status: 204 });
  try {
    const raw = await request.text();
    if (!raw || raw.length > 1024) return new Response(null, { status: 204 });
    const b = JSON.parse(raw);
    const ev = clean(b.ev, 24);
    const sid = clean(b.sid, 48);
    if (!ev || !ALLOWED.has(ev) || !sid) return new Response(null, { status: 204 });

    const ts = Date.now();
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(ts);
    const path = clean(b.path, 96);
    const prod = clean(b.prod, 40);
    const meta = clean(b.meta, 64);
    const ref = clean(b.ref, 80);

    await env.DB.prepare(
      'INSERT INTO events (ts, day, sid, ev, path, prod, meta, ref) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(ts, day, sid, ev, path, prod, meta, ref).run();
  } catch {
    // Drop malformed telemetry silently; never block the storefront.
  }
  return new Response(null, { status: 204 });
}
