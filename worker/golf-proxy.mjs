// Cloudflare Worker for Links Mate: keeps your GolfCourseAPI key on the server, and protects it from misuse.
// Setup: Workers & Pages > your worker > Edit code > paste this > Deploy.
//        Settings > Variables and Secrets: GOLF_API_KEY (secret, required).
// Optional variables (Settings > Variables and Secrets > Add, type "Text"):
//        EXTRA_ORIGINS  other web addresses allowed to use this Worker, comma separated (for testing)
//        PER_IP_LIMIT   fresh lookups allowed per phone per minute (default 30)
//        DAILY_CAP      fresh lookups allowed per day in total (default 1500, set it a little under your GolfCourseAPI daily limit)
const API = 'https://api.golfcourseapi.com';
const ORIGINS = ['https://links-mate.com', 'https://www.links-mate.com'];
const ALLOWED = /^\/v1\/(search|courses\/[A-Za-z0-9_-]{1,40})$/;

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const okOrigins = ORIGINS.concat(String(env.EXTRA_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean));
    const cors = okOrigins.includes(origin) ? origin : '';
    if (req.method === 'OPTIONS') return cors ? new Response(null, { status: 204, headers: corsHeaders(cors) }) : new Response('Forbidden', { status: 403 });
    if (!cors) return new Response('Forbidden', { status: 403 });
    if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405, cors);
    const url = new URL(req.url);
    if (!ALLOWED.test(url.pathname)) return json({ error: 'Not found' }, 404, cors);
    if (url.search.length > 200) return json({ error: 'Query too long' }, 400, cors);
    if (!env.GOLF_API_KEY) return json({ error: 'GOLF_API_KEY is not set on this Worker' }, 500, cors);

    const target = API + url.pathname + url.search;
    const cache = caches.default, cacheKey = new Request(target);
    const hit = await cache.match(cacheKey);
    if (hit) return withCors(hit, cors);

    // Only fresh lookups (not cached ones) count against the limits.
    const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
    const perIp = Number(env.PER_IP_LIMIT) || 30, daily = Number(env.DAILY_CAP) || 1500;
    const minute = Math.floor(Date.now() / 60000), day = new Date().toISOString().slice(0, 10);
    if ((await bump(cache, 'ip/' + ip + '/' + minute, 90)) > perIp) {
      return json({ error: 'Too many lookups, wait a minute' }, 429, cors, { 'Retry-After': '60' });
    }
    if ((await bump(cache, 'day/' + day, 93600)) > daily) {
      return json({ error: 'Course search is busy today, try again tomorrow' }, 429, cors, { 'Retry-After': '3600' });
    }

    let r;
    for (const scheme of ['Key', 'Bearer']) {
      r = await fetch(target, { headers: { Authorization: scheme + ' ' + env.GOLF_API_KEY, Accept: 'application/json' } });
      if (r.status !== 401 && r.status !== 403) break;
    }
    const body = await r.text();
    const out = new Response(body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + (r.ok ? 604800 : 3600) } });
    if (r.ok || r.status === 404) await cache.put(cacheKey, out.clone());
    return withCors(out, cors);
  },
};

// A small counter kept in Cloudflare's cache (per data centre, so limits are approximate, which is fine here).
async function bump(cache, name, ttl) {
  const key = new Request('https://limits.invalid/' + name);
  const cur = await cache.match(key);
  const n = (cur ? Number(await cur.text()) || 0 : 0) + 1;
  await cache.put(key, new Response(String(n), { headers: { 'Cache-Control': 'max-age=' + ttl } }));
  return n;
}
function corsHeaders(origin) { return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': '*', 'Vary': 'Origin' }; }
function withCors(r, origin) { const o = new Response(r.body, r); const h = corsHeaders(origin); for (const k in h) o.headers.set(k, h[k]); return o; }
function json(obj, status, origin, extra) { return withCors(new Response(JSON.stringify(obj), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, extra || {}) }), origin); }
