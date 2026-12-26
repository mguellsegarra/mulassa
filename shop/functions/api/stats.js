function equalSafe(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function onRequestGet({ request, env }) {
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  };
  if (!env.DB || !env.STATS_KEY) {
    return new Response(JSON.stringify({ error: 'stats_not_configured' }), { status: 503, headers });
  }
  const url = new URL(request.url);
  const key = url.searchParams.get('k') || request.headers.get('x-stats-key') || '';
  if (!equalSafe(key, env.STATS_KEY)) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers });
  }

  const [totalsQ, funnelQ, productsQ, sourcesQ, refsQ, daysQ] = await Promise.all([
    env.DB.prepare(`
      SELECT
        COUNT(*) AS total_events,
        COUNT(DISTINCT sid) AS sessions,
        SUM(CASE WHEN ev = 'page_view' THEN 1 ELSE 0 END) AS page_views,
        SUM(CASE WHEN ev = 'product_view' THEN 1 ELSE 0 END) AS product_views,
        SUM(CASE WHEN ev = 'add_to_cart' THEN 1 ELSE 0 END) AS add_to_cart,
        SUM(CASE WHEN ev = 'buy_click' THEN 1 ELSE 0 END) AS buy_clicks,
        SUM(CASE WHEN ev = 'prank_shown' THEN 1 ELSE 0 END) AS prank_shown,
        SUM(CASE WHEN ev = 'aixeta_click' THEN 1 ELSE 0 END) AS aixeta_clicks,
        SUM(CASE WHEN ev = 'share' THEN 1 ELSE 0 END) AS shares,
        SUM(CASE WHEN ev = 'search' THEN 1 ELSE 0 END) AS searches
      FROM events
    `).first(),
    env.DB.prepare(`
      SELECT
        COUNT(DISTINCT sid) AS visited,
        COUNT(DISTINCT CASE WHEN ev = 'product_view' THEN sid END) AS viewed_product,
        COUNT(DISTINCT CASE WHEN ev = 'add_to_cart' THEN sid END) AS added_cart,
        COUNT(DISTINCT CASE WHEN ev = 'prank_shown' THEN sid END) AS saw_prank,
        COUNT(DISTINCT CASE WHEN ev = 'aixeta_click' THEN sid END) AS clicked_aixeta
      FROM events
    `).first(),
    env.DB.prepare(`
      SELECT
        prod,
        SUM(CASE WHEN ev = 'product_view' THEN 1 ELSE 0 END) AS views,
        SUM(CASE WHEN ev = 'add_to_cart' THEN 1 ELSE 0 END) AS cart,
        SUM(CASE WHEN ev = 'buy_click' THEN 1 ELSE 0 END) AS buy,
        SUM(CASE WHEN ev = 'share' THEN 1 ELSE 0 END) AS shares
      FROM events
      WHERE prod IS NOT NULL AND prod != ''
      GROUP BY prod
      ORDER BY (buy * 4 + cart * 3 + shares * 3 + views) DESC
      LIMIT 40
    `).all(),
    env.DB.prepare(`
      SELECT COALESCE(meta, 'altres') AS source, COUNT(*) AS n
      FROM events
      WHERE ev = 'prank_shown'
      GROUP BY source
      ORDER BY n DESC
    `).all(),
    env.DB.prepare(`
      SELECT ref, COUNT(DISTINCT sid) AS sessions
      FROM events
      WHERE ref IS NOT NULL AND ref != ''
      GROUP BY ref
      ORDER BY sessions DESC
      LIMIT 15
    `).all(),
    env.DB.prepare(`
      SELECT
        day,
        COUNT(DISTINCT sid) AS sessions,
        SUM(CASE WHEN ev = 'page_view' THEN 1 ELSE 0 END) AS page_views,
        SUM(CASE WHEN ev = 'prank_shown' THEN 1 ELSE 0 END) AS pranks,
        SUM(CASE WHEN ev = 'aixeta_click' THEN 1 ELSE 0 END) AS aixeta
      FROM events
      GROUP BY day
      ORDER BY day DESC
      LIMIT 30
    `).all(),
  ]);

  return new Response(JSON.stringify({
    updatedAt: new Date().toISOString(),
    totals: totalsQ,
    funnel: funnelQ,
    topProducts: productsQ.results || [],
    prankSources: sourcesQ.results || [],
    referrers: refsQ.results || [],
    byDay: daysQ.results || [],
  }), { status: 200, headers });
}
