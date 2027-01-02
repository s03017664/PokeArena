/**
 * PokeArena v2.0 — Stage 2 Persistent IndexedDB Cache for Full-Generation PokéAPI Data
 * Stores all 1,025+ Pokémon + Mega / G-Max / Tera / Regional forms + real Base Stats & Evolution chains.
 */

const DB_NAME = 'PokeArenaDexDB';
const DB_VERSION = 2;
const STORE_NAME = 'dex_cache';
const CACHE_KEY = 'full_dex_v561';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function readDexCache() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(CACHE_KEY);
      req.onsuccess = () => {
        const val = req.result;
        if (val && Array.isArray(val.entries) && val.entries.length > 0) {
          resolve({
            ...val,
            isStale: !val.savedAt || (Date.now() - val.savedAt > CACHE_TTL_MS)
          });
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch (e) {
    // Fallback to localStorage summary if IndexedDB restricted
    try {
      const raw = localStorage.getItem('pokearena_dex_fallback_v2');
      if (raw) {
        const val = JSON.parse(raw);
        if (val && Array.isArray(val.entries) && val.entries.length > 0) {
          return { ...val, isStale: false };
        }
      }
    } catch (_) {}
    return null;
  }
}

export async function writeDexCache(payload) {
  const record = {
    entries: payload.entries || [],
    evoNextMap: payload.evoNextMap || {},
    savedAt: Date.now()
  };
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record, CACHE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch (e) {
    try {
      // Store compact slice in localStorage fallback
      localStorage.setItem('pokearena_dex_fallback_v2', JSON.stringify({
        entries: record.entries.slice(0, 260),
        evoNextMap: record.evoNextMap,
        savedAt: record.savedAt
      }));
    } catch (_) {}
    return false;
  }
}

export async function readPkmnMovesCache(dexId) {
  const key = `pkmn_moves_v54_${dexId}`;
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        const val = req.result;
        if (val && Array.isArray(val.moves) && val.moves.length > 0) resolve(val);
        else resolve(null);
      };
      req.onerror = () => resolve(null);
    });
  } catch (e) {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      if (saved && Array.isArray(saved.moves) && saved.moves.length > 0) return saved;
    } catch (_) {}
    return null;
  }
}

export async function writePkmnMovesCache(dexId, payload) {
  const key = `pkmn_moves_v54_${dexId}`;
  const record = { ...payload, savedAt: Date.now() };
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch (e) {
    try { localStorage.setItem(key, JSON.stringify(record)); } catch (_) {}
    return false;
  }
}

export async function readEncyclopediaCache(dexId) {
  const key = `pkmn_encyc_v55_${dexId}`;
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch (e) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) { return null; }
  }
}

export async function writeEncyclopediaCache(dexId, payload) {
  const key = `pkmn_encyc_v55_${dexId}`;
  const record = { ...payload, savedAt: Date.now() };
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch (e) {
    try { localStorage.setItem(key, JSON.stringify(record)); } catch (_) {}
    return false;
  }
}
