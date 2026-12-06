// Cloudflare Worker: keeps your GolfCourseAPI key on the server so it is never inside the app.
// Setup: Workers & Pages > Create > Worker > paste this > Settings > Variables and Secrets > add a secret named GOLF_API_KEY.
const API = 'https://api.golfcourseapi.com';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': '*' };
const ALLOWED = /^\/v1\/(search|courses\/[A-Za-z0-9_-]{1,40})$/;

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (req.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: CORS });
    const url = new URL(req.url);
    if (!ALLOWED.test(url.pathname)) return new Response('Not found', { status: 404, headers: CORS });
    if (!env.GOLF_API_KEY) return new Response('GOLF_API_KEY is not set on this Worker', { status: 500, headers: CORS });
    const target = API + url.pathname + url.search;
    const cache = caches.default, cacheKey = new Request(target);
    const hit = await cache.match(cacheKey);
    if (hit) return withCors(hit);
    let r;
    for (const scheme of ['Key', 'Bearer']) {
      r = await fetch(target, { headers: { Authorization: scheme + ' ' + env.GOLF_API_KEY, Accept: 'application/json' } });
      if (r.status !== 401 && r.status !== 403) break;
    }
    const body = await r.text();
    const out = new Response(body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=' + (r.ok ? 604800 : 3600) } });
    if (r.ok || r.status === 404) await cache.put(cacheKey, out.clone());
    return withCors(out);
  },
};
function withCors(r) { const o = new Response(r.body, r); for (const k in CORS) o.headers.set(k, CORS[k]); return o; }
