// BUILD 68.7.4：《锈潮 RUSTTIDE》运行时缓存 Service Worker
// 目标：首次访问后，同版本再次打开时静态资源直接走 CacheStorage（GLB/贴图/音频共 ~24MB 不再每次重下）。
// 策略：
//  · 页面导航（index.html）：network-first（保证新版本 index.html 立即可见），失败时回退缓存；
//  · 同源静态资源（带 ?v= 版本号的 JS/CSS/GLB/贴图/音频/字体）：cache-first，首次命中网络后写入缓存；
//  · 绝不拦截 /v67.9/（老版本归档）、sw.js 本身、非 GET、跨域请求。
const CACHE_NAME = 'rusttide-runtime-v1';

self.addEventListener('install', (e) => {
  try { self.skipWaiting(); } catch (x) { }
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.indexOf('rusttide-') === 0 && k !== CACHE_NAME).map(k => caches.delete(k)));
    } catch (x) { }
    try { await self.clients.claim(); } catch (x) { }
  })());
});

function _isNavigation(req, url) {
  if (req.mode === 'navigate') return true;
  const p = url.pathname;
  return p.endsWith('/') || p.endsWith('/index.html');
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (!req || req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (x) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/v67.9/') >= 0) return;
  if (url.pathname.endsWith('/sw.js')) return;

  if (_isNavigation(req, url)) {
    // 页面本身：network-first，在线拿到最新构建；断网/503 时回退上次缓存
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res && res.ok) {
          try { const c = await caches.open(CACHE_NAME); await c.put(req, res.clone()); } catch (x) { }
        }
        return res;
      } catch (err) {
        try {
          const hit = await caches.match(req);
          if (hit) return hit;
        } catch (x) { }
        return Response.error();
      }
    })());
    return;
  }

  // 静态资源：cache-first
  e.respondWith((async () => {
    try {
      const hit = await caches.match(req);
      if (hit) return hit;
    } catch (x) { }
    const res = await fetch(req);
    if (res && res.ok) {
      try { const c = await caches.open(CACHE_NAME); await c.put(req, res.clone()); } catch (x) { }
    }
    return res;
  })());
});

// 页面（main.js）在首屏就绪后可发消息让 SW 把本次已加载的资源（浏览器 HTTP 缓存仍在有效期内）写入 CacheStorage，
// 这样「第一次访问 → 第二次打开」就能直接命中离线缓存，而不是第二次访问时才边下边缓存。
self.addEventListener('message', (e) => {
  const data = e.data || {};
  if (data.type !== 'cache-urls' || !Array.isArray(data.urls)) return;
  e.waitUntil((async () => {
    const c = await caches.open(CACHE_NAME);
    let n = 0;
    for (const u of data.urls.slice(0, 260)) {
      try {
        const url = new URL(u, self.location.origin);
        if (url.origin !== self.location.origin) continue;
        if (url.pathname.indexOf('/v67.9/') >= 0) continue;
        if (url.pathname.endsWith('/sw.js')) continue;
        if (await c.match(url.href)) continue;
        const res = await fetch(url.href, { cache: 'force-cache' });
        if (res && res.ok) { await c.put(url.href, res); n++; }
      } catch (x) { }
    }
    // 清理旧版本（?v= 与当前 BUILD 不一致）的缓存条目，避免跨版本累积占空间
    try {
      const ver = data.version ? String(data.version) : null;
      if (ver) {
        const keys = await c.keys();
        for (const k of keys) {
          try { const q = new URL(k.url).searchParams.get('v'); if (q && q !== ver) await c.delete(k); } catch (x) { }
        }
      }
    } catch (x) { }
    try { if (e.source && e.source.postMessage) e.source.postMessage({ type: 'cache-urls-done', count: n }); } catch (x) { }
  })());
});
