const CACHE_NAME = 'pokearena-v4.0-core-v4';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './styles/game.css',
  './js/storage.js',
  './js/dexCache.js',
  './js/battleEngine.js',
  './js/hallOfFame.js',
  './js/qrCode.js',
  './js/duelNetwork.js',
  './js/duelController.js',
  './js/dailyGym.js',
  './js/gymAlbumController.js',
  './js/customMoveWorkshop.js',
  './js/spriteEngine.js',
  './js/itemsBondEngine.js',
  './js/coopRaidController.js',
  './js/battleTowerController.js',
  './js/matchRecapController.js',
  './js/gistSync.js',
  './js/scenes.js',
  './js/vfx.js',
  './js/audio.js',
  './js/data.js',
  './js/app.js',
  './icons/icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Let external GraphQL API calls go network-first without failing cache
  if (url.hostname.includes('pokeapi.co')) {
    return;
  }

  // Cache-first for Pokemon official artwork CDN images (offline resilience)
  if (
    url.hostname.includes('assets.pokemon.com') ||
    url.hostname.includes('jsdelivr.net') ||
    url.hostname.includes('githubusercontent.com')
  ) {
    event.respondWith(
      caches.open('pokearena-art-v2').then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const resp = await fetch(req);
          if (resp && resp.ok) cache.put(req, resp.clone());
          return resp;
        } catch (err) {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Stale-while-revalidate for app shell assets
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((resp) => {
          if (resp && resp.ok && url.origin === self.location.origin) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return resp;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
