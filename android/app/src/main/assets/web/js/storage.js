/**
 * PokeArena v2.0 — Cross-Platform Shared Storage & Android Bridge
 * Shares identical JSON schema (pokearena_save_v2) between Web PWA & Android APK.
 */

export const APP_VERSION = '5.2';
export const SAVE_SCHEMA_VERSION = 5;
const STORAGE_KEY = 'pokearena_save_v2'; // Kept identical for zero-data-loss seamless v2.0 -> v3.0 -> v4.0 -> v5.0 upgrade!

export function getDefaultSaveData() {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    updatedAt: new Date().toISOString(),
    settings: {
      theme: 'dark', // 'dark' | 'light' | 'system'
      sceneId: 'stadium',
      soundOn: true,
      bgmOn: false,
      bgmTrack: 'auto',
      bgmVolume: 0.45,
      sfxVolume: 0.85,
      announcerOn: true,
      freeUltMode: false,
      firstPlayer: 1, // 1 | 2 | 'random'
      battleMode: '1v1', // '1v1' | '3v3'
      aiMode: false,
      aiLevel: 'off', // 'off' | 'trainer' | 'gymLeader' | 'eliteFour'
      handicapMode: 'auto', // 'off' | 'auto' | 'kidAid' | 'dadAid'
      allowCustomMoves: true,
      visualMode: 'animated', // 'animated' (Showdown 3D GIF) | 'artwork' (HD Official Art)
      playerBackView: false,  // false = Front Animated Mirror | true = Handheld Back Animated
      remotePagesUrl: '',     // Optional GitHub Pages URL for 4G/5G zero-install QR
      fairMode: false,        // true = Disable Lv.3+ Bond anime comeback triggers for pure competitive play
      kidEffHint: true,       // true = Show kid-friendly type effectiveness badges (🔥 2× 絕佳 / ⚠️ 0.5× 微弱 / ❌ 無效)
      studyChargeEnabled: false, // v5.0 Mode 6: Knowledge Charge Switch for battles & AR
      weather: 'clear'
    },
    scores: {
      1: 0,
      2: 0,
      streak: { 1: 0, 2: 0 },
      bestStreak: { 1: 0, 2: 0 },
      totalMatches: 0,
      aiWins: 0,
      bondTriggers: 0,
      legendaryWins: 0,
      aceCounts: { 1: {}, 2: {} }
    },
    teams: {
      dad: [],
      kid: []
    },
    activeSquads: {
      1: ['charizard', 'blastoise', 'dragonite'],
      2: ['pikachu', 'greninja', 'lucario']
    },
    badges: [],
    shinyCards: ['shiny_pikachu'], // Starter welcome Shiny card so kids can try Shiny sparkle immediately!
    dailyGym: {
      dateKey: '',
      clearedStages: [], // [1, 2, 3]
      rewardClaimed: false,
      dailyBadges: []
    },
    customMoves: [],
    heldItems: {
      // Starter equipped items for instant parent-kid fun (keyed by dexId)
      '6': 'life_orb',      // 噴火龍 🔮 生命寶珠
      '25': 'focus_sash',   // 皮卡丘 🎗️ 氣勢披帶
      '9': 'leftovers',     // 水箭龜 🍎 吃剩的東西
      '658': 'choice_scarf' // 甲賀忍蛙 🧣 講究圍巾
    },
    bonds: {
      '25': { xp: 70, lastInteract: 0 }, // 皮卡丘預設 Lv.3 信賴戰友，親子可直接感受熱血羈絆彩蛋
      '6': { xp: 35, lastInteract: 0 }
    },
    bondBerries: 6,
    raidClears: 0,
    battleTower: {
      bestFloor: 0,
      bestSquad: [],
      activeRun: null
    },
    // v5.0 Economy, Rewards Vault & 6 Playground Modes
    gymCoins: 250,
    rewardsVault: null,
    tcgCards: {},
    tcgFreePackDate: '',
    arCaptured: [],
    campRoster: ['pikachu', 'charizard', 'greninja', 'eevee'],
    studyBank: null,
    studyStats: { answered: 0, correct: 0 }
  };
}

export function loadSaveData() {
  const defaults = getDefaultSaveData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return mergeSaveData(defaults, parsed);
    }
    // Migrate legacy v1 prototype keys seamlessly if present
    const legacyScores = JSON.parse(localStorage.getItem('pkmn_parent_kid_scores') || 'null');
    const legacyTeams = JSON.parse(localStorage.getItem('pkmn_parent_kid_teams_v1') || 'null');
    if (legacyScores && typeof legacyScores[1] === 'number') {
      defaults.scores[1] = legacyScores[1];
      defaults.scores[2] = legacyScores[2] || 0;
    }
    if (legacyTeams) {
      if (Array.isArray(legacyTeams.dad)) defaults.teams.dad = legacyTeams.dad;
      if (Array.isArray(legacyTeams.kid)) defaults.teams.kid = legacyTeams.kid;
    }
  } catch (e) {
    console.warn('[PokeArena] Failed to read save data:', e);
  }
  return defaults;
}

