/* Dedicated Service Worker for Al-Amira Online Storefront PWA (/shop or Shop-only custom domains) */
const SHOP_CACHE_VERSION = 'alamira-shop-v1';
const SHOP_CORE_ASSETS = [
  '/shop',
  '/shop-manifest.webmanifest',
  '/shop-pwa-192x192.png',
  '/shop-pwa-512x512.png',
  '/shop-apple-touch-icon.png',
  '/shop-icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHOP_CACHE_VERSION)
      .then((cache) =>
        Promise.allSettled(
          SHOP_CORE_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('alamira-shop-') && k !== SHOP_CACHE_VERSION)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept POS-only endpoints or auth/payment redirects
  if (
    url.pathname.startsWith('/api/pos/') ||
    url.pathname.startsWith('/api/shop/orders') ||
    url.pathname.startsWith('/api/shop/wallet') ||
    url.pathname.startsWith('/api/shop/auth')
  ) {
    return;
  }

  // Catalog & shop config: Network-First with cache fallback
  if (url.pathname === '/api/shop/catalog' || url.pathname === '/api/shop/config') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHOP_CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || Response.error()))
    );
    return;
  }

  // Navigation requests inside the Shop scope: Network-First, fallback to cached shell
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHOP_CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(async () => {
          const cachedExact = await caches.match(req);
          if (cachedExact) return cachedExact;
          const cachedShop = await caches.match('/shop');
          if (cachedShop) return cachedShop;
          const cachedRoot = await caches.match('/');
          return cachedRoot || Response.error();
        })
    );
    return;
  }

  // Static storefront assets & bundles: Stale-While-Revalidate
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/src/assets/') ||
    url.pathname.startsWith('/shop-') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.jpg') ||
    url.pathname.endsWith('.webp') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js')
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkFetch = fetch(req)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches
                .open(SHOP_CACHE_VERSION)
                .then((c) => c.put(req, copy))
                .catch(() => undefined);
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
  }
});
