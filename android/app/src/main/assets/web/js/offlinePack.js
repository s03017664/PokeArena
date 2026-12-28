/**
 * PokeArena v5.0 — One-Click Offline Resource Pack Preloader
 * Caches 155+ iconic/starter/legendary Pokémon animated GIFs, HD official artworks,
 * and official cries (.ogg) into Cache Storage ('pokearena-offline-v5') for flights/trains/offline play.
 */

import { OFFLINE_CACHE_NAME } from './pokemonCry.js';

const SHOWDOWN_CDN = 'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/showdown';
const ART_CDN = 'https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork';
const CRY_CDN = 'https://cdn.jsdelivr.net/gh/PokeAPI/cries@main/cries/pokemon/latest';

// 155+ Popular / Starters / Legendaries / Fan Favorites across Gen 1-9
export const OFFLINE_FEATURED_DEX_IDS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 18, 25, 26, 39, 52, 54, 59, 65, 68, 79,
  92, 93, 94, 95, 104, 113, 123, 129, 130, 131, 132, 133, 134, 135, 136, 142, 143, 144, 145, 146,
  147, 148, 149, 150, 151,
  152, 155, 158, 172, 175, 181, 196, 197, 212, 214, 243, 244, 245, 248, 249, 250, 251,
  252, 254, 255, 257, 258, 260, 282, 302, 306, 330, 350, 359, 373, 376, 380, 381, 382, 383, 384, 385, 386,
  387, 389, 390, 392, 393, 395, 405, 445, 447, 448, 461, 468, 470, 471, 475, 483, 484, 487, 491, 493,
  495, 498, 501, 571, 609, 612, 635, 637, 643, 644, 646,
  650, 653, 656, 658, 663, 681, 700, 706, 716, 717, 718,
  722, 724, 725, 727, 728, 730, 745, 778, 791, 792, 800, 802,
  810, 812, 813, 815, 816, 818, 823, 849, 887, 888, 889, 890,
  906, 908, 909, 911, 912, 914, 937, 959, 987, 1000, 1007, 1008
];

let isDownloading = false;
let cancelRequested = false;

export function isOfflineDownloadRunning() {
  return isDownloading;
}

export function cancelOfflineDownload() {
  cancelRequested = true;
}

export async function getOfflinePackStats() {
  const stats = {
    cachedFiles: 0,
    totalTargetFiles: OFFLINE_FEATURED_DEX_IDS.length * 3,
    estimatedMb: 0,
    quotaMb: 0
  };
  try {
    if ('caches' in window) {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      const keys = await cache.keys();
      stats.cachedFiles = keys.length;
    }
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      if (est && typeof est.usage === 'number') {
        stats.estimatedMb = Number((est.usage / (1024 * 1024)).toFixed(1));
      }
      if (est && typeof est.quota === 'number') {
        stats.quotaMb = Math.round(est.quota / (1024 * 1024));
      }
    }
  } catch {
    // Ignore
  }
  return stats;
}

export async function clearOfflinePack() {
  cancelRequested = true;
  if ('caches' in window) {
    await caches.delete(OFFLINE_CACHE_NAME);
  }
}

/**
 * Preload 155+ Pokémon animated GIFs + HD Artworks + Official Cries into Cache Storage.
 * Runs in small parallel batches so UI remains 60fps smooth.
 */
export async function startOfflinePreload({ onProgress } = {}) {
  if (isDownloading) return { ok: false, reason: 'already_running' };
  if (!('caches' in window)) return { ok: false, reason: 'unsupported' };

  isDownloading = true;
  cancelRequested = false;

  const urls = [];
  for (const id of OFFLINE_FEATURED_DEX_IDS) {
    urls.push(`${SHOWDOWN_CDN}/${id}.gif`);
    urls.push(`${ART_CDN}/${id}.png`);
    urls.push(`${CRY_CDN}/${id}.ogg`);
  }

  const total = urls.length;
  let completed = 0;
  let downloaded = 0;
  let skipped = 0;
  let failed = 0;

  try {
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    const CONCURRENCY = 6;
    let cursor = 0;

    const worker = async () => {
      while (cursor < total && !cancelRequested) {
        const idx = cursor++;
        const url = urls[idx];
        try {
          const existing = await cache.match(url);
          if (existing) {
            skipped++;
          } else {
            const resp = await fetch(url, { mode: 'cors' });
            if (resp && resp.ok) {
              await cache.put(url, resp.clone());
              downloaded++;
            } else {
              failed++;
            }
          }
        } catch {
          failed++;
        }
        completed++;
        if (onProgress && (completed % 3 === 0 || completed === total)) {
          onProgress({
            completed,
            total,
            percent: Math.round((completed / total) * 100),
            downloaded,
            skipped,
            failed
          });
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  } finally {
    isDownloading = false;
  }

  return {
    ok: !cancelRequested,
    cancelled: cancelRequested,
    completed,
    total,
    downloaded,
    skipped,
    failed
  };
}
