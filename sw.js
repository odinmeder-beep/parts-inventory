/* 配件庫存與尺寸查詢系統 v45：沒網路時也能打開先前載入過的頁面（GitHub Pages）。
   第一次使用仍需要有過網路。寫入後端仍靠網頁裡的待同步佇列，不在這裡補送。 */
const CACHE = 'parts-inventory-v45';
const PRECACHE = ['./', './index.html', './sw.js'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of PRECACHE) {
      try { await cache.add(url); } catch (e) { /* 個別失敗不擋安裝 */ }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  const sameOrigin = url.origin === self.location.origin;
  const cdn = /cdn\.tailwindcss\.com$|unpkg\.com$|cdn\.jsdelivr\.net$/.test(url.hostname);
  if (!sameOrigin && !cdn) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (sameOrigin) {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      } catch (e) {
        const hit = await cache.match(req);
        if (hit) return hit;
        if (req.mode === 'navigate') {
          const page = await cache.match('./index.html') || await cache.match('./');
          if (page) return page;
        }
        throw e;
      }
    }
    const hit = await cache.match(req);
    if (hit) return hit;
    const fresh = await fetch(req);
    if (fresh && fresh.ok) cache.put(req, fresh.clone());
    return fresh;
  })());
});
