/*
 * Cloudflare Worker: read-only CORS proxy for the adsb.lol API, used by the dashboard's JFK page.
 * adsb.lol's API has no CORS headers, so a web page can't read it directly.
 * Only forwards the few read-only endpoints the dashboard uses (adsb.lol, adsb.fi, OpenSky), and only for the allowed origins.
 */
const ALLOWED_ORIGINS = ['https://x9825d4bxx-arch.github.io', 'http://localhost:8000'];
const ALLOWED = [
  /^\/v2\/point\/-?[\d.]+\/-?[\d.]+\/\d+$/,               // planes around a point
  /^\/v2\/hex\/[0-9a-f]{6}$/,                                // one plane (follow mode)
  /^\/data\/traces\/[0-9a-f]{2}\/trace_(full|recent)_~?[0-9a-f]{6}\.json$/, // a plane's track today
  /^\/api\/0\/routeset$/,
  /^\/fi\/v2\/lat\/-?[\d.]+\/lon\/-?[\d.]+\/dist\/\d+$/,   // adsb.fi open data (Hong Kong page)
  /^\/opensky\/states\/all$/                                 // OpenSky area query (Hong Kong page)
];

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin'
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    const url = new URL(request.url);
    if (!ALLOWED.some((re) => re.test(url.pathname))) return new Response('Not found', { status: 404, headers: cors });
    if (request.method === 'POST' && url.pathname !== '/api/0/routeset') return new Response('Method not allowed', { status: 405, headers: cors });

    let target;
    if (url.pathname.startsWith('/fi/')) target = 'https://opendata.adsb.fi/api' + url.pathname.slice(3);
    else if (url.pathname.startsWith('/opensky/')) {
      const q = new URLSearchParams();
      ['lamin', 'lomin', 'lamax', 'lomax'].forEach((k) => { const v = url.searchParams.get(k); if (v && /^-?[\d.]+$/.test(v)) q.set(k, v); });
      target = 'https://opensky-network.org/api' + url.pathname.slice(8) + '?' + q;
    } else target = (url.pathname.startsWith('/data/') ? 'https://adsb.lol' : 'https://api.adsb.lol') + url.pathname;
    const upstream = await fetch(target, {
      method: request.method,
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'desk-dashboard-proxy' },
      body: request.method === 'POST' ? await request.text() : undefined,
      cf: { cacheTtl: url.pathname.startsWith('/opensky/') ? 120 : 5, cacheEverything: request.method === 'GET' }
    });
    const res = new Response(upstream.body, upstream);
    Object.entries(cors).forEach(([k, v]) => res.headers.set(k, v));
    return res;
  }
};
