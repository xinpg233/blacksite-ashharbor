// BUILD 68.7.6：《锈潮 RUSTTIDE》运行时缓存 Service Worker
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

function _mirrorUrl(url) {
  try {
    var p = url.pathname.replace(/^\/blacksite-ashharbor\//, '/').replace(/^\//, '');
    if (!p) return '';
    return 'https://cdn.jsdelivr.net/gh/xinpg233/blacksite-ashharbor@main/' + p + (url.search || '');
  } catch (x) { return ''; }
}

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
    // 页面本身：network-first，在线拿到最新构建；断网或 GitHub Pages 偶发 503 时回退上次缓存的 index
    e.respondWith((async () => {
      const matchNav = async () => {
        try { return (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true })); } catch (x) { return null; }
      };
      try {
        // BUILD 68.7.6 hotfix 3：导航强制绕过 HTTP 缓存（GitHub Pages HTML 有 max-age=600，normal reload 会拿到旧 index）
        const res = await fetch(req.url, { cache: 'no-store', credentials: 'same-origin' });
        if (res && res.ok) {
          try { const c = await caches.open(CACHE_NAME); await c.put(req, res.clone()); } catch (x) { }
          return res;
        }
        if (res && res.status >= 500) { const hit = await matchNav(); if (hit) return hit; }
        return res;
      } catch (err) {
        const hit = await matchNav();
        return hit || Response.error();
      }
    })());
    return;
  }

  // 静态资源：cache-first；未命中时遇到 GitHub Pages 偶发 503/504 短退避重试 3 次
  e.respondWith((async () => {
    try {
      const hit = await caches.match(req);
      if (hit) return hit;
    } catch (x) { }
    let res = null;
    for (let i = 0; i < 4; i++) {
      try { res = await fetch(req); } catch (x) { res = null; }
      if (res && res.ok) {
        try { const c = await caches.open(CACHE_NAME); await c.put(req, res.clone()); } catch (x) { }
        return res;
      }
      const st = res ? res.status : 0;
      if (i < 3 && (st === 503 || st === 502 || st === 504 || st === 429 || st === 0)) {
        await new Promise(r => setTimeout(r, 240 * (i + 1)));
        continue;
      }
      break;
    }
    // BUILD 68.7.6 hotfix 5：GitHub Pages 边缘 503 持续时改走 jsDelivr 镜像（JS/GLB/贴图/音频），成功即写回缓存
    const st2 = res ? res.status : 0;
    if (st2 === 0 || st2 === 503 || st2 === 502 || st2 === 504 || st2 === 429) {
      const m = _mirrorUrl(url);
      if (m) {
        for (let j = 0; j < 2; j++) {
          try {
            const mr = await fetch(m + (m.indexOf('?') >= 0 ? '&' : '?') + 'mirror=' + j, { mode: 'cors', credentials: 'omit' });
            if (mr && mr.ok) {
              try { const c = await caches.open(CACHE_NAME); await c.put(req, mr.clone()); } catch (x) { }
              return mr;
            }
          } catch (x) { }
          await new Promise(r => setTimeout(r, 300 * (j + 1)));
        }
      }
    }
    return res || Response.error();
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
    // 注意：这里不做「按版本号删除旧缓存」——后续 BUILD 只递增 JS/HTML 的 ?v=，GLB/贴图/音频等大资源
    // 保持原 ?v= URL 不变即可跨版本直接命中本缓存；只有确实改动过的资源才换 URL，旧条目不会被引用。
    try { if (e.source && e.source.postMessage) e.source.postMessage({ type: 'cache-urls-done', count: n }); } catch (x) { }
  })());
});
