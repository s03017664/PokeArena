/**
 * PokeArena v5.0 — Official Pokémon Cries Engine
 * Dual CDN Mirror (jsDelivr -> GitHub Raw) + Offline Cache First + iOS/Safari Synth Fallback
 * Zero unhandled errors; respects audioSettings.soundOn & audioSettings.sfxVolume.
 */

import { audioSettings } from './audio.js';

const CRY_CDN_1 = 'https://cdn.jsdelivr.net/gh/PokeAPI/cries@main/cries/pokemon/latest';
const CRY_CDN_2 = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest';
export const OFFLINE_CACHE_NAME = 'pokearena-offline-v5';

let currentCryAudio = null;
let fallbackAudioCtx = null;

function canBrowserPlayOgg() {
  try {
    const test = document.createElement('audio');
    const res = test.canPlayType('audio/ogg; codecs="vorbis"') || test.canPlayType('audio/ogg');
    return res === 'probably' || res === 'maybe';
  } catch {
    return false;
  }
}

export function getCryUrls(dexId) {
  const id = Math.max(1, Number(dexId) || 25);
  return [
    `${CRY_CDN_1}/${id}.ogg`,
    `${CRY_CDN_2}/${id}.ogg`
  ];
}

/**
 * Pleasant deterministic species-seeded synth fallback when OGG is unsupported (e.g. iOS Safari)
 * or when completely offline without preloaded audio.
 */
function playSynthesizedSpeciesCry(dexId, vol) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!fallbackAudioCtx) fallbackAudioCtx = new AC();
    if (fallbackAudioCtx.state === 'suspended') {
      fallbackAudioCtx.resume().catch(() => {});
    }
    const ctx = fallbackAudioCtx;
    const now = ctx.currentTime;
    const seed = Math.max(1, Number(dexId) || 25);

    // Deterministic pitch & contour from dexId
    const baseFreq = 240 + ((seed * 73) % 440);
    const peakFreq = baseFreq * (1.25 + ((seed * 19) % 45) / 100);
    const endFreq = baseFreq * (0.72 + ((seed * 31) % 35) / 100);
    const wave = seed % 3 === 0 ? 'triangle' : (seed % 3 === 1 ? 'sine' : 'sawtooth');

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);

    osc.type = wave;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(peakFreq, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.38);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(baseFreq * 1.5, now);
    osc2.frequency.exponentialRampToValueAtTime(peakFreq * 1.25, now + 0.16);
    osc2.frequency.exponentialRampToValueAtTime(endFreq * 1.2, now + 0.38);

    const g = Math.max(0.02, Math.min(0.24, 0.22 * vol));
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(g, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.003, now + 0.42);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.44);
    osc2.stop(now + 0.44);
  } catch {
    // Silent safe fallback
  }
}

async function resolveCachedCryBlobUrl(urls) {
  if (!('caches' in window)) return null;
  try {
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    for (const u of urls) {
      const resp = await cache.match(u);
      if (resp && resp.ok) {
        const blob = await resp.blob();
        return URL.createObjectURL(blob);
      }
    }
  } catch {
    // Ignore cache lookup issues
  }
  return null;
}

/**
 * Play official Pokémon cry by National Dex ID (1..1025+).
 * Automatically tries Cache -> CDN 1 -> CDN 2 -> Synth Fallback.
 */
export async function playPokemonCry(dexId, { force = false } = {}) {
  if (!force && !audioSettings.soundOn) return false;
  const vol = Math.max(0, Math.min(1, audioSettings.sfxVolume));
  if (vol <= 0.005) return false;

  const id = Math.max(1, Number(dexId) || 25);
  // Normalize mega/gmax form IDs (> 10000) to base fallback if needed, though PokéAPI cries supports many form IDs too
  const urls = getCryUrls(id);

  if (!canBrowserPlayOgg()) {
    playSynthesizedSpeciesCry(id, vol);
    return true;
  }

  // Stop previous cry cleanly so overlapping clicks stay crisp
  if (currentCryAudio) {
    try {
      currentCryAudio.pause();
      currentCryAudio.currentTime = 0;
    } catch {}
    currentCryAudio = null;
  }

  const cachedBlobUrl = await resolveCachedCryBlobUrl(urls);
  const candidates = cachedBlobUrl ? [cachedBlobUrl, ...urls] : urls;

  for (const src of candidates) {
    try {
      const ok = await new Promise((resolve) => {
        const audio = new Audio();
        audio.crossOrigin = 'anonymous';
        audio.volume = vol;
        audio.preload = 'auto';
        currentCryAudio = audio;

        let settled = false;
        const done = (val) => {
          if (settled) return;
          settled = true;
          if (src === cachedBlobUrl) {
            setTimeout(() => { try { URL.revokeObjectURL(cachedBlobUrl); } catch {} }, 4000);
          }
          resolve(val);
        };

        audio.oncanplaythrough = () => {
          audio.play().then(() => done(true)).catch(() => done(false));
        };
        audio.onerror = () => done(false);
        audio.src = src;
        audio.load();

        // Timeout guard so UI never hangs
        setTimeout(() => done(false), 2600);
      });
      if (ok) return true;
    } catch {
      // Try next mirror
    }
  }

  // All OGG mirrors failed or offline without cache -> use gentle species synth
  playSynthesizedSpeciesCry(id, vol);
  return true;
}