export function mergeSaveData(base, incoming) {
  if (!incoming || typeof incoming !== 'object') return base;
  return {
    ...base,
    ...incoming,
    schemaVersion: SAVE_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    updatedAt: new Date().toISOString(),
    settings: { ...base.settings, ...(incoming.settings || {}) },
    scores: {
      ...base.scores,
      ...(incoming.scores || {}),
      streak: { ...base.scores.streak, ...((incoming.scores && incoming.scores.streak) || {}) },
      bestStreak: { ...base.scores.bestStreak, ...((incoming.scores && incoming.scores.bestStreak) || {}) },
      aceCounts: {
        1: { ...(base.scores.aceCounts?.[1] || {}), ...(incoming.scores?.aceCounts?.[1] || {}) },
        2: { ...(base.scores.aceCounts?.[2] || {}), ...(incoming.scores?.aceCounts?.[2] || {}) }
      }
    },
    teams: {
      dad: Array.isArray(incoming.teams?.dad) ? incoming.teams.dad : base.teams.dad,
      kid: Array.isArray(incoming.teams?.kid) ? incoming.teams.kid : base.teams.kid
    },
    activeSquads: {
      1: Array.isArray(incoming.activeSquads?.[1]) ? incoming.activeSquads[1] : base.activeSquads[1],
      2: Array.isArray(incoming.activeSquads?.[2]) ? incoming.activeSquads[2] : base.activeSquads[2]
    },
    badges: Array.isArray(incoming.badges) ? incoming.badges : base.badges,
    shinyCards: Array.isArray(incoming.shinyCards) ? incoming.shinyCards : base.shinyCards,
    dailyGym: {
      ...base.dailyGym,
      ...(incoming.dailyGym || {}),
      clearedStages: Array.isArray(incoming.dailyGym?.clearedStages) ? incoming.dailyGym.clearedStages : base.dailyGym.clearedStages,
      dailyBadges: Array.isArray(incoming.dailyGym?.dailyBadges) ? incoming.dailyGym.dailyBadges : base.dailyGym.dailyBadges
    },
    customMoves: Array.isArray(incoming.customMoves) ? incoming.customMoves : base.customMoves,
    heldItems: { ...(base.heldItems || {}), ...(incoming.heldItems || {}) },
    bonds: { ...(base.bonds || {}), ...(incoming.bonds || {}) },
    bondBerries: typeof incoming.bondBerries === 'number' ? incoming.bondBerries : base.bondBerries,
    raidClears: typeof incoming.raidClears === 'number' ? incoming.raidClears : base.raidClears,
    battleTower: incoming.battleTower
      ? { ...base.battleTower, ...incoming.battleTower }
      : base.battleTower,
    gymCoins: typeof incoming.gymCoins === 'number' ? incoming.gymCoins : base.gymCoins,
    rewardsVault: incoming.rewardsVault || base.rewardsVault,
    tcgCards: incoming.tcgCards && typeof incoming.tcgCards === 'object' ? incoming.tcgCards : base.tcgCards,
    tcgFreePackDate: incoming.tcgFreePackDate || base.tcgFreePackDate,
    arCaptured: Array.isArray(incoming.arCaptured) ? incoming.arCaptured : base.arCaptured,
    campRoster: Array.isArray(incoming.campRoster) && incoming.campRoster.length ? incoming.campRoster : base.campRoster,
    studyBank: Array.isArray(incoming.studyBank) ? incoming.studyBank : base.studyBank,
    studyStats: incoming.studyStats ? { ...base.studyStats, ...incoming.studyStats } : base.studyStats
  };
}

export function persistSaveData(data) {
  const payload = {
    ...data,
    schemaVersion: SAVE_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    updatedAt: new Date().toISOString()
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch (e) {
    console.warn('[PokeArena] Failed to persist save data:', e);
  }
  return payload;
}

export function exportSaveJson(data) {
  const json = JSON.stringify(persistSaveData(data), null, 2);
  if (window.PokeArenaNative && typeof window.PokeArenaNative.exportSaveJson === 'function') {
    window.PokeArenaNative.exportSaveJson(json);
    return true;
  }
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PokeArena-v${APP_VERSION}-backup.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

export function triggerHaptic(kind = 'tap') {
  if (window.PokeArenaNative && typeof window.PokeArenaNative.haptic === 'function') {
    try {
      window.PokeArenaNative.haptic(kind);
      return;
    } catch (e) {}
  }
  if (navigator.vibrate) {
    const patterns = {
      tap: 12,
      hit: 28,
      crit: [30, 25, 45],
      ult: [45, 30, 75],
      evolve: [30, 40, 30, 40, 90]
    };
    try {
      navigator.vibrate(patterns[kind] || 15);
    } catch (e) {}
  }
}

export function isAndroidNative() {
  return Boolean(window.PokeArenaNative);
}
