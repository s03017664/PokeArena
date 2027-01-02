const CACHE_NAME = 'pokearena-v5.7-core-v573';
const OFFLINE_PACK_CACHE = 'pokearena-offline-v5';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './styles/game.css',
  './styles/switch2.css',
  './js/storage.js',
  './js/dexCache.js',
  './js/fuzzySearch.js',
  './js/trainerLore.js',
  './js/pokemonEncyclopedia.js',
  './js/superEncyclopediaModal.js',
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
  './js/pokemonCry.js',
  './js/offlinePack.js',
  './js/rewardsVault.js',
  './js/playgroundQuiz.js',
  './js/playgroundAr.js',
  './js/playgroundTcg.js',
  './js/playgroundCamp.js',
  './js/playgroundMonopoly.js',
  './js/playgroundStudy.js',
  './js/playgroundHub.js',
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
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== OFFLINE_PACK_CACHE && k !== 'pokearena-art-v2')
          .map((k) => caches.delete(k))
      )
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

  // Network-first pass-through for external Pokemon sprites, artwork & cries CDNs
  // Never intercept/cache failed external image requests; only cache when response.ok
  if (
    url.hostname.includes('assets.pokemon.com') ||
    url.hostname.includes('jsdelivr.net') ||
    url.hostname.includes('githubusercontent.com') ||
    url.hostname.includes('pokemonshowdown.com')
  ) {
    event.respondWith(
      (async () => {
        try {
          const resp = await fetch(req);
          if (resp && resp.ok) {
            const artCache = await caches.open('pokearena-art-v2');
            artCache.put(req, resp.clone()).catch(() => {});
          }
          return resp;
        } catch (err) {
          const offlineCache = await caches.open(OFFLINE_PACK_CACHE);
          const preloaded = await offlineCache.match(req);
          if (preloaded) return preloaded;
          const artCache = await caches.open('pokearena-art-v2');
          const cached = await artCache.match(req);
          if (cached) return cached;
          return fetch(req);
        }
      })()
    );
    return;
  }

  // Never intercept other cross-origin requests
  if (url.origin !== self.location.origin) {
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
