/**
 * PokeArena 寶可夢親子對戰 v2.0 — Stage 2 Main Application Controller
 * Features:
 * - 6 Dynamic 60fps Canvas Arenas & 4-Device Responsive Layout (Galaxy Z Fold 7 optimized)
 * - Persistent IndexedDB Full-Generation PokéAPI Cache (1,025+ Pokémon + All Forms + Real Base Stats)
 * - 5 Distinct Battle Archetypes (速攻連擊 / 重裝坦克 / 異常控場 / 傳說爆發 / 成長進化)
 * - Move Cooldowns, Multi-Hit Combos, Reflect Shields, Escalating Toxic, Leech Seed
 * - 3v3 Entry Abilities, 3v3 Team Cost Points (Max 10) & Parent-Kid Handicap Balance Modes
 * - 3-Tier AI Difficulty (普通訓練家 / 道館館主 / 四天王) + One-Click Dad/Kid Saved Team Loader
 */

import {
  APP_VERSION,
  loadSaveData,
  persistSaveData,
  mergeSaveData,
  exportSaveJson,
  triggerHaptic
} from './storage.js';
import { ARENA_SCENES, BattleSceneEngine } from './scenes.js';
import { BattleVfxEngine } from './vfx.js';
import {
  BGM_TRACKS,
  audioSettings,
  playSound,
  startBgm,
  stopBgm,
  updateBgmContext,
  getBgmRuntimeStatus,
  speakText
} from './audio.js';
import { readDexCache, writeDexCache, readPkmnMovesCache, writePkmnMovesCache } from './dexCache.js';
import { scorePokemonMatch } from './fuzzySearch.js';
import { fetchPokemonEncyclopedia, renderEncyclopediaAndEvoHtml } from './pokemonEncyclopedia.js';
import { createSuperEncyclopediaController } from './superEncyclopediaModal.js';
import {
  ARCHETYPES,
  HANDICAP_MODES,
  AI_LEVELS,
  SQUAD_COST_CAP,
  resolveArchetype,
  resolvePokemonCost,
  resolveEntryAbility,
  applyEntryAbility,
  decorateArchetypeMoves,
  getHandicapModifiers,
  getSquadTotalCost
} from './battleEngine.js';
import {
  GYM_BADGES,
  evaluateUnlockedBadges,
  getAcePokemon,
  getTypeChartAnalysis
} from './hallOfFame.js';
import { createDuelController } from './duelController.js';
import { createGymAlbumController } from './gymAlbumController.js';
import { createWorkshopController } from './customMoveWorkshop.js';
import { createCoopRaidController } from './coopRaidController.js';
import { createBattleTowerController } from './battleTowerController.js';
import { createMatchRecapController } from './matchRecapController.js';
import { createGistSyncController } from './gistSync.js';
import { playPokemonCry } from './pokemonCry.js';
import {
  startOfflinePreload,
  cancelOfflineDownload,
  getOfflinePackStats,
  clearOfflinePack,
  isOfflineDownloadRunning
} from './offlinePack.js';
import {
  createRewardsVaultController,
  awardGymCoins,
  updateCoinHudBadges,
  ensureEconomyState
} from './rewardsVault.js';
import { createPlaygroundHubController } from './playgroundHub.js';
import {
  installSpriteFallbackHandler,
  renderBattleStageAvatarHtml,
  getBattleSpriteChain,
  startIdleSpriteHopper
} from './spriteEngine.js';
import {
  HELD_ITEMS,
  getHeldItem,
  getEquippedItemId,
  setEquippedItemId,
  initFighterHeldItem,
  tryTriggerLumBerry,
  isContactMove,
  getBondRecord,
  addBondXp,
  getBondBerries,
  adjustBondBerries,
  rollBondEndure,
  rollBondStatusCure,
  rollBondCritBonus,
  getKidMatchupIndicator
} from './itemsBondEngine.js';
import {
  ALL_18_TYPES,
  POKEMON_LIST,
  CURATED_ALL_FORMS_FALLBACK,
  FALLBACK_EVO_NEXT,
  FALLBACK_EVO_NAMES,
  FALLBACK_TYPE_MOVES,
  TRANSFORM_ART_MAP,
  OFFICIAL_TRANSFORM_FORMS,
  getTypeMeta,
  getEffectiveness,
  normalizeSpokenQuery,
  renderPokemonImgHtml,
  pickZhName,
  classifyPokemonForm
} from './data.js';

installSpriteFallbackHandler();

// ==================== STATE INITIALIZATION ====================
const saveData = loadSaveData();
const DYNAMIC_FIGHTERS = {};
let sceneEngine = null;
let vfxEngine = null;
let duelCtrl = null;
let superEncycCtrl = null;
let gymCtrl = null;
let workshopCtrl = null;
let raidCtrl = null;
let towerCtrl = null;
let recapCtrl = null;
let gistCtrl = null;
let rewardsCtrl = null;
let playgroundCtrl = null;
let aiTimer = null;
let toastTimer = null;
let voiceTarget = null;

function getPokemon(id) {
  return DYNAMIC_FIGHTERS[id] || POKEMON_LIST.find((p) => p.id === id) || POKEMON_LIST[0];
}

function createFighterState(pokemonId) {
  const base = getPokemon(pokemonId);
  const f = {
    id: base.id,
    initialId: base.id,
    hp: base.maxHp,
    maxHp: base.maxHp,
    sp: 50,
    status: null, // { type: 'burn'|'paralyze'|'freeze'|'toxic'|'sleep', turns: N, stage: 1 }
    leechSeedTurns: 0,
    shield: false,
    reflectShield: false,
    atkBoost: 1.0,
    atkDebuffTurns: 0,
    transformForm: null,
    overrideDexId: null,
    permAtkMult: 1.0,
    evoStacks: 0,
    isShiny: false,
    heldItemId: undefined,
    heldItemConsumed: false,
    lastMoveIndex: null,
    scarfStreak: 0,
    bondEndureUsed: false,
    cooldowns: {}
  };
  initFighterHeldItem(f, saveData, base);
  return f;
}

const resolvedAiLevel = saveData.settings.aiLevel || (saveData.settings.aiMode ? 'gymLeader' : 'off');

const state = {
  activeTab: 'battle',
  theme: saveData.settings.theme || 'dark',
  sceneId: saveData.settings.sceneId || 'stadium',
  soundOn: saveData.settings.soundOn !== false,
  bgmOn: Boolean(saveData.settings.bgmOn),
  bgmTrack: saveData.settings.bgmTrack || 'auto',
  bgmVolume: typeof saveData.settings.bgmVolume === 'number' ? saveData.settings.bgmVolume : 0.45,
  sfxVolume: typeof saveData.settings.sfxVolume === 'number' ? saveData.settings.sfxVolume : 0.85,
  announcerOn: saveData.settings.announcerOn !== false,
  freeUltMode: Boolean(saveData.settings.freeUltMode),
  firstPlayer: saveData.settings.firstPlayer || 1,
  battleMode: saveData.settings.battleMode || '1v1',
  aiLevel: resolvedAiLevel, // 'off' | 'trainer' | 'gymLeader' | 'eliteFour'
  handicapMode: saveData.settings.handicapMode || 'auto', // 'off' | 'auto' | 'kidAid' | 'dadAid'
  allowCustomMoves: saveData.settings.allowCustomMoves !== false,
  visualMode: saveData.settings.visualMode || 'animated', // 'animated' | 'artwork'
  playerBackView: Boolean(saveData.settings.playerBackView),
  remotePagesUrl: saveData.settings.remotePagesUrl || '',
  fairMode: Boolean(saveData.settings.fairMode),
  kidEffHint: saveData.settings.kidEffHint !== false,
  heldItemTarget: null, // { mode: 'battle'|'dex', playerNum?: 1|2, dexId: number, name: string }
  weather: saveData.settings.weather || 'clear',
  turn: 1,
  bigArena: false,
  isAnimating: false,
  gameOver: false,
  scores: {
    1: saveData.scores[1] || 0,
    2: saveData.scores[2] || 0,
    streak: { 1: saveData.scores.streak?.[1] || 0, 2: saveData.scores.streak?.[2] || 0 },
    bestStreak: { 1: saveData.scores.bestStreak?.[1] || 0, 2: saveData.scores.bestStreak?.[2] || 0 },
    totalMatches: saveData.scores.totalMatches || 0,
    aiWins: saveData.scores.aiWins || 0,
    bondTriggers: saveData.scores.bondTriggers || 0,
    legendaryWins: saveData.scores.legendaryWins || 0,
    aceCounts: {
      1: { ...(saveData.scores.aceCounts?.[1] || {}) },
      2: { ...(saveData.scores.aceCounts?.[2] || {}) }
    }
  },
  unlockedBadges: Array.isArray(saveData.badges) ? saveData.badges.slice() : [],
  transformUsed: { 1: false, 2: false },
  items: {
    1: { potion: 1, healAll: 1, energy: 1 },
    2: { potion: 1, healAll: 1, energy: 1 }
  },
  squads: {
    1: (saveData.activeSquads[1] || ['charizard', 'blastoise', 'dragonite']).map(createFighterState),
    2: (saveData.activeSquads[2] || ['pikachu', 'greninja', 'lucario']).map(createFighterState)
  },
  activeSlot: { 1: 0, 2: 0 },
  fighters: { 1: null, 2: null },
  dadTeam: saveData.teams.dad || [],
  kidTeam: saveData.teams.kid || [],
  dexAllEntries: CURATED_ALL_FORMS_FALLBACK.map((e) => ({
    ...e,
    archetype: resolveArchetype(e),
    cost: resolvePokemonCost(e, resolveArchetype(e))
  })),
  evoNextMap: {},
  dexSynced: false,
  dexSyncing: false,
  dexFormFilter: 'all',
  dexExpandForms: true,
  dexFilter: 'all',
  dexSearch: '',
  dexPageLimit: 36,
  selectedDexId: 6,
  teraPreviewMap: {},
  pickerTarget: 1,
  pickerSlotIndex: null,
  pickerFilter: 'all',
  pickerArchetype: 'all',
  pickerSearch: '',
  pickerLimit: 36,
  moveLookupMode: 'byPkmn', // 'byPkmn' | 'byType'
  moveLookupPkmnId: null,
  moveLookupPkmnName: '',
  moveLookupSubTab: 'battle6', // 'battle6' | 'allApi' | 'ultOnly'
  pkmnMovesCache: {},
  typeAllSelected: 'grass',
  typeAllKind: 'all',
  typeAllSearch: '',
  typeAllCache: {},
  typeChartSelected: 'fire',
  classifyMode: 'dad',
  classifySearch: '',
  logOpen: false,
  logs: []
};

state.fighters[1] = state.squads[1][0];
state.fighters[2] = state.squads[2][0];
audioSettings.soundOn = state.soundOn;
audioSettings.bgmOn = state.bgmOn;
audioSettings.bgmTrack = state.bgmTrack;
audioSettings.bgmVolume = state.bgmVolume;
audioSettings.sfxVolume = state.sfxVolume;

function isAiActive() {
  return state.aiLevel !== 'off';
}

function syncSave() {
  saveData.settings = {
    ...saveData.settings,
    theme: state.theme,
    sceneId: state.sceneId,
    soundOn: state.soundOn,
    bgmOn: state.bgmOn,
    bgmTrack: state.bgmTrack,
    bgmVolume: state.bgmVolume,
    sfxVolume: state.sfxVolume,
    announcerOn: state.announcerOn,
    freeUltMode: state.freeUltMode,
    firstPlayer: state.firstPlayer,
    battleMode: state.battleMode,
    aiMode: isAiActive(),
    aiLevel: state.aiLevel,
    handicapMode: state.handicapMode,
    allowCustomMoves: state.allowCustomMoves,
    visualMode: state.visualMode,
    playerBackView: state.playerBackView,
    remotePagesUrl: state.remotePagesUrl,
    fairMode: state.fairMode,
    kidEffHint: state.kidEffHint,
    weather: state.weather
  };
  saveData.scores = { ...state.scores };
  saveData.badges = state.unlockedBadges.slice();
  saveData.teams = { dad: state.dadTeam, kid: state.kidTeam };
  saveData.activeSquads = {
    1: state.squads[1].map((f) => f.initialId || f.id),
    2: state.squads[2].map((f) => f.initialId || f.id)
  };
  persistSaveData(saveData);
}

function recordAceUsage(playerNum, pkmn) {
  if (!pkmn || !pkmn.dexId) return;
  const map = state.scores.aceCounts[playerNum] || (state.scores.aceCounts[playerNum] = {});
  const key = String(pkmn.speciesId || pkmn.dexId);
  if (!map[key]) {
    map[key] = { dexId: pkmn.dexId, name: pkmn.name, type: pkmn.type, uses: 0 };
  }
  map[key].uses += 1;
}

function checkAndAwardBadges() {
  const { allBadges, newlyUnlocked } = evaluateUnlockedBadges(state.scores, state.unlockedBadges);
  state.unlockedBadges = allBadges;
  if (newlyUnlocked.length > 0) {
    const first = newlyUnlocked[0];
    setTimeout(() => {
      showToast(`🎖️ 解鎖新徽章：${first.icon} ${first.name}！`);
      if (state.announcerOn) speakText(`恭喜解鎖新道館徽章，${first.name}！`);
    }, 900);
  }
  syncSave();
}

function showToast(msg) {
  const el = document.getElementById('toast');
  const txt = document.getElementById('toastText');
  if (!el || !txt) return;
  txt.textContent = msg;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2300);
}

// ==================== THEME & DEVICE ADAPTIVE HOOKS ====================
function applyTheme(themePref) {
  state.theme = themePref;
  const resolved =
    themePref === 'system'
      ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      : themePref;
  document.documentElement.setAttribute('data-theme', resolved);
  const btn = document.getElementById('btnThemeToggle');
  if (btn) {
    btn.textContent = themePref === 'dark' ? '🌙' : (themePref === 'light' ? '☀️' : '🖥️');
    btn.title = `目前主題：${themePref === 'dark' ? '深色' : (themePref === 'light' ? '淺色' : '跟隨系統')}（點擊切換）`;
  }
  if (window.PokeArenaNative && typeof window.PokeArenaNative.onThemeChanged === 'function') {
    try { window.PokeArenaNative.onThemeChanged(resolved); } catch (e) {}
  }
  syncSave();
}

function updateDeviceModeSubtitle() {
  const sub = document.getElementById('deviceModeSub');
  if (!sub) return;
  const w = window.innerWidth;
  const foldState = document.body.dataset.foldState;
  if (foldState === 'unfolded') {
    sub.textContent = 'Galaxy Z Fold 展開寬屏劇院 · 5 大戰鬥流派引擎';
  } else if (w >= 1120) {
    sub.textContent = '桌面多欄競技工作區 · 5 大流派＋鍵盤 1–6 出招';
  } else if (w >= 680) {
    sub.textContent = '摺機展開 / 平板寬屏模式 · 雙欄圖鑑與橫排技能';
  } else {
    sub.textContent = '爸爸 vs 仔仔 · 5 大戰鬥流派一屏舞台';
  }
}

window.onFoldStateChanged = function (foldState) {
  document.body.dataset.foldState = foldState || 'normal';
  updateDeviceModeSubtitle();
};

window.onNativeVoiceResult = function (spokenText) {
  if (!spokenText) return;
  const input = document.getElementById('voiceManualInput');
  if (input) input.value = spokenText;
  handleVoiceQuery(spokenText);
};

window.onNativeImportSaveJson = function (rawJson) {
  importSaveFromText(rawJson);
};

// ==================== SCENE SELECTOR ====================
function selectArenaScene(sceneId, silent = false) {
  const info = ARENA_SCENES.find((s) => s.id === sceneId) || ARENA_SCENES[0];
  state.sceneId = info.id;
  if (sceneEngine) sceneEngine.setScene(info.id);
  const iconEl = document.getElementById('currentSceneIcon');
  const nameEl = document.getElementById('currentSceneName');
  if (iconEl) iconEl.textContent = info.icon;
  if (nameEl) nameEl.textContent = info.shortName;
  renderScenePickers();
  syncSave();
  if (!silent) {
    playSound('click');
    triggerHaptic('tap');
    showToast(`🎭 已切換對戰場景：${info.icon} ${info.name}`);
  }
}

function renderScenePickers() {
  const targets = [
    document.getElementById('modalSceneGrid'),
    document.getElementById('desktopSceneGrid')
  ].filter(Boolean);

  targets.forEach((container) => {
    container.innerHTML = '';
    ARENA_SCENES.forEach((scene) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `scene-card-btn ${state.sceneId === scene.id ? 'is-selected' : ''}`;
      btn.style.background = scene.previewGrad;
      btn.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
          <span style="font-size:20px;">${scene.icon}</span>
          ${state.sceneId === scene.id ? '<span style="font-size:10px;font-weight:900;background:#facc15;color:#090d1a;padding:2px 6px;border-radius:999px;">使用中</span>' : ''}
        </div>
        <div style="font-size:12.5px;font-weight:900;">${scene.name}</div>
        <div style="font-size:10px;opacity:0.86;margin-top:2px;">${scene.subtitle}</div>
      `;
      btn.addEventListener('click', () => {
        selectArenaScene(scene.id);
        document.getElementById('sceneModal').classList.add('hidden');
      });
      container.appendChild(btn);
    });
  });
}

// ==================== DYNAMIC POKEMON FIGHTER BUILDER (STAGE 2 ARCHETYPE-POWERED) ====================
function ensureBattleFighterFromDex(entry) {
  const preset = POKEMON_LIST.find((p) => p.dexId === entry.id);
  if (preset) return preset.id;

  const dynId = 'dyn_' + entry.id;
  if (!DYNAMIC_FIGHTERS[dynId]) {
    const mainType = (entry.types && entry.types[0]) || 'normal';
    const tMeta = getTypeMeta(mainType);
    const hasEvo = Boolean(
      (state.evoNextMap && state.evoNextMap[entry.speciesId || entry.id]?.length) ||
      FALLBACK_EVO_NEXT[entry.speciesId || entry.id]?.length
    );
    const enriched = { ...entry, canEvolve: hasEvo };
    const archetypeId = entry.archetype || resolveArchetype(enriched);
    const arch = ARCHETYPES[archetypeId] || ARCHETYPES.speedster;
    const cost = entry.cost || resolvePokemonCost(enriched, archetypeId);

    // Derive authentic HP from real Base Stats when available
    let baseHp = 240;
    if (entry.stats && entry.stats.hp) {
      baseHp = Math.round(165 + entry.stats.hp * 1.15);
    } else if (['mega', 'gmax', 'tera'].includes(entry.formCategory)) {
      baseHp = 290;
    } else if (entry.formCategory === 'stage2') {
      baseHp = 265;
    } else if (entry.formCategory === 'stage1') {
      baseHp = 240;
    } else {
      baseHp = 215;
    }
    const maxHp = Math.round(baseHp * arch.hpMult);

    const pool = FALLBACK_TYPE_MOVES[mainType] || FALLBACK_TYPE_MOVES.normal;
    const normals = pool.filter((m) => m.kind === 'normal').slice(0, 4);
    const ults = pool.filter((m) => m.kind === 'ult').slice(0, 2);

    const rawMoves = [
      { name: normals[0]?.name || `${tMeta.name}之擊`, dmg: 26, kind: 'normal', spGain: 30, desc: normals[0]?.desc || `快速${tMeta.name}系攻擊` },
      { name: normals[1]?.name || `${tMeta.name}光波`, dmg: 36, kind: 'normal', spGain: 26, desc: normals[1]?.desc || `${tMeta.name}系衝擊波` },
      { name: normals[2]?.name || `${tMeta.name}突襲`, dmg: 44, kind: 'normal', spGain: 24, desc: normals[2]?.desc || `強力${tMeta.name}系突襲` },
      { name: normals[3]?.name || `${tMeta.name}強攻`, dmg: 50, kind: 'normal', spGain: 22, desc: normals[3]?.desc || `高威力${tMeta.name}系招式` },
      { name: ults[0]?.name || `超級${tMeta.name}爆破`, dmg: 88, kind: 'ult', spCost: arch.ultCost1, desc: ults[0]?.desc || `強力${tMeta.name}系絕招！` },
      { name: ults[1]?.name || `終極${tMeta.name}滅世`, dmg: 116, kind: 'ult', spCost: arch.ultCost2, desc: ults[1]?.desc || `終極大絕招！` }
    ];

    const pkmnObj = {
      id: dynId,
      dexId: entry.id,
      speciesId: entry.speciesId || entry.id,
      name: entry.displayName || entry.name,
      en: entry.en || '',
      type: mainType,
      types: entry.types || [mainType],
      stats: entry.stats || null,
      isLegendary: Boolean(entry.isLegendary || entry.isMythical),
      archetype: archetypeId,
      cost,
      maxHp,
      moves: decorateArchetypeMoves(rawMoves, archetypeId, mainType)
    };
    pkmnObj.ability = resolveEntryAbility(pkmnObj);
    DYNAMIC_FIGHTERS[dynId] = pkmnObj;
  }
  return dynId;
}

function syncActiveFighters() {
  if (state.battleMode === '3v3') {
    state.fighters[1] = state.squads[1][state.activeSlot[1]] || state.squads[1][0];
    state.fighters[2] = state.squads[2][state.activeSlot[2]] || state.squads[2][0];
  }
}

function triggerEntryAbilityUI(playerNum) {
  const res = applyEntryAbility(playerNum, state, getPokemon);
  if (!res) return;
  if (res.weatherChanged) {
    state.weather = res.weatherChanged;
    renderWeatherFx();
  }
  document.getElementById('lastActionBanner').textContent = res.message;
  state.logs.unshift(res.message);
  if (state.logs.length > 35) state.logs.pop();
}

function assignFighterToPlayer(playerNum, fighterId, slotIdx = null, triggerAbility = true) {
  const newF = createFighterState(fighterId);
  if (state.battleMode === '3v3') {
    const idx = typeof slotIdx === 'number' ? slotIdx : state.activeSlot[playerNum];
    state.squads[playerNum][idx] = newF;
    state.activeSlot[playerNum] = idx;
    syncActiveFighters();
  } else {
    state.fighters[playerNum] = newF;
    state.squads[playerNum][0] = newF;
  }
  state.gameOver = false;
  state.isAnimating = false;
  if (triggerAbility) triggerEntryAbilityUI(playerNum);
  syncSave();
}

function loadSavedTeamIntoBattle(playerNum) {
  const team = playerNum === 1 ? state.dadTeam : state.kidTeam;
  const label = playerNum === 1 ? '爸爸隊' : '仔仔隊';
  if (!team || !team.length) {
    showToast(`${label}暫時未有收藏精靈，去「隊伍分類」加幾隻先啦！`);
    return false;
  }
  const picks = team.slice(0, 3);
  if (picks.length >= 2 && state.battleMode === '1v1') {
    setBattleMode('3v3', true);
  }
  picks.forEach((item, idx) => {
    const dexEntry = state.dexAllEntries.find((e) => e.id === item.id) || {
      id: item.id,
      speciesId: item.id,
      name: item.name,
      displayName: item.name,
      types: item.types || ['normal'],
      formCategory: 'stage2'
    };
    const fId = ensureBattleFighterFromDex(dexEntry);
    state.squads[playerNum][idx] = createFighterState(fId);
  });
  state.activeSlot[playerNum] = 0;
  state.fighters[playerNum] = state.squads[playerNum][0];
  triggerEntryAbilityUI(playerNum);
  syncSave();
  showToast(`⚡ 已一鍵載入${label}（${picks.map((x) => x.name).join('、')}）出戰！`);
  switchTab('battle');
  return true;
}

// ==================== WEATHER ====================
const WEATHER_INFO = {
  clear: { label: '🌤️ 正常', desc: '天氣晴朗，無屬性加成' },
  sun:   { label: '☀️ 烈日', desc: '烈日當空：火系威力 +25%！水系 -15%' },
  rain:  { label: '🌧️ 大雨', desc: '傾盆大雨：水系威力 +25%！火系 -15%' },
  storm: { label: '⛈️ 雷暴', desc: '雷電交加：電系威力 +25%！' },
  hail:  { label: '❄️ 冰雹', desc: '暴雪冰雹：冰系威力 +25%！' }
};

function getWeatherMult(moveType) {
  if (state.weather === 'sun') return moveType === 'fire' ? 1.25 : (moveType === 'water' ? 0.85 : 1.0);
  if (state.weather === 'rain') return moveType === 'water' ? 1.25 : (moveType === 'fire' ? 0.85 : 1.0);
  if (state.weather === 'storm') return moveType === 'electric' ? 1.25 : 1.0;
  if (state.weather === 'hail') return moveType === 'ice' ? 1.25 : 1.0;
  return 1.0;
}

function renderWeatherFx() {
  const layer = document.getElementById('arenaWeatherLayer');
  const btn = document.getElementById('btnWeatherCycle');
  if (!layer || !btn) return;
  const info = WEATHER_INFO[state.weather] || WEATHER_INFO.clear;
  btn.textContent = info.label;
  layer.innerHTML = '';

  if (state.weather === 'rain' || state.weather === 'storm') {
    let html = '';
    for (let i = 0; i < 16; i++) {
      html += `<div class="weather-rain-drop" style="left:${Math.round((i * 6.3) % 100)}%;top:-12px;animation-delay:${((i * 0.14) % 0.9).toFixed(2)}s"></div>`;
    }
    layer.innerHTML = html;
  } else if (state.weather === 'hail') {
    let html = '';
    for (let i = 0; i < 14; i++) {
      html += `<div class="weather-snow-flake" style="left:${Math.round((i * 7.4) % 100)}%;top:-12px;animation-delay:${((i * 0.25) % 2.1).toFixed(2)}s">❄</div>`;
    }
    layer.innerHTML = html;
  }
}

// ==================== BATTLE RENDERING ====================
function renderAvatar(pkmn, fighterState, slotNum = 1) {
  const activeTypeKey = (fighterState?.overrideTypes && fighterState.overrideTypes[0]) || pkmn.type;
  const t = getTypeMeta(activeTypeKey);
  const mySide = duelCtrl?.isDuelActive() && !duelCtrl?.isSpectator()
    ? duelCtrl.getMyPlayerNum()
    : 1;
  return renderBattleStageAvatarHtml(pkmn, fighterState, {
    visualMode: state.visualMode,
    isPlayerSide: slotNum === mySide,
    playerBackView: state.playerBackView,
    typeGrad: t.grad,
    typeIcon: t.icon
  });
}

function updateFighterCard(num, f, pkmn, t) {
  const arch = ARCHETYPES[pkmn.archetype] || ARCHETYPES.speedster;
  const ab = pkmn.ability || resolveEntryAbility(pkmn);
  const displayTypes = (f.overrideTypes && f.overrideTypes.length) ? f.overrideTypes : (pkmn.types || [pkmn.type]);
  const primaryTypeMeta = getTypeMeta(displayTypes[0] || pkmn.type);

  document.getElementById(`avatarP${num}`).innerHTML = renderAvatar(pkmn, f, num);
  document.getElementById(`nameP${num}`).textContent = f.overrideName || pkmn.name;
  const badge = document.getElementById(`typeBadgeP${num}`);
  badge.style.background = primaryTypeMeta.grad;
  badge.textContent = displayTypes.map((tk) => `${getTypeMeta(tk).icon} ${getTypeMeta(tk).name}`).join(' / ');

  // Stage 2 Archetype + Cost + Entry Ability Meta Row
  const archRow = document.getElementById(`archetypeRowP${num}`);
  if (archRow) {
    archRow.innerHTML = `
      <span class="archetype-pill-sm" style="background:${arch.bg};color:${arch.color};border-color:${arch.border};">${arch.icon} ${arch.short}</span>
      <span class="cost-pill">C${pkmn.cost || 3}</span>
      <span class="ability-pill" title="${ab.desc}">${ab.icon}${ab.name}</span>
    `;
  }

  const stBox = document.getElementById(`statusBadgesP${num}`);
  const pills = [];
  if (f.status) {
    const map = {
      burn: `🔥灼傷(${f.status.turns})`,
      paralyze: `⚡麻痺(${f.status.turns})`,
      freeze: `❄️冰凍`,
      toxic: `☠️劇毒Lv${f.status.stage || 1}(${f.status.turns})`,
      sleep: `💤睡眠`
    };
    pills.push(`<span class="type-chip" style="background:rgba(15,23,42,0.88);font-size:9.5px;">${map[f.status.type] || ''}</span>`);
  }
  if (f.leechSeedTurns > 0) pills.push(`<span class="type-chip" style="background:rgba(16,185,129,0.55);font-size:9.5px;">🌱寄生(${f.leechSeedTurns})</span>`);
  if (f.reflectShield) pills.push(`<span class="type-chip" style="background:rgba(59,130,246,0.65);font-size:9.5px;">🛡️反傷盾</span>`);
  else if (f.shield) pills.push(`<span class="type-chip" style="background:rgba(14,165,233,0.45);font-size:9.5px;">🛡️護盾</span>`);
  if (f.atkDebuffTurns > 0) pills.push(`<span class="type-chip" style="background:rgba(244,63,94,0.55);font-size:9.5px;">😤威嚇(${f.atkDebuffTurns})</span>`);
  if (f.evoStacks > 0) pills.push(`<span class="type-chip" style="background:rgba(245,158,11,0.7);font-size:9.5px;">🔥逆轉×${f.evoStacks}</span>`);
  if (f.isShiny) pills.push(`<span class="type-chip" style="background:linear-gradient(135deg,#fde047,#f59e0b);color:#090d1a;font-size:9.5px;">✨異色Shiny</span>`);
  if (f.transformForm === 'mega') pills.push(`<span class="type-chip" style="background:rgba(217,70,239,0.68);font-size:9.5px;">🧬Mega</span>`);
  if (f.transformForm === 'gmax') pills.push(`<span class="type-chip" style="background:rgba(244,63,94,0.68);font-size:9.5px;">⚡超極巨</span>`);
  if (f.transformForm === 'tera') pills.push(`<span class="type-chip" style="background:rgba(6,182,212,0.68);font-size:9.5px;">💎太晶</span>`);
  if (f.atkBoost > 1) pills.push(`<span class="type-chip" style="background:rgba(245,158,11,0.55);font-size:9.5px;">⬆️攻+${Math.round((f.atkBoost - 1) * 100)}%</span>`);
  const bondRec = getBondRecord(saveData, pkmn.dexId);
  if (bondRec.level >= 2) {
    pills.push(`<span class="type-chip" style="background:rgba(236,72,153,0.45);border:1px solid rgba(244,114,182,0.55);font-size:9.5px;" title="親密度 Lv.${bondRec.level} ${bondRec.title}${state.fairMode ? '（公平模式停用彩蛋）' : ''}">${bondRec.hearts}親密Lv.${bondRec.level}</span>`);
  }
  stBox.innerHTML = pills.join('');

  // Update Held Item equip button on fighter card
  const itemBtn = document.getElementById(`btnHeldItemP${num}`);
  if (itemBtn) {
    const equipped = getHeldItem(f.heldItemId);
    if (equipped) {
      itemBtn.textContent = `${equipped.icon} ${equipped.name}`;
      itemBtn.className = `held-item-trigger-btn has-item ${f.heldItemConsumed ? 'is-used' : ''}`;
      itemBtn.title = `${equipped.name}：${equipped.desc}${f.heldItemConsumed ? '（本場已觸發）' : ''}`;
    } else {
      itemBtn.textContent = '🎒 道具';
      itemBtn.className = 'held-item-trigger-btn';
      itemBtn.title = '點擊裝備 8 款經典持有道具';
    }
  }

  const hpPct = Math.max(0, Math.round((f.hp / f.maxHp) * 100));
  const hpBar = document.getElementById(`hpBarP${num}`);
  const hpTrail = document.getElementById(`hpTrailP${num}`);
  hpBar.style.width = hpPct + '%';
  hpBar.className = `hp-fill ${hpPct > 50 ? '' : (hpPct > 25 ? 'hp-mid' : 'hp-low')}`;
  if (hpTrail) hpTrail.style.width = hpPct + '%';
  document.getElementById(`hpTextP${num}`).textContent = `${f.hp} / ${f.maxHp}`;

  const spMax = arch.spMax || 100;
  const spPct = state.freeUltMode ? 100 : Math.min(100, Math.max(0, Math.round((f.sp / spMax) * 100)));
  document.getElementById(`spBarP${num}`).style.width = spPct + '%';
  document.getElementById(`spTextP${num}`).textContent = state.freeUltMode ? 'MAX ∞' : `${f.sp} / ${spMax}`;

  // 3v3 Cost & Instant Bench Switching Strip
  const costRow = document.getElementById(`squadCostP${num}`);
  const strip = document.getElementById(`squadStripP${num}`);
  if (state.battleMode !== '3v3') {
    strip.classList.add('hidden');
    if (costRow) costRow.classList.add('hidden');
  } else {
    const totalCost = getSquadTotalCost(state.squads[num], getPokemon);
    const overCap = totalCost > SQUAD_COST_CAP;
    if (costRow) {
      costRow.classList.remove('hidden');
      costRow.className = `squad-cost-row ${overCap ? 'over-cap' : ''}`;
      costRow.innerHTML = `
        <span>🏆 隊伍 Cost</span>
        <span>${totalCost} / ${SQUAD_COST_CAP} ${overCap ? '⚠️超額(平衡生效)' : '✓ 平衡'}</span>
      `;
    }
    strip.classList.remove('hidden');
    strip.innerHTML = '';
    state.squads[num].forEach((member, slotIdx) => {
      const mp = getPokemon(member.id);
      const isCur = state.activeSlot[num] === slotIdx;
      const isKO = member.hp <= 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `squad-slot-btn ${isCur ? 'is-current' : ''} ${isKO ? 'is-ko' : ''}`;
      btn.innerHTML = `
        <div style="width:26px;height:26px;position:relative;">
          ${renderPokemonImgHtml(member.overrideDexId || mp.dexId, mp.name, 'w-full h-full', Boolean(member.isShiny))}
        </div>
        <span style="font-size:9px;font-weight:800;color:#e2e8f0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${mp.name}</span>
        <span style="font-size:8.5px;color:#fde047;font-weight:900;">C${mp.cost || 3} · ${Math.round((member.hp / member.maxHp) * 100)}%</span>
      `;
      btn.addEventListener('click', () => {
        if (state.isAnimating || state.gameOver) return;
        if (duelCtrl?.isDuelActive()) {
          if (num !== duelCtrl.getMyPlayerNum() || isCur || isKO) return;
          duelCtrl.commitBlindAction({ actionType: 'switch', slotIndex: slotIdx });
          return;
        }
        if (isCur || isKO) {
          openPicker(num, slotIdx);
        } else {
          // One-tap instant switch + trigger Entry Ability!
          playSound('click');
          triggerHaptic('tap');
          state.activeSlot[num] = slotIdx;
          syncActiveFighters();
          triggerEntryAbilityUI(num);
          if (state.fighters[num]?.isShiny) {
            playSound('shiny');
            vfxEngine?.playShinySparkle(num);
          }
          renderBattle();
        }
      });
      strip.appendChild(btn);
    });
  }
}

function getNextEvolutionTarget(pkmn) {
  const baseDex = pkmn && (pkmn.speciesId || pkmn.dexId);
  if (!baseDex || baseDex > 10000) return null;
  const nextIds = (state.evoNextMap && state.evoNextMap[baseDex]) || FALLBACK_EVO_NEXT[baseDex];
  if (!nextIds || !nextIds.length) return null;
  const nextId = nextIds[0];
  const dexMatch = state.dexAllEntries.find((e) => e.id === nextId);
  if (dexMatch) return dexMatch;
  const preset = POKEMON_LIST.find((p) => p.dexId === nextId);
  if (preset) return { id: preset.dexId, speciesId: preset.dexId, name: preset.name, displayName: preset.name, en: preset.en, types: preset.types || [preset.type], formCategory: 'stage2' };
  const fb = FALLBACK_EVO_NAMES[nextId];
  if (fb) return { id: nextId, speciesId: nextId, name: fb.name, displayName: fb.name, en: '', types: fb.types, formCategory: 'stage1' };
  return null;
}

function updateModeButtonsUI() {
  const aiMeta = AI_LEVELS.find((a) => a.id === state.aiLevel) || AI_LEVELS[0];
  const aiBtn = document.getElementById('btnAiMode');
  if (aiBtn) {
    aiBtn.textContent = aiMeta.label;
    aiBtn.classList.toggle('is-active', isAiActive());
  }
  const hMeta = HANDICAP_MODES.find((h) => h.id === state.handicapMode) || HANDICAP_MODES[0];
  const hBtn = document.getElementById('btnHandicapMode');
  if (hBtn) {
    hBtn.textContent = hMeta.label;
    hBtn.classList.toggle('is-active', state.handicapMode !== 'off');
  }
  document.getElementById('btnMode1v1').classList.toggle('is-active', state.battleMode === '1v1');
  document.getElementById('btnMode3v3').classList.toggle('is-active', state.battleMode === '3v3');
}

function getEffectiveMoves(pkmn) {
  const list = pkmn.moves.slice();
  const customMove = workshopCtrl?.getCustomMoveForPokemon(pkmn.id);
  if (customMove && list.length >= 6) {
    list[5] = customMove;
  }
  return list;
}

function renderBattle() {
  syncActiveFighters();
  updateModeButtonsUI();
  const f1 = state.fighters[1];
  const f2 = state.fighters[2];
  const p1 = getPokemon(f1.id);
  const p2 = getPokemon(f2.id);
  const t1 = getTypeMeta(p1.type);
  const t2 = getTypeMeta(p2.type);

  // Sync Dynamic BGM Track + Low-HP Crisis Speed-Up!
  const hasLegendary = p1.archetype === 'legendary' || p2.archetype === 'legendary';
  const lowHpCrisis = !state.gameOver && ((f1.hp > 0 && f1.hp / f1.maxHp <= 0.28) || (f2.hp > 0 && f2.hp / f2.maxHp <= 0.28));
  const bgmStatus = updateBgmContext({
    hasLegendary,
    is3v3: state.battleMode === '3v3',
    lowHpCrisis
  });
  const crisisBadge = document.getElementById('crisisBadge');
  if (crisisBadge) crisisBadge.classList.toggle('hidden', !bgmStatus.crisis);
  updateBgmRuntimeBadge();

  document.getElementById('scoreP1').textContent = state.scores[1];
  document.getElementById('scoreP2').textContent = state.scores[2];

  const turnDot = document.getElementById('turnDot');
  const turnText = document.getElementById('turnBannerText');
  const aiMeta = AI_LEVELS.find((a) => a.id === state.aiLevel) || AI_LEVELS[0];
  if (state.gameOver) {
    turnDot.className = 'turn-pulse-dot';
    turnText.textContent = '對戰結束！撳「🔁 重打」即刻再戰！';
  } else if (state.turn === 1) {
    turnDot.className = 'turn-pulse-dot';
    turnText.textContent = `輪到 爸爸 (P1) · ${p1.name} 出招！`;
  } else {
    turnDot.className = 'turn-pulse-dot is-p2';
    turnText.textContent = isAiActive()
      ? `${aiMeta.label} AI · ${p2.name} 戰術思考中...`
      : `輪到 仔仔 (P2) · ${p2.name} 出招！`;
  }

  // Desktop Matchup & Archetype Radar
  const eff12 = getEffectiveness(p1.type, p2.types || p2.type);
  const eff21 = getEffectiveness(p2.type, p1.types || p1.type);
  const rawActiveNum = duelCtrl?.isDuelActive() && !duelCtrl?.isSpectator()
    ? duelCtrl.getMyPlayerNum()
    : state.turn;
  const activeNum = (rawActiveNum === 1 || rawActiveNum === 2) ? rawActiveNum : 1;
  const oppNum = activeNum === 1 ? 2 : 1;
  const activeF = state.fighters[activeNum];
  const activeP = getPokemon(activeF.id);
  const oppF = state.fighters[oppNum];
  const oppP = getPokemon(oppF.id);
  const activeArch = ARCHETYPES[activeP.archetype] || ARCHETYPES.speedster;
  const hMeta = HANDICAP_MODES.find((h) => h.id === state.handicapMode) || HANDICAP_MODES[0];

  const matchupBox = document.getElementById('desktopMatchupBox');
  if (matchupBox) {
    matchupBox.innerHTML = `
      <div>💙 ${p1.name} (${t1.icon}) → ❤️ ${p2.name}：<strong>×${eff12.mult} ${eff12.label || '一般'}</strong></div>
      <div>❤️ ${p2.name} (${t2.icon}) → 💙 ${p1.name}：<strong>×${eff21.mult} ${eff21.label || '一般'}</strong></div>
      <div style="margin-top:6px;padding-top:6px;border-top:1px solid var(--border-subtle);font-size:11px;">
        <div><strong style="color:${activeArch.color};">${activeArch.icon} ${activeArch.name}</strong>：${activeArch.desc}</div>
        <div style="margin-top:3px;color:var(--text-muted);">${hMeta.label} — ${hMeta.desc}</div>
      </div>
    `;
  }

  updateFighterCard(1, f1, p1, t1);
  updateFighterCard(2, f2, p2, t2);

  document.getElementById('cardP1').className = `fighter-card ${state.turn === 1 ? 'active-p1' : 'is-waiting'}`;
  document.getElementById('cardP2').className = `fighter-card ${state.turn === 2 ? 'active-p2' : 'is-waiting'}`;

  const eff = getEffectiveness(activeP.type, oppP.types || oppP.type);
  const activeType = getTypeMeta(activeP.type);

  document.getElementById('activeMoveHeader').textContent = `${activeNum === 1 ? '爸爸 (P1)' : '仔仔 (P2)'} 嘅「${activeP.name}」`;
  const archPill = document.getElementById('activeArchetypePill');
  if (archPill) {
    archPill.textContent = `${activeArch.icon} ${activeArch.name}`;
    archPill.style.background = activeArch.bg;
    archPill.style.color = activeArch.color;
    archPill.style.borderColor = activeArch.border;
  }
  document.getElementById('ultRuleLabel').textContent = state.freeUltMode
    ? '🔥 無限絕招（免氣力／免冷卻）'
    : `消耗 ${activeArch.ultCost1} / ${activeArch.ultCost2} 氣力`;

  // Mid-Battle Evolution Bar (Growth archetype evolves at 40 SP!)
  const evoTarget = getNextEvolutionTarget(activeP);
  const evoBar = document.getElementById('battleEvoBar');
  const evoBtn = document.getElementById('btnBattleEvolve');
  const evoCost = activeArch.evoCost || 50;
  if (evoTarget && !activeF.transformForm) {
    evoBar.classList.remove('hidden');
    const canEvo = state.freeUltMode || activeF.sp >= evoCost;
    evoBtn.disabled = state.isAnimating || state.gameOver || !canEvo;
    document.getElementById('battleEvoSpLabel').textContent = canEvo ? `氣力已夠！耗 ${evoCost} 氣` : `目前 ${activeF.sp} / ${evoCost} 氣`;
    document.getElementById('btnBattleEvolveText').textContent = canEvo
      ? `✨ 立即進化做「${evoTarget.displayName}」！(+50HP · 逆轉爆發+22%攻)`
      : `🥚 儲夠 ${evoCost} 氣進化做「${evoTarget.displayName}」（觸發逆轉爆發！）`;
  } else {
    evoBar.classList.add('hidden');
  }

  // Awakening & Bag buttons (v5.4 dynamic official form availability)
  const usedTrans = state.transformUsed[activeNum];
  const availForms = getAvailableTransformForms(activeP);
  const hasMega = availForms.mega.length > 0;
  const hasGmax = availForms.gmax.length > 0;
  document.getElementById('awakeningStatusLabel').textContent = usedTrans ? '本場已覺醒 ✓' : '可用 1 次';

  const megaBtn = document.getElementById('btnTransMega');
  const gmaxBtn = document.getElementById('btnTransGmax');
  const teraBtn = document.getElementById('btnTransTera');
  if (megaBtn) {
    megaBtn.disabled = state.isAnimating || state.gameOver || usedTrans || !hasMega;
    megaBtn.style.opacity = hasMega ? '1' : '0.42';
    const mt = document.getElementById('transMegaTitle');
    const ms = document.getElementById('transMegaSub');
    if (mt) {
      if (!hasMega) mt.textContent = '無 Mega 形態';
      else if (availForms.mega.length > 1) {
        const hasXY = availForms.mega.some((x) => x.name.includes('X')) && availForms.mega.some((x) => x.name.includes('Y'));
        mt.textContent = hasXY ? 'Mega X / Y' : '多形態覺醒';
      } else {
        mt.textContent = availForms.mega[0].name;
      }
    }
    if (ms) ms.textContent = !hasMega ? '此精靈未有超級進化' : (availForms.mega.length > 1 ? '點擊揀形態 · +60HP' : '+60HP 攻+25% 換真圖');
  }
  if (gmaxBtn) {
    gmaxBtn.disabled = state.isAnimating || state.gameOver || usedTrans || !hasGmax;
    gmaxBtn.style.opacity = hasGmax ? '1' : '0.42';
    const gt = document.getElementById('transGmaxTitle');
    const gs = document.getElementById('transGmaxSub');
    if (gt) gt.textContent = !hasGmax ? '無超極巨化' : availForms.gmax[0].name;
    if (gs) gs.textContent = !hasGmax ? '改用太晶化覺醒' : '+90HP 攻+20% 換真圖';
  }
  if (teraBtn) {
    teraBtn.disabled = state.isAnimating || state.gameOver || usedTrans;
    const tt = document.getElementById('transTeraTitle');
    const ts = document.getElementById('transTeraSub');
    if (tt) tt.textContent = availForms.tera.length ? availForms.tera[0].name : '太晶化王冠';
    if (ts) ts.textContent = '+40HP 攻+30% 結晶頭冠';
  }

  const curItems = state.items[activeNum];
  document.getElementById('cntPotion').textContent = curItems.potion;
  document.getElementById('cntHealAll').textContent = curItems.healAll;
  document.getElementById('cntEnergy').textContent = curItems.energy;
  document.getElementById('btnItemPotion').disabled = state.isAnimating || state.gameOver || curItems.potion <= 0;
  document.getElementById('btnItemHealAll').disabled = state.isAnimating || state.gameOver || curItems.healAll <= 0;
  document.getElementById('btnItemEnergy').disabled = state.isAnimating || state.gameOver || curItems.energy <= 0;

  // Render 6 Moves with Archetype Traits & Cooldown Countdowns
  const normalGrid = document.getElementById('normalMovesGrid');
  const ultGrid = document.getElementById('ultMovesGrid');
  normalGrid.innerHTML = '';
  ultGrid.innerHTML = '';

  const handicap = getHandicapModifiers(activeNum, activeP, oppP, state.handicapMode);
  const oppArch = ARCHETYPES[oppP.archetype] || ARCHETYPES.speedster;

  const activeMoves = getEffectiveMoves(activeP);
  activeMoves.forEach((move, idx) => {
    const moveTypeKey = move.customType || activeP.type;
    const moveTypeMeta = getTypeMeta(moveTypeKey);
    const moveEff = move.customType ? getEffectiveness(move.customType, oppP.types || oppP.type) : eff;
    const fx = move.fx || { kind: 'normal', tag: '⚔️ 攻擊', bg: 'rgba(148,163,184,0.2)', color: '#e2e8f0' };
    const cdLeft = state.freeUltMode ? 0 : (activeF.cooldowns[idx] || 0);
    const isUlt = move.kind === 'ult';
    const hasSp = !isUlt || state.freeUltMode || activeF.sp >= move.spCost;
    const canCast = hasSp && cdLeft === 0;

    let previewMult =
      moveEff.mult *
      getWeatherMult(moveTypeKey) *
      activeArch.atkMult *
      handicap.atkMult *
      (1 - (oppArch.defReduction || 0)) *
      (activeF.permAtkMult || 1) *
      (activeF.atkBoost || 1) *
      (activeF.status?.type === 'burn' ? 0.75 : 1) *
      (activeF.atkDebuffTurns > 0 ? 0.78 : 1) *
      (activeF.heldItemId === 'life_orb' ? 1.3 : 1) *
      (activeF.heldItemId === 'choice_scarf' && activeF.lastMoveIndex === idx ? 1.18 : 1);

    if (fx.kind === 'counter') {
      const missingRatio = Math.max(0, 1 - activeF.hp / activeF.maxHp);
      previewMult *= 1 + missingRatio * 0.6;
    }
    if ((fx.kind === 'hex' || activeP.archetype === 'controller') && (oppF.status || oppF.leechSeedTurns > 0)) {
      previewMult *= fx.kind === 'hex' ? 1.45 : (activeArch.statusExploitMult || 1.22);
    }

    const estDmg = moveEff.mult <= 0.01 ? 0 : Math.max(8, Math.round(move.dmg * previewMult));
    const kidHint = state.kidEffHint ? getKidMatchupIndicator(moveEff.mult) : null;
    const effTag = !state.kidEffHint ? (moveEff.mult > 1.15 ? '🔥剋制' : (moveEff.mult < 0.85 ? '減弱' : '')) : '';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.disabled = state.isAnimating || state.gameOver || !canCast || Boolean(duelCtrl?.isMyInputLocked());
    btn.className = `move-btn ${isUlt ? 'is-ult' : ''} ${isUlt && canCast ? 'ult-ready' : ''} ${cdLeft > 0 ? 'is-cooldown' : ''}`;
    btn.style.setProperty('--move-accent', moveTypeMeta.hex);
    btn.style.setProperty('--move-glow', moveTypeMeta.glow);
    btn.innerHTML = `
      <div class="move-top">
        <span class="move-name">${move.isCustom ? '🎨 ' : (isUlt ? '★ ' : '')}${move.name}</span>
        <span style="display:flex;align-items:center;gap:4px;">
          ${kidHint ? `<span class="move-eff-pill ${kidHint.cls}">${kidHint.text}</span>` : ''}
          ${cdLeft > 0
            ? `<span class="cooldown-tag">❄️ 冷卻${cdLeft}回</span>`
            : `<span class="move-fx-badge" style="background:${fx.bg};color:${fx.color};">${fx.tag}</span>`}
          <span class="kbd-hint">${idx + 1}</span>
        </span>
      </div>
      <div class="move-bottom">
        <span class="move-dmg">${estDmg === 0 ? '無傷害' : `扣 ${estDmg} HP`} ${effTag}</span>
        <span class="move-sp">${
          cdLeft > 0
            ? `冷卻中`
            : (isUlt
                ? (state.freeUltMode ? '免氣' : (hasSp ? `耗${move.spCost}氣` : `需${move.spCost}氣`))
                : `+${move.spGain}氣`)
        }</span>
      </div>
    `;
    btn.addEventListener('click', () => executeMove(idx));
    (isUlt ? ultGrid : normalGrid).appendChild(btn);
  });

  renderLogs();
}

function showArenaCutin(title, sub, gradStyle, portraitDexId = null, kicker = 'ULTIMATE CUT-IN') {
  const layer = document.getElementById('arenaCutinLayer');
  if (!layer) return;
  const portraitHtml = portraitDexId
    ? `<div class="anime-cutin-portrait">${renderPokemonImgHtml(portraitDexId, title, 'w-full h-full')}</div>`
    : '';
  layer.innerHTML = `
    <div class="cutin-banner anime-cutin-wrap" style="background:${gradStyle};">
      ${portraitHtml}
      <div class="anime-cutin-text">
        <div class="anime-cutin-kicker">${kicker}</div>
        <div class="anime-cutin-title">${title}</div>
        <div class="anime-cutin-sub">${sub}</div>
      </div>
    </div>
  `;
  setTimeout(() => { layer.innerHTML = ''; }, 1250);
}

function playElementalVfx(atkNum, defNum, moveType, isUlt, hitCount = 1) {
  if (vfxEngine) {
    vfxEngine.playAttack(atkNum, defNum, moveType, isUlt, hitCount);
  }
}

function updateBgmRuntimeBadge() {
  const badge = document.getElementById('bgmTrackRuntimeBadge');
  if (!badge) return;
  const st = getBgmRuntimeStatus();
  const names = { normal: '⚔️ 普通對戰曲', gym: '🔥 道館激戰曲', legendary: '👑 神獸決戰曲' };
  const label = names[st.track] || '⚔️ 普通對戰曲';
  badge.textContent = `${state.bgmOn ? '▶ 播放中：' : '待機：'}${label}${st.crisis ? ' 🚨危機加速!' : ''}`;
}

function renderBgmTrackSelector() {
  const box = document.getElementById('bgmTrackSelector');
  if (!box) return;
  box.innerHTML = '';
  BGM_TRACKS.forEach((tr) => {
    const active = state.bgmTrack === tr.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filter-pill ${active ? 'is-active' : ''}`;
    btn.style.padding = '5px 4px';
    btn.style.fontSize = '10px';
    btn.style.textAlign = 'center';
    btn.textContent = `${tr.icon} ${tr.name}`;
    btn.addEventListener('click', () => {
      playSound('click');
      state.bgmTrack = tr.id;
      audioSettings.bgmTrack = tr.id;
      syncSave();
      renderBgmTrackSelector();
      renderBattle();
      showToast(`🎵 音樂曲目切換為：${tr.icon} ${tr.name}`);
    });
    box.appendChild(btn);
  });
  updateBgmRuntimeBadge();
}

function showFloatingDamage(targetNum, dmg, isUlt, label) {
  const anchor = document.getElementById(`dmgAnchorP${targetNum}`);
  if (!anchor) return;
  const isHeal = dmg < 0;
  anchor.innerHTML = `
    <div class="animate-dmg-pop" style="white-space:nowrap;text-align:center;">
      <div style="font-size:${isUlt ? '24px' : '20px'};font-weight:900;color:${isHeal ? '#6ee7b7' : (isUlt ? '#fde047' : '#fb7185')};text-shadow:0 3px 8px rgba(0,0,0,0.95);">
        ${isHeal ? `+${Math.abs(dmg)} HP!` : `-${dmg} HP!`}
      </div>
      ${label ? `<div style="font-size:10.5px;font-weight:900;color:#fff;background:rgba(9,13,26,0.9);padding:2px 8px;border-radius:999px;border:1px solid rgba(250,204,21,0.7);margin-top:2px;">${label}</div>` : ''}
    </div>
  `;
}

function showOverheadItemBadge(targetNum, text) {
  const card = document.getElementById(`cardP${targetNum}`);
  const stageBox = card?.querySelector('.sprite-stage-box');
  if (!stageBox) return;
  const el = document.createElement('div');
  el.className = 'item-trigger-pop';
  el.textContent = text;
  stageBox.appendChild(el);
  setTimeout(() => el.remove(), 1550);
}

function openHeldItemModal(target) {
  playSound('click');
  state.heldItemTarget = target;
  renderHeldItemModal();
  document.getElementById('heldItemModal')?.classList.remove('hidden');
}

function renderHeldItemModal() {
  const t = state.heldItemTarget;
  if (!t) return;
  const grid = document.getElementById('heldItemGrid');
  if (!grid) return;
  const curId = getEquippedItemId(saveData, t.dexId);
  document.getElementById('heldItemModalTitle').textContent = `🎒 為「${t.name}」裝備持有道具`;
  document.getElementById('heldItemModalSub').textContent = curId
    ? `目前裝備：${getHeldItem(curId)?.icon} ${getHeldItem(curId)?.name}（點擊即可切換）`
    : '8 款經典對戰道具任選 1 件，對戰中自動觸發並顯示頭頂提示！';

  grid.innerHTML = '';
  HELD_ITEMS.forEach((item) => {
    const equipped = curId === item.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `held-item-card ${equipped ? 'is-equipped' : ''}`;
    btn.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
        <span style="font-size:13.5px;font-weight:900;color:${item.color};">${item.icon} ${item.name}</span>
        <span class="type-chip" style="background:${item.bg};color:${item.color};font-size:9.5px;">${equipped ? '✓ 裝備中' : item.short}</span>
      </div>
      <div style="font-size:11px;color:var(--text-secondary);line-height:1.45;">${item.desc}</div>
    `;
    btn.addEventListener('click', () => {
      playSound('click');
      triggerHaptic('tap');
      setEquippedItemId(saveData, t.dexId, item.id);
      if (t.mode === 'battle' && state.fighters[t.playerNum]) {
        const f = state.fighters[t.playerNum];
        f.heldItemId = item.id;
        f.heldItemConsumed = false;
        if (item.id === 'energy_booster') {
          f.sp = Math.min(100, f.sp + 40);
          f.heldItemConsumed = true;
          showOverheadItemBadge(t.playerNum, '🔋 能量增幅器 +40 SP！');
        }
      }
      syncSave();
      document.getElementById('heldItemModal')?.classList.add('hidden');
      renderBattle();
      if (t.mode === 'dex') {
        const entry = state.dexAllEntries.find((e) => e.id === state.selectedDexId);
        if (entry) renderDexDetailPane(entry);
      }
      showToast(`🎒 已幫「${t.name}」裝備 ${item.icon} ${item.name}！`);
    });
    grid.appendChild(btn);
  });
}

function tickCooldowns(fighter) {
  Object.keys(fighter.cooldowns || {}).forEach((k) => {
    if (fighter.cooldowns[k] > 0) fighter.cooldowns[k] -= 1;
    if (fighter.cooldowns[k] <= 0) delete fighter.cooldowns[k];
  });
}

function executeMove(moveIndex, _kcAlreadyChecked = false) {
  if (state.isAnimating || state.gameOver) return;
  if (duelCtrl?.isDuelActive()) {
    duelCtrl.commitBlindAction({ actionType: 'move', moveIndex });
    return;
  }
  const atkNum = state.turn;
  const defNum = atkNum === 1 ? 2 : 1;
  const atkF = state.fighters[atkNum];
  const defF = state.fighters[defNum];
  const atkP = getPokemon(atkF.id);
  const defP = getPokemon(defF.id);
  const atkArch = ARCHETYPES[atkP.archetype] || ARCHETYPES.speedster;
  const defArch = ARCHETYPES[defP.archetype] || ARCHETYPES.speedster;
  const move = getEffectiveMoves(atkP)[moveIndex];
  if (!move) return;

  // v5.0 Mode 6: Optional Knowledge Charge before Ultimate moves!
  if (
    !_kcAlreadyChecked &&
    move.kind === 'ult' &&
    saveData.settings?.studyChargeEnabled &&
    (!isAiActive() || atkNum === 1) &&
    playgroundCtrl &&
    (state.freeUltMode || atkF.sp >= move.spCost) &&
    (state.freeUltMode || (atkF.cooldowns[moveIndex] || 0) <= 0)
  ) {
    playgroundCtrl.triggerKnowledgeChargePopup(`「${move.name}」威力 1.5× 必中會心`).then((res) => {
      if (res && res.boosted) {
        atkF.atkBoost = Math.max(atkF.atkBoost || 1, 1.5);
        showOverheadItemBadge(atkNum, '⚡ 知識超負荷 1.5×!');
      }
      executeMove(moveIndex, true);
    });
    return;
  }
  const moveTypeKey = move.customType || atkP.type;
  const moveVfxType = move.vfxType || moveTypeKey;

  if (!state.freeUltMode && (atkF.cooldowns[moveIndex] || 0) > 0) {
    showToast(`❄️「${move.name}」仲有 ${atkF.cooldowns[moveIndex]} 回合冷卻！`);
    return;
  }
  if (move.kind === 'ult' && !state.freeUltMode && atkF.sp < move.spCost) {
    showToast(`氣力未夠！需要 ${move.spCost} 氣力`);
    return;
  }

  const atkOwner = atkNum === 1 ? '爸爸' : '仔仔';
  const defOwner = defNum === 1 ? '爸爸' : '仔仔';

  // Tick attacker's existing cooldowns at start of their turn
  tickCooldowns(atkF);

  // Pre-attack Held Item (Lum Berry) & Lv.3+ Bond status cure check!
  if (atkF.status) {
    const lumPre = tryTriggerLumBerry(atkF, atkP.name);
    if (lumPre) {
      showOverheadItemBadge(atkNum, lumPre.badge);
      state.logs.unshift(lumPre.log);
      if (state.announcerOn) speakText(lumPre.voice);
    } else {
      const bondCure = rollBondStatusCure(saveData, atkF, atkP, state.fairMode);
      if (bondCure) {
        state.scores.bondTriggers = (state.scores.bondTriggers || 0) + 1;
        showOverheadItemBadge(atkNum, bondCure.badge);
        state.logs.unshift(bondCure.log);
        if (state.announcerOn) speakText(bondCure.voice);
      }
    }
  }

  // Pre-attack Status checks
  if (atkF.status) {
    if (atkF.status.type === 'sleep' || (atkF.status.type === 'freeze' && Math.random() < 0.65)) {
      const stLabel = atkF.status.type === 'sleep' ? '瞓著咗醒返' : '被冰凍住，下回合解凍';
      atkF.status = null;
      const skipMsg = `⏳ ${atkOwner}嘅${atkP.name}${stLabel}，今個回合出唔到招！`;
      document.getElementById('lastActionBanner').textContent = skipMsg;
      state.logs.unshift(skipMsg);
      state.turn = defNum;
      playSound('click');
      renderBattle();
      if (isAiActive() && state.turn === 2) scheduleAiTurn();
      return;
    }
    if (atkF.status.type === 'paralyze' && Math.random() < 0.35) {
      atkF.status.turns -= 1;
      if (atkF.status.turns <= 0) atkF.status = null;
      const skipMsg = `⚡ ${atkOwner}嘅${atkP.name}全身麻痺出唔到招！`;
      document.getElementById('lastActionBanner').textContent = skipMsg;
      state.logs.unshift(skipMsg);
      state.turn = defNum;
      playSound('click');
      renderBattle();
      if (isAiActive() && state.turn === 2) scheduleAiTurn();
      return;
    }
  }

  state.isAnimating = true;
  const fx = move.fx || { kind: 'normal' };
  const eff = getEffectiveness(moveTypeKey, defP.types || defP.type);
  const handicap = getHandicapModifiers(atkNum, atkP, defP, state.handicapMode);

  // If move has a cooldown, apply it (skipped in Free Ult mode)
  if (!state.freeUltMode && move.cooldown > 0) {
    atkF.cooldowns[moveIndex] = move.cooldown;
  }

  let mult =
    eff.mult *
    getWeatherMult(moveTypeKey) *
    atkArch.atkMult *
    handicap.atkMult *
    handicap.dmgTakenMult *
    (1 - (defArch.defReduction || 0)) *
    (atkF.permAtkMult || 1) *
    (atkF.atkBoost || 1);

  if (atkF.status?.type === 'burn') mult *= 0.75;
  if (atkF.atkDebuffTurns > 0) {
    mult *= 0.78;
    atkF.atkDebuffTurns -= 1;
  }
  atkF.atkBoost = 1.0;

  // Tank Counter scaling (stronger at low HP!)
  if (fx.kind === 'counter') {
    const missingRatio = Math.max(0, 1 - atkF.hp / atkF.maxHp);
    mult *= 1 + missingRatio * 0.65;
  }

  // Controller / Hex status exploit bonus
  let statusExploitHit = false;
  if ((fx.kind === 'hex' || atkP.archetype === 'controller') && (defF.status || defF.leechSeedTurns > 0)) {
    mult *= fx.kind === 'hex' ? 1.45 : (atkArch.statusExploitMult || 1.22);
    statusExploitHit = true;
  }

  // Held Item: Life Orb (+30% damage) & Choice Scarf (consecutive same-move +18% damage)
  let itemAtkNote = '';
  if (atkF.heldItemId === 'life_orb') {
    mult *= 1.30;
  }
  if (atkF.heldItemId === 'choice_scarf') {
    if (atkF.lastMoveIndex === moveIndex) {
      atkF.scarfStreak = (atkF.scarfStreak || 0) + 1;
      mult *= 1.18;
      itemAtkNote += ' 🧣圍巾連招+18%';
    } else {
      atkF.scarfStreak = 0;
    }
  }
  atkF.lastMoveIndex = moveIndex;

  // Crit calculation (Speedster + Lv.3+ Bond Friendship Crit bonus!)
  const bondCritExtra = rollBondCritBonus(saveData, atkP, state.fairMode);
  const baseCritChance = (fx.kind === 'crit' || fx.kind === 'supercrit')
    ? Math.min(0.92, (fx.chance || 0.35) + (atkArch.baseCritBonus || 0))
    : (atkArch.baseCritBonus || 0.06);
  const critRoll = Math.random();
  const isCrit = critRoll < Math.min(0.95, baseCritChance + bondCritExtra);
  const isBondCrit = isCrit && bondCritExtra > 0 && critRoll >= baseCritChance;
  if (isCrit) mult *= 1.48;
  if (isBondCrit) {
    state.scores.bondTriggers = (state.scores.bondTriggers || 0) + 1;
    showOverheadItemBadge(atkNum, '💖 友情會心一擊！');
  }

  // Multi-hit combo (Speedster signature!)
  const hitCount = fx.kind === 'multihit' ? (fx.hits || 2) : 1;
  if (hitCount > 1) {
    mult *= 1 + (hitCount - 1) * 0.14;
  }

  // Shield & Tank Reflect Shield resolution
  let shieldBlocked = false;
  let reflectDmg = 0;
  if ((defF.shield || defF.reflectShield) && fx.kind !== 'pierce' && fx.kind !== 'supercrit') {
    mult *= defF.reflectShield ? 0.55 : 0.5;
    shieldBlocked = true;
    if (defF.reflectShield) {
      reflectDmg = Math.max(10, Math.round(move.dmg * 0.32));
    }
    defF.shield = false;
    defF.reflectShield = false;
  } else if (defF.shield || defF.reflectShield) {
    defF.shield = false;
    defF.reflectShield = false;
  }

  const dmg = eff.mult <= 0.01 ? 0 : Math.max(8, Math.round(move.dmg * mult));
  const atkSpMax = atkArch.spMax || 100;
  const defSpMax = defArch.spMax || 100;

  if (move.kind === 'normal') {
    atkF.sp = Math.min(atkSpMax, atkF.sp + (move.spGain || 25) + (hitCount > 1 ? 5 : 0));
  } else if (!state.freeUltMode) {
    atkF.sp = Math.max(0, atkF.sp - move.spCost);
  }

  // Defender gains archetype SP on hit taken (Tanks & Growth gain extra!)
  defF.sp = Math.min(defSpMax, defF.sp + (defArch.spOnHitTaken || 5));

  const defWasFullHp = defF.hp >= defF.maxHp;
  defF.hp = Math.max(0, defF.hp - dmg);

  // Held Item: Focus Sash (Full-HP lethal hit leaves 1 HP once!)
  let itemDefNote = '';
  if (defF.hp <= 0 && defWasFullHp && defF.heldItemId === 'focus_sash' && !defF.heldItemConsumed) {
    defF.hp = 1;
    defF.heldItemConsumed = true;
    itemDefNote += ' 🎗️氣勢披帶留1HP！';
    setTimeout(() => showOverheadItemBadge(defNum, '🎗️ 氣勢披帶留 1 HP！'), 260);
    if (state.announcerOn) speakText(`${defP.name}憑住氣勢披帶留低 1 滴血撐住咗！`);
  }

  // Lv.3+ Bond Anime Comeback: Hold on at 1 HP!
  if (defF.hp <= 0) {
    const bondEndure = rollBondEndure(saveData, defF, defP, state.fairMode);
    if (bondEndure) {
      defF.hp = 1;
      state.scores.bondTriggers = (state.scores.bondTriggers || 0) + 1;
      itemDefNote += ` ${bondEndure.badge}`;
      state.logs.unshift(bondEndure.log);
      setTimeout(() => showOverheadItemBadge(defNum, bondEndure.badge), 280);
      if (state.announcerOn) speakText(bondEndure.voice);
    }
  }

  // Held Item: Weakness Policy (Super-effective hit survived -> +40% permanent ATK once!)
  if (defF.hp > 0 && eff.mult >= 1.2 && defF.heldItemId === 'weakness_policy' && !defF.heldItemConsumed) {
    defF.permAtkMult = Math.min(2.1, (defF.permAtkMult || 1) * 1.4);
    defF.heldItemConsumed = true;
    itemDefNote += ' ⚡弱點保險攻+40%！';
    setTimeout(() => showOverheadItemBadge(defNum, '⚡ 弱點保險 攻擊+40%！'), 340);
    if (state.announcerOn) speakText(`${defP.name}嘅弱點保險發動，攻擊力大幅上升！`);
  }

  // Held Item: Rocky Helmet (15% max HP reflect on contact moves!)
  if (dmg > 0 && defF.heldItemId === 'rocky_helmet' && isContactMove(move)) {
    const helmetDmg = Math.max(10, Math.round(atkF.maxHp * 0.15));
    atkF.hp = Math.max(1, atkF.hp - helmetDmg);
    itemDefNote += ` 🪖凸凸頭盔反傷-${helmetDmg}HP`;
    setTimeout(() => {
      showOverheadItemBadge(defNum, '🪖 凸凸頭盔反傷！');
      showFloatingDamage(atkNum, helmetDmg, false, '🪖凸凸頭盔!');
    }, 380);
  }

  // Held Item: Life Orb recoil (10% max HP after attacking)
  if (dmg > 0 && atkF.heldItemId === 'life_orb') {
    const orbRecoil = Math.max(8, Math.round(atkF.maxHp * 0.10));
    atkF.hp = Math.max(1, atkF.hp - orbRecoil);
    itemAtkNote += ` 🔮生命寶珠-${orbRecoil}HP`;
    setTimeout(() => showOverheadItemBadge(atkNum, `🔮 生命寶珠 -${orbRecoil}HP`), 420);
  }

  if (reflectDmg > 0 && defF.hp > 0) {
    atkF.hp = Math.max(1, atkF.hp - reflectDmg);
    setTimeout(() => showFloatingDamage(atkNum, reflectDmg, false, '🛡️反傷反擊!'), 360);
  }

  // Tactical Effects
  let fxNote = '';
  if (hitCount > 1) fxNote = `⚡ ${hitCount}段連擊！`;
  if (reflectDmg > 0) fxNote += ` 🛡️被反傷-${reflectDmg}HP`;

  if (fx.kind === 'drain') {
    const heal = Math.max(12, Math.round(dmg * (fx.ratio || 0.42)));
    atkF.hp = Math.min(atkF.maxHp, atkF.hp + heal);
    fxNote += ` 💚回血+${heal}`;
    if (vfxEngine) vfxEngine.playSupport(atkNum, 'heal');
    setTimeout(() => showFloatingDamage(atkNum, -heal, false, '吸血回血'), 260);
  } else if (fx.kind === 'heal') {
    const heal = fx.amount || 45;
    atkF.hp = Math.min(atkF.maxHp, atkF.hp + heal);
    fxNote += ` 💚堅守回血+${heal}`;
    if (vfxEngine) vfxEngine.playSupport(atkNum, 'heal');
    setTimeout(() => showFloatingDamage(atkNum, -heal, false, '堅守回血'), 260);
  } else if (fx.kind === 'reflect') {
    atkF.shield = true;
    atkF.reflectShield = true;
    fxNote += ' 🛡️展開反傷鐵壁';
    if (vfxEngine) vfxEngine.playSupport(atkNum, 'shield');
  } else if (fx.kind === 'shield' || fx.grantShield) {
    atkF.shield = true;
    fxNote += ' 🛡️張開護盾';
    if (vfxEngine) vfxEngine.playSupport(atkNum, 'shield');
  } else if (fx.kind === 'boost') {
    atkF.atkBoost = 1.35;
    fxNote += ' ⬆️下招+35%';
    if (vfxEngine) vfxEngine.playSupport(atkNum, 'buff');
  } else if (fx.kind === 'leech' && defF.hp > 0) {
    defF.leechSeedTurns = 3;
    fxNote += ' 🌱種下寄生種子(3回)';
  } else if (fx.kind === 'status' && defF.hp > 0 && Math.random() < (fx.chance || 0.5)) {
    defF.status = { type: fx.status, turns: fx.turns || 3, stage: 1 };
    fxNote += ` ${fx.tag}`;
    const lumPost = tryTriggerLumBerry(defF, defP.name);
    if (lumPost) {
      fxNote += ` ${lumPost.badge}`;
      state.logs.unshift(lumPost.log);
      setTimeout(() => showOverheadItemBadge(defNum, lumPost.badge), 420);
    }
  }

  playSound(move.kind === 'ult' ? 'ult' : 'hit', moveVfxType);
  triggerHaptic(move.kind === 'ult' ? 'ult' : (isCrit ? 'crit' : 'hit'));
  playElementalVfx(atkNum, defNum, moveVfxType, move.kind === 'ult', hitCount);

  if (state.announcerOn && (move.kind === 'ult' || isCrit || eff.mult > 1.15 || hitCount >= 3 || defF.hp <= 0)) {
    const koLine = defF.hp <= 0 ? `${defP.name}頂唔順倒下啦！` : '';
    speakText(`${atkP.name}使出${move.isCustom ? '親子專屬必殺技，' : ''}${move.name}！${hitCount > 1 ? `${hitCount}段連擊！` : ''}${isCrit ? '漂亮會心一擊！' : ''}${eff.mult > 1.15 ? '效果絕佳！' : ''}${koLine}`);
  }

  if (move.kind === 'ult') {
    const tInfo = getTypeMeta(moveVfxType);
    showArenaCutin(
      `${move.isCustom ? '🎨' : '💥'} ${move.name}！`,
      `${atkOwner} 嘅 ${atkP.name}（${move.isCustom ? '親子自訂必殺技' : atkArch.short}）大絕爆發！`,
      tInfo.grad,
      atkF.overrideDexId || atkP.dexId,
      move.isCustom ? 'CUSTOM SIGNATURE MOVE' : 'SPECIAL ULTIMATE MOVE'
    );
    const stageEl = document.getElementById('arenaStage');
    stageEl.classList.add('arena-shake');
    setTimeout(() => stageEl.classList.remove('arena-shake'), 480);
  }

  const atkCard = document.getElementById(`cardP${atkNum}`);
  const defCard = document.getElementById(`cardP${defNum}`);
  atkCard.classList.add(atkNum === 1 ? 'animate-lunge-right' : 'animate-lunge-left');

  const popLabels = [];
  if (hitCount > 1) popLabels.push(`${hitCount}連擊!`);
  if (isCrit) popLabels.push('會心一擊!');
  if (statusExploitHit) popLabels.push('異常爆發!');
  if (eff.label) popLabels.push(eff.label);
  if (shieldBlocked) popLabels.push('護盾減傷!');

  setTimeout(() => {
    defCard.classList.add('animate-hit-recoil');
    showFloatingDamage(defNum, dmg, move.kind === 'ult' || isCrit, popLabels.join(' '));
  }, 220);

  // End-of-turn DoT: Burn, Escalating Toxic, & Leech Seed!
  let dotNote = '';
  if (atkF.status && (atkF.status.type === 'burn' || atkF.status.type === 'toxic')) {
    let dot = 16;
    if (atkF.status.type === 'toxic') {
      const stg = atkF.status.stage || 1;
      dot = stg === 1 ? 14 : (stg === 2 ? 24 : 36);
      atkF.status.stage = Math.min(3, stg + 1);
      dotNote += `（☠️劇毒扣${dot}）`;
    } else {
      dotNote += `（🔥灼傷扣${dot}）`;
    }
    atkF.hp = Math.max(1, atkF.hp - dot);
    atkF.status.turns -= 1;
    if (atkF.status.turns <= 0) atkF.status = null;
  }

  if (atkF.leechSeedTurns > 0 && defF.hp > 0) {
    const drain = 18;
    atkF.hp = Math.max(1, atkF.hp - drain);
    defF.hp = Math.min(defF.maxHp, defF.hp + drain);
    atkF.leechSeedTurns -= 1;
    dotNote += `（🌱寄生被吸${drain}HP）`;
  }

  // Held Item: Leftovers (End-of-turn +8% max HP heal!)
  if (atkF.hp > 0 && atkF.hp < atkF.maxHp && atkF.heldItemId === 'leftovers') {
    const leftHeal = Math.max(10, Math.round(atkF.maxHp * 0.08));
    atkF.hp = Math.min(atkF.maxHp, atkF.hp + leftHeal);
    dotNote += `（🍎吃剩的東西+${leftHeal}HP）`;
    setTimeout(() => {
      showOverheadItemBadge(atkNum, `🍎 吃剩的東西 +${leftHeal}HP`);
      showFloatingDamage(atkNum, -leftHeal, false, '🍎回血');
    }, 480);
  }

  const msg = `${move.kind === 'ult' ? '💥 絕招！' : '⚔️ '}${atkOwner}嘅${atkP.name}使出「${move.name}」，造成 ${dmg} 傷害！${isBondCrit ? '【💖友情會心！】' : (isCrit ? '【會心！】' : '')} ${fxNote}${itemAtkNote}${itemDefNote}${dotNote}`;
  recapCtrl?.recordHit({
    pkmn: atkP,
    moveName: move.name,
    dmg,
    isCrit,
    isBondCrit,
    itemNote: `${itemAtkNote}${itemDefNote}`,
    effLabel: eff.label
  });
  document.getElementById('lastActionBanner').textContent = msg;
  state.logs.unshift(msg);
  if (state.logs.length > 35) state.logs.pop();

  renderBattle();

  setTimeout(() => {
    atkCard.classList.remove('animate-lunge-right', 'animate-lunge-left');
    defCard.classList.remove('animate-hit-recoil');
    state.isAnimating = false;

    if (defF.hp <= 0) {
      playSound('ko');
      if (state.battleMode === '3v3') {
        const nextIdx = state.squads[defNum].findIndex((m) => m.hp > 0);
        if (nextIdx >= 0) {
          state.activeSlot[defNum] = nextIdx;
          syncActiveFighters();
          const nextP = getPokemon(state.squads[defNum][nextIdx].id);
          showArenaCutin(
            `🔄 ${defOwner} 派出 ${nextP.name}！`,
            '3v3 車輪戰繼續 · 觸發上場特性！',
            'linear-gradient(135deg,#0284c7,#7c3aed)',
            nextP.dexId,
            'TAG-IN ENTRY'
          );
          triggerEntryAbilityUI(defNum);
          state.turn = defNum;
          renderBattle();
          if (isAiActive() && state.turn === 2) scheduleAiTurn();
          return;
        }
      }
      state.gameOver = true;
      const loserNum = atkNum === 1 ? 2 : 1;
      state.scores[atkNum] = (state.scores[atkNum] || 0) + 1;
      state.scores.totalMatches = (state.scores.totalMatches || 0) + 1;
      state.scores.streak[atkNum] = (state.scores.streak[atkNum] || 0) + 1;
      state.scores.streak[loserNum] = 0;
      state.scores.bestStreak[atkNum] = Math.max(state.scores.bestStreak[atkNum] || 0, state.scores.streak[atkNum]);
      if (isAiActive() && atkNum === 1) state.scores.aiWins = (state.scores.aiWins || 0) + 1;
      if (atkP.archetype === 'legendary') state.scores.legendaryWins = (state.scores.legendaryWins || 0) + 1;
      recordAceUsage(1, getPokemon(state.fighters[1].id));
      recordAceUsage(2, getPokemon(state.fighters[2].id));
      // Award Bond XP for battling (+4) and winning (+10) + v5.0 Gym Coins (+45)!
      addBondXp(saveData, atkP.dexId, 10);
      addBondXp(saveData, defP.dexId, 4);
      awardGymCoins(saveData, 45, '對戰勝利獎勵', { syncSave, silent: true });
      playPokemonCry(atkP.dexId);
      checkAndAwardBadges();
      renderBattle();
      playSound('win');
      const gymOutcome = gymCtrl?.onMatchEnded(atkNum);
      if (gymOutcome) {
        document.getElementById('victoryTitle').textContent = gymOutcome.title;
        document.getElementById('victoryDesc').textContent = gymOutcome.desc;
        if (gymOutcome.triggerShinyDraw) {
          setTimeout(() => gymCtrl.claimShinyDraw(false), 1100);
        } else if (gymOutcome.nextStageNum) {
          setTimeout(() => gymCtrl.openDailyGymModal(), 1600);
        }
      } else {
        if (state.announcerOn) speakText(`恭喜！${atkOwner}嘅${atkP.name}獲得勝利！`);
        document.getElementById('victoryTitle').textContent = `🎉 ${atkOwner} 贏咗！`;
        document.getElementById('victoryDesc').textContent = `${atkP.name}（${atkArch.short}）使出「${move.name}」完美擊敗對手！`;
      }
      recapCtrl?.renderIntoVictoryModal(atkNum, atkP);
      document.getElementById('victoryModal').classList.remove('hidden');
    } else {
      state.turn = defNum;
      renderBattle();
      if (isAiActive() && state.turn === 2 && !state.gameOver) scheduleAiTurn();
    }
  }, 600);
}

function renderLogs() {
  const html = state.logs.length
    ? state.logs.map((line, i) => `<div style="padding:4px 0;border-bottom:1px solid var(--border-subtle);color:${i === 0 ? '#facc15' : 'var(--text-secondary)'};font-weight:${i === 0 ? '900' : '600'};">${line}</div>`).join('')
    : '<div style="text-align:center;color:var(--text-muted);padding:8px;">暫時未有出招紀錄</div>';
  const mobileLog = document.getElementById('battleLogBox');
  const deskLog = document.getElementById('desktopLogList');
  if (mobileLog) mobileLog.innerHTML = html;
  if (deskLog) deskLog.innerHTML = html;
}

// ==================== v5.4 TRUE-FORM AWAKENING, GROWTH EVOLUTION, ITEMS & 3-TIER AI ====================
function getBaseSpeciesId(pkmn) {
  const dexId = Number(pkmn?.dexId || 0);
  const found = state.dexAllEntries.find((e) => e.id === dexId);
  return (found && found.speciesId) || dexId;
}

function getAvailableTransformForms(pkmn) {
  const speciesId = getBaseSpeciesId(pkmn);
  const curated = OFFICIAL_TRANSFORM_FORMS[speciesId] || {};
  const result = {
    mega: (curated.mega || []).map((x) => ({ ...x })),
    gmax: (curated.gmax || []).map((x) => ({ ...x })),
    tera: (curated.tera || []).map((x) => ({ ...x }))
  };

  // Dynamically discover additional official forms from synced PokéAPI Dex entries sharing speciesId
  const seenMega = new Set(result.mega.map((x) => x.id));
  const seenGmax = new Set(result.gmax.map((x) => x.id));
  const seenTera = new Set(result.tera.map((x) => x.id));

  state.dexAllEntries.forEach((e) => {
    if (e.speciesId !== speciesId || e.id === speciesId) return;
    const slug = (e.en || '').toLowerCase();
    if (slug.includes('-mega') || slug.includes('-ash') || slug.includes('-primal') || slug.includes('-crowned')) {
      if (!seenMega.has(e.id)) {
        seenMega.add(e.id);
        result.mega.push({
          id: e.id,
          name: e.displayName || e.name,
          badge: e.formBadge || '🧬 Mega',
          types: e.types || ['normal']
        });
      }
    } else if (slug.includes('-gmax') || slug.includes('-eternamax')) {
      if (!seenGmax.has(e.id)) {
        seenGmax.add(e.id);
        result.gmax.push({
          id: e.id,
          name: e.displayName || e.name,
          badge: e.formBadge || '⚡ 超極巨化',
          types: e.types || ['normal']
        });
      }
    } else if (slug.includes('-terastal') || slug.includes('-stellar')) {
      if (!seenTera.has(e.id)) {
        seenTera.add(e.id);
        result.tera.push({
          id: e.id,
          name: e.displayName || e.name,
          badge: '💎 太晶形態',
          types: e.types || ['normal']
        });
      }
    }
  });
  return result;
}

function openMegaFormChoiceModal(pkmn, forms) {
  const modal = document.getElementById('megaFormChoiceModal');
  const titleEl = document.getElementById('megaChoiceTitle');
  const grid = document.getElementById('megaChoiceGrid');
  if (!modal || !grid) return;
  if (titleEl) titleEl.textContent = `🧬 選擇「${pkmn.name}」超級進化形態`;
  grid.innerHTML = forms.map((fm, idx) => {
    const typePills = (fm.types || [pkmn.type])
      .map((tk) => `<span class="type-chip" style="background:${getTypeMeta(tk).grad};font-size:10px;">${getTypeMeta(tk).icon} ${getTypeMeta(tk).name}</span>`)
      .join('');
    return `
      <button type="button" class="mega-choice-card" data-mega-idx="${idx}">
        <div style="width:92px;height:92px;display:flex;align-items:center;justify-content:center;">
          ${renderPokemonImgHtml(fm.id, fm.name, 'w-full h-full')}
        </div>
        <div style="font-size:14px;font-weight:900;">${fm.name}</div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:center;">${typePills}</div>
        <span style="font-size:10.5px;color:#fde047;font-weight:900;">+60 HP · 攻 +25%</span>
      </button>
    `;
  }).join('');
  grid.querySelectorAll('.mega-choice-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const chosen = forms[Number(btn.dataset.megaIdx)];
      modal.classList.add('hidden');
      if (chosen) triggerAwakening('mega', chosen);
    });
  });
  modal.classList.remove('hidden');
}

function triggerAwakening(formType, chosenForm = null) {
  if (state.isAnimating || state.gameOver) return;
  if (duelCtrl?.isDuelActive()) {
    duelCtrl.commitBlindAction({ actionType: 'awaken', formType });
    return;
  }
  const num = state.turn;
  if (state.transformUsed[num]) return;
  const f = state.fighters[num];
  const p = getPokemon(f.id);
  const owner = num === 1 ? '爸爸' : '仔仔';
  const availForms = getAvailableTransformForms(p);

  // If Mega has 2+ official forms (e.g. Charizard X/Y, Mewtwo X/Y), open choice modal first!
  if (formType === 'mega' && !chosenForm) {
    if (availForms.mega.length === 0) {
      showToast(`ℹ️「${p.name}」冇官方超級進化形態，請改用「💎 太晶化」覺醒！`);
      return;
    }
    if (availForms.mega.length > 1) {
      playSound('click');
      openMegaFormChoiceModal(p, availForms.mega);
      return;
    }
    chosenForm = availForms.mega[0];
  } else if (formType === 'gmax' && !chosenForm) {
    if (availForms.gmax.length === 0) {
      showToast(`ℹ️「${p.name}」冇官方超極巨化形態，請改用「💎 太晶化」覺醒！`);
      return;
    }
    chosenForm = availForms.gmax[0];
  } else if (formType === 'tera' && !chosenForm && availForms.tera.length > 0) {
    chosenForm = availForms.tera[0];
  }

  state.transformUsed[num] = true;
  f.transformForm = formType;

  let title = '';
  let sub = '';
  let grad = 'linear-gradient(135deg,#d946ef,#7c3aed)';
  let hpAdd = 60;

  if (formType === 'mega') {
    hpAdd = 60; f.permAtkMult *= 1.25;
    if (chosenForm) {
      f.overrideDexId = chosenForm.id;
      f.overrideName = chosenForm.name;
      if (chosenForm.types?.length) f.overrideTypes = chosenForm.types.slice();
    } else if (TRANSFORM_ART_MAP.mega[p.dexId]) {
      f.overrideDexId = TRANSFORM_ART_MAP.mega[p.dexId];
    }
    const newName = f.overrideName || `超級${p.name}`;
    title = `🧬 ${newName} 覺醒！`;
    sub = `${owner} 發動超級變身！HP +60 · 攻 +25%`;
  } else if (formType === 'gmax') {
    hpAdd = 90; f.permAtkMult *= 1.2;
    if (chosenForm) {
      f.overrideDexId = chosenForm.id;
      f.overrideName = chosenForm.name;
      if (chosenForm.types?.length) f.overrideTypes = chosenForm.types.slice();
    } else if (TRANSFORM_ART_MAP.gmax[p.dexId]) {
      f.overrideDexId = TRANSFORM_ART_MAP.gmax[p.dexId];
    }
    const newName = f.overrideName || `超極巨化${p.name}`;
    title = `⚡ ${newName}！`;
    sub = `${owner} 發動超極巨化！HP +90 · 攻 +20%`;
    grad = 'linear-gradient(135deg,#e11d48,#f97316)';
  } else {
    hpAdd = 40; f.permAtkMult *= 1.3;
    if (chosenForm) {
      f.overrideDexId = chosenForm.id;
      f.overrideName = chosenForm.name;
      if (chosenForm.types?.length) f.overrideTypes = chosenForm.types.slice();
    }
    const newName = f.overrideName || `太晶${p.name}`;
    title = `💎 ${newName}！`;
    sub = `${owner} 發動太晶化王冠！HP +40 · 攻 +30%`;
    grad = 'linear-gradient(135deg,#06b6d4,#6366f1)';
  }
  f.maxHp += hpAdd;
  f.hp += hpAdd;

  state.scores.bondTriggers = (state.scores.bondTriggers || 0) + 1;
  checkAndAwardBadges();
  playSound('transform');
  playPokemonCry(f.overrideDexId || p.dexId);
  triggerHaptic('ult');
  if (vfxEngine) vfxEngine.playSupport(num, 'transform');
  const kickerMap = { mega: 'MEGA EVOLUTION', gmax: 'GIGANTAMAX AWAKENING', tera: 'TERASTALLIZE CROWN' };
  showArenaCutin(title, sub, grad, f.overrideDexId || p.dexId, kickerMap[formType] || 'AWAKENING');
  const stageEl = document.getElementById('arenaStage');
  stageEl.classList.add('arena-shake');
  setTimeout(() => stageEl.classList.remove('arena-shake'), 480);
  if (state.announcerOn) speakText(`${owner}嘅${f.overrideName || p.name}登場！`);
  showFloatingDamage(num, -hpAdd, true, '覺醒變身!');
  document.getElementById('lastActionBanner').textContent = `${title} ${sub}`;
  state.logs.unshift(`${title} ${sub}`);
  switchCmdTab('moves');
  renderBattle();
}

function triggerBattleEvolution() {
  if (state.isAnimating || state.gameOver) return;
  if (duelCtrl?.isDuelActive()) {
    duelCtrl.commitBlindAction({ actionType: 'evolve' });
    return;
  }
  const num = state.turn;
  const f = state.fighters[num];
  const curP = getPokemon(f.id);
  const curArch = ARCHETYPES[curP.archetype] || ARCHETYPES.growth;
  const evoCost = curArch.evoCost || 50;
  const nextEntry = getNextEvolutionTarget(curP);
  if (!nextEntry) return;
  if (!state.freeUltMode && f.sp < evoCost) return;

  state.isAnimating = true;
  if (!state.freeUltMode) f.sp = Math.max(0, f.sp - evoCost);

  const owner = num === 1 ? '爸爸' : '仔仔';
  const overlay = document.getElementById('arenaEvoOverlay');
  const titleEl = document.getElementById('evoStageTitle');
  const spriteWrap = document.getElementById('evoSpriteWrap');
  const subEl = document.getElementById('evoStageSub');

  playSound('evolve');
  triggerHaptic('evolve');
  overlay.classList.remove('hidden');
  titleEl.textContent = `✨ 咦？${owner}嘅 ${curP.name} 嘅樣子…！`;
  subEl.textContent = '進化之光與逆轉爆發正在發動！';
  spriteWrap.innerHTML = renderPokemonImgHtml(curP.dexId, curP.name, 'evo-flash-anim');

  setTimeout(() => { spriteWrap.innerHTML = renderPokemonImgHtml(nextEntry.id, nextEntry.displayName, 'evo-flash-anim'); }, 550);
  setTimeout(() => {
    spriteWrap.innerHTML = renderPokemonImgHtml(nextEntry.id, nextEntry.displayName, 'pkmn-alive');
    titleEl.textContent = '🎉 逆轉進化成功！';
    subEl.textContent = `${curP.name} 進化做「${nextEntry.displayName}」！(+50HP · 攻+22% · 氣+35)`;
    if (state.announcerOn) speakText(`恭喜！${curP.name}進化做${nextEntry.displayName}！逆轉爆發啟動！`);
  }, 1150);

  setTimeout(() => {
    const newId = ensureBattleFighterFromDex(nextEntry);
    const newBase = getPokemon(newId);
    f.id = newId;
    f.maxHp = Math.max(f.maxHp + 50, newBase.maxHp);
    f.hp = Math.min(f.maxHp, f.hp + 50);
    f.evoStacks = (f.evoStacks || 0) + 1;
    f.permAtkMult = Math.min(1.75, (f.permAtkMult || 1) * 1.22);
    f.sp = Math.min(ARCHETYPES[newBase.archetype]?.spMax || 100, f.sp + 35);
    f.status = null;
    f.cooldowns = {};
    overlay.classList.add('hidden');
    state.isAnimating = false;
    state.scores.bondTriggers = (state.scores.bondTriggers || 0) + 1;
    checkAndAwardBadges();
    const msg = `🔥 逆轉爆發×${f.evoStacks}！${owner}嘅${curP.name}進化做「${nextEntry.displayName}」（+50HP · 攻+22% · 氣+35）！`;
    document.getElementById('lastActionBanner').textContent = msg;
    state.logs.unshift(msg);
    if (vfxEngine) vfxEngine.playSupport(num, 'evolve');
    showFloatingDamage(num, -50, true, '🔥 逆轉爆發!');
    renderBattle();
  }, 2200);
}

function useBattleItem(itemKey) {
  if (state.isAnimating || state.gameOver) return;
  if (duelCtrl?.isDuelActive()) {
    duelCtrl.commitBlindAction({ actionType: 'item', itemKey });
    return;
  }
  const num = state.turn;
  const bag = state.items[num];
  if (!bag || bag[itemKey] <= 0) return;
  const f = state.fighters[num];
  const p = getPokemon(f.id);
  const spMax = ARCHETYPES[p.archetype]?.spMax || 100;
  const owner = num === 1 ? '爸爸' : '仔仔';
  bag[itemKey] -= 1;
  playSound('heal');
  triggerHaptic('tap');
  if (vfxEngine) vfxEngine.playSupport(num, itemKey === 'energy' ? 'buff' : 'heal');

  let msg = '';
  if (itemKey === 'potion') {
    f.hp = Math.min(f.maxHp, f.hp + 80);
    showFloatingDamage(num, -80, false, '超級傷藥');
    msg = `🧪 ${owner}對${p.name}用咗傷藥，回復 +80 HP！`;
  } else if (itemKey === 'healAll') {
    f.status = null;
    f.leechSeedTurns = 0;
    f.hp = Math.min(f.maxHp, f.hp + 25);
    showFloatingDamage(num, -25, false, '狀態全解');
    msg = `💊 ${owner}用咗萬靈藥，解除所有異常並回血 +25 HP！`;
  } else if (itemKey === 'energy') {
    f.sp = Math.min(spMax, f.sp + 60);
    showFloatingDamage(num, -60, false, '⚡氣力+60');
    msg = `⚡ ${owner}用咗氣力水，${p.name} 氣力 +60！`;
  }
  document.getElementById('lastActionBanner').textContent = msg;
  state.logs.unshift(msg);
  renderBattle();
}

function scheduleAiTurn() {
  clearTimeout(aiTimer);
  const delay = state.aiLevel === 'eliteFour' ? 760 : 880;
  aiTimer = setTimeout(() => {
    if (!isAiActive() || state.turn !== 2 || state.gameOver || state.isAnimating) return;
    const aiF = state.fighters[2];
    const oppF = state.fighters[1];
    const aiP = getPokemon(aiF.id);
    const oppP = getPokemon(oppF.id);
    const aiArch = ARCHETYPES[aiP.archetype] || ARCHETYPES.speedster;

    // Elite Four tactical 3v3 switch if heavily disadvantaged
    if (state.aiLevel === 'eliteFour' && state.battleMode === '3v3') {
      const oppEff = getEffectiveness(oppP.type, aiP.types || aiP.type);
      if (oppEff.mult > 1.2 && aiF.hp > aiF.maxHp * 0.25 && Math.random() < 0.45) {
        const betterIdx = state.squads[2].findIndex((m, idx) => {
          if (idx === state.activeSlot[2] || m.hp <= 0) return false;
          const mp = getPokemon(m.id);
          return getEffectiveness(mp.type, oppP.types || oppP.type).mult > 1.1;
        });
        if (betterIdx >= 0) {
          state.activeSlot[2] = betterIdx;
          syncActiveFighters();
          triggerEntryAbilityUI(2);
          renderBattle();
          scheduleAiTurn();
          return;
        }
      }
    }

    // Item usage by difficulty tier
    if (aiF.hp < aiF.maxHp * 0.36 && state.items[2].potion > 0) {
      if (state.aiLevel !== 'trainer' || Math.random() < 0.5) useBattleItem('potion');
    }
    if (state.aiLevel !== 'trainer' && (aiF.status || aiF.leechSeedTurns > 0) && state.items[2].healAll > 0) {
      useBattleItem('healAll');
    }

    // Mid-battle Evolution for Gym Leader & Elite Four
    if (state.aiLevel !== 'trainer') {
      const nextEvo = getNextEvolutionTarget(aiP);
      const evoCost = aiArch.evoCost || 50;
      if (nextEvo && !aiF.transformForm && (state.freeUltMode || aiF.sp >= evoCost)) {
        triggerBattleEvolution();
        setTimeout(() => { if (isAiActive() && state.turn === 2 && !state.gameOver) scheduleAiTurn(); }, 2500);
        return;
      }
      if (!state.transformUsed[2] && aiF.hp < aiF.maxHp * 0.55) {
        const forms = ['mega', 'gmax', 'tera'];
        triggerAwakening(forms[Math.floor(Math.random() * forms.length)]);
        setTimeout(() => { if (isAiActive() && state.turn === 2 && !state.gameOver) scheduleAiTurn(); }, 900);
        return;
      }
    }

    // Gather usable moves (respecting SP & Cooldowns!)
    const usable = aiP.moves
      .map((m, idx) => ({ m, idx }))
      .filter(({ m, idx }) => {
        const cd = state.freeUltMode ? 0 : (aiF.cooldowns[idx] || 0);
        const hasSp = m.kind !== 'ult' || state.freeUltMode || aiF.sp >= m.spCost;
        return cd === 0 && hasSp;
      });

    if (!usable.length) return;

    let chosenIdx = usable[0].idx;
    if (state.aiLevel === 'trainer') {
      chosenIdx = usable[Math.floor(Math.random() * usable.length)].idx;
    } else {
      // Score each usable move tactically
      let bestScore = -1;
      usable.forEach(({ m, idx }) => {
        let score = m.dmg;
        const fx = m.fx || {};
        if (m.kind === 'ult') score += 40;
        if (fx.kind === 'status' && !oppF.status) score += 28;
        if (fx.kind === 'leech' && oppF.leechSeedTurns <= 0) score += 26;
        if (fx.kind === 'hex' && (oppF.status || oppF.leechSeedTurns > 0)) score += 50;
        if ((fx.kind === 'heal' || fx.kind === 'reflect') && aiF.hp < aiF.maxHp * 0.55) score += 35;
        if (state.aiLevel === 'gymLeader') score += Math.random() * 25;
        else score += Math.random() * 8; // Elite Four is razor sharp!
        if (score > bestScore) {
          bestScore = score;
          chosenIdx = idx;
        }
      });
    }
    executeMove(chosenIdx);
  }, delay);
}

function resetFighterStats(f) {
  const startId = f.initialId || f.id;
  const base = getPokemon(startId);
  f.id = startId;
  f.maxHp = base.maxHp;
  f.hp = base.maxHp;
  f.sp = 50;
  f.status = null;
  f.leechSeedTurns = 0;
  f.shield = false;
  f.reflectShield = false;
  f.atkBoost = 1.0;
  f.atkDebuffTurns = 0;
  f.transformForm = null;
  f.overrideDexId = null;
  f.overrideName = null;
  f.overrideTypes = null;
  f.permAtkMult = 1.0;
  f.evoStacks = 0;
  f.heldItemId = undefined;
  f.heldItemConsumed = false;
  f.lastMoveIndex = null;
  f.scarfStreak = 0;
  f.bondEndureUsed = false;
  f.cooldowns = {};
  initFighterHeldItem(f, saveData, base);
}

function resetBothHP() {
  playSound('click');
  triggerHaptic('tap');
  clearTimeout(aiTimer);
  state.transformUsed = { 1: false, 2: false };
  state.items = { 1: { potion: 1, healAll: 1, energy: 1 }, 2: { potion: 1, healAll: 1, energy: 1 } };
  if (state.battleMode === '3v3') {
    state.squads[1].forEach(resetFighterStats);
    state.squads[2].forEach(resetFighterStats);
    state.activeSlot = { 1: 0, 2: 0 };
    syncActiveFighters();
  } else {
    resetFighterStats(state.fighters[1]);
    resetFighterStats(state.fighters[2]);
  }
  state.turn = state.firstPlayer === 'random' ? (Math.random() < 0.5 ? 1 : 2) : state.firstPlayer;
  state.gameOver = false;
  state.isAnimating = false;
  recapCtrl?.resetStats();
  document.getElementById('victoryModal').classList.add('hidden');
  document.getElementById('lastActionBanner').textContent = `🔁 已保留現有精靈由頭重打！今場由 ${state.turn === 1 ? '爸爸 (P1)' : '仔仔 (P2)'} 先攻！`;
  showToast('🔁 已保留現有寶可夢重新開始！');
  renderBattle();
  if (isAiActive() && state.turn === 2) scheduleAiTurn();
}

function randomMatch() {
  playSound('click');
  const shuffled = POKEMON_LIST.slice().sort(() => Math.random() - 0.5);
  state.squads[1] = [createFighterState(shuffled[0].id), createFighterState(shuffled[1].id), createFighterState(shuffled[2].id)];
  state.squads[2] = [createFighterState(shuffled[3].id), createFighterState(shuffled[4].id), createFighterState(shuffled[5].id)];
  state.activeSlot = { 1: 0, 2: 0 };
  state.fighters[1] = state.squads[1][0];
  state.fighters[2] = state.squads[2][0];
  resetBothHP();
  triggerEntryAbilityUI(1);
  triggerEntryAbilityUI(2);
  renderBattle();
}

function setBattleMode(mode, silent = false) {
  state.battleMode = mode;
  if (mode === '3v3') {
    state.squads[1][0] = state.fighters[1];
    state.squads[2][0] = state.fighters[2];
    state.activeSlot = { 1: 0, 2: 0 };
    syncActiveFighters();
    if (!silent) showToast('🏆 3v3 車輪戰開啟！撳隊員即時換人並觸發上場特性！');
  } else if (!silent) {
    showToast('⚔️ 已切換為 1v1 單挑模式');
  }
  syncSave();
  renderBattle();
}

function updateDexSyncCountBadge() {
  const badge = document.getElementById('dexSyncCountBadge');
  if (!badge) return;
  const speciesSet = new Set(state.dexAllEntries.map((e) => e.speciesId || e.id));
  badge.textContent = `已同步 ${speciesSet.size} 種・共 ${state.dexAllEntries.length} 形態`;
}

// ==================== POKEDEX WITH PERSISTENT INDEXEDDB FULL-GEN SYNC ====================
async function syncAllLatestDex(forceRefresh = false) {
  if (state.dexSyncing) return;
  const statusEl = document.getElementById('dexSyncStatus');
  updateDexSyncCountBadge();

  // 1. Instant boot from IndexedDB cache if not forcing refresh
  if (!forceRefresh && !state.dexSynced) {
    const cached = await readDexCache();
    if (cached && cached.entries.length > 100) {
      state.dexAllEntries = cached.entries;
      state.evoNextMap = cached.evoNextMap || {};
      state.dexSynced = true;
      updateDexSyncCountBadge();
      if (statusEl) statusEl.textContent = `⚡ 已由本地快取秒開全球圖鑑（共 ${cached.entries.length} 隻含全形態與種族值）`;
      if (state.activeTab === 'dex') renderDex();
      if (!cached.isStale) return;
    }
  }

  state.dexSyncing = true;
  if (statusEl) statusEl.textContent = '🔄 正在同步全世代 1,025+ 寶可夢、所有形態與真實種族值...';

  const gqlQuery = `
    query SyncAllLatestPokemonV2 {
      pokemon(order_by: { id: asc }) {
        id
        name
        is_default
        pokemontypes(order_by: { slot: asc }) { type { name } }
        pokemonstats { base_stat stat { name } }
        pokemonspecy {
          id
          evolves_from_species_id
          is_legendary
          is_mythical
          pokemonspeciesnames(where: { language_id: { _in: [4, 12, 9] } }) { name language_id }
        }
      }
    }
  `;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    const resp = await fetch('https://graphql.pokeapi.co/v1beta2', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: gqlQuery }),
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const json = await resp.json();
    const rows = json.data?.pokemon || [];
    const parentMap = {};
    const nextMap = {};
    rows.forEach((p) => {
      if (p.pokemonspecy?.id) {
        const spId = p.pokemonspecy.id;
        const prev = p.pokemonspecy.evolves_from_species_id || null;
        parentMap[spId] = prev;
        if (prev) {
          if (!nextMap[prev]) nextMap[prev] = [];
          if (!nextMap[prev].includes(spId)) nextMap[prev].push(spId);
        }
      }
    });
    state.evoNextMap = nextMap;

    const parsed = [];
    rows.forEach((p) => {
      const slug = (p.name || '').toLowerCase();
      if (slug.includes('-cap') || slug.includes('-cosplay')) return;
      const zhName = pickZhName(p.pokemonspecy?.pokemonspeciesnames, p.name);
      const types = (p.pokemontypes || []).map((pt) => pt.type?.name).filter(Boolean);
      const info = classifyPokemonForm(p, parentMap, zhName);
      const statsMap = { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80, bst: 480 };
      if (Array.isArray(p.pokemonstats) && p.pokemonstats.length) {
        let sum = 0;
        p.pokemonstats.forEach((st) => {
          const nm = st.stat?.name;
          const v = st.base_stat || 70;
          sum += v;
          if (nm === 'hp') statsMap.hp = v;
          else if (nm === 'attack') statsMap.atk = v;
          else if (nm === 'defense') statsMap.def = v;
          else if (nm === 'special-attack') statsMap.spa = v;
          else if (nm === 'special-defense') statsMap.spd = v;
          else if (nm === 'speed') statsMap.spe = v;
        });
        statsMap.bst = sum;
      }

      const spId = p.pokemonspecy?.id || p.id;
      const entry = {
        id: p.id,
        speciesId: spId,
        name: zhName,
        displayName: info.displayName,
        en: p.name,
        types: types.length ? types : ['normal'],
        formCategory: info.formCategory,
        formBadge: info.formBadge,
        stats: statsMap,
        isLegendary: Boolean(p.pokemonspecy?.is_legendary),
        isMythical: Boolean(p.pokemonspecy?.is_mythical),
        canEvolve: Boolean(nextMap[spId]?.length)
      };
      entry.archetype = resolveArchetype(entry);
      entry.cost = resolvePokemonCost(entry, entry.archetype);
      parsed.push(entry);
    });

    if (parsed.length > 0) {
      state.dexAllEntries = parsed;
      state.dexSynced = true;
      updateDexSyncCountBadge();
      await writeDexCache({ entries: parsed, evoNextMap: nextMap });
      if (statusEl) statusEl.textContent = `✅ 已同步並快取全世代官方圖鑑（共 ${parsed.length} 隻全形態＋種族值）`;
      if (forceRefresh) showToast(`✅ 已同步並快取 ${parsed.length} 隻寶可夢全形態！`);
    }
  } catch (e) {
    if (statusEl) statusEl.textContent = `📦 離線快取模式（已載入 ${state.dexAllEntries.length} 隻含全形態與 5 大流派）`;
  } finally {
    state.dexSyncing = false;
    if (state.activeTab === 'dex') renderDex();
  }
}

function renderDexDetailPane(entry) {
  const pane = document.getElementById('dexDetailPane');
  if (!pane || !entry) return;
  state.selectedDexId = entry.id;
  const primaryType = (entry.types && entry.types[0]) || 'normal';
  const tMeta = getTypeMeta(primaryType);
  const arch = ARCHETYPES[entry.archetype || resolveArchetype(entry)] || ARCHETYPES.speedster;
  const cost = entry.cost || resolvePokemonCost(entry, arch.id);
  const teraType = state.teraPreviewMap[entry.id];
  const teraMeta = teraType ? getTypeMeta(teraType) : null;
  const fighterObj = getPokemon(ensureBattleFighterFromDex(entry));
  const bondRec = getBondRecord(saveData, entry.id);
  const berries = getBondBerries(saveData);
  const eqItem = getHeldItem(getEquippedItemId(saveData, entry.id));

  const statsHtml = entry.stats
    ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:8px;font-size:10.5px;">
        <div style="background:var(--surface-inset);padding:5px;border-radius:8px;text-align:center;">HP <strong>${entry.stats.hp}</strong></div>
        <div style="background:var(--surface-inset);padding:5px;border-radius:8px;text-align:center;">攻擊 <strong>${entry.stats.atk}</strong></div>
        <div style="background:var(--surface-inset);padding:5px;border-radius:8px;text-align:center;">防禦 <strong>${entry.stats.def}</strong></div>
        <div style="background:var(--surface-inset);padding:5px;border-radius:8px;text-align:center;">特攻 <strong>${entry.stats.spa}</strong></div>
        <div style="background:var(--surface-inset);padding:5px;border-radius:8px;text-align:center;">特防 <strong>${entry.stats.spd}</strong></div>
        <div style="background:var(--surface-inset);padding:5px;border-radius:8px;text-align:center;">速度 <strong>${entry.stats.spe}</strong></div>
       </div>`
    : '';

  pane.innerHTML = `
    <div style="border-radius:18px;padding:16px;background:${(teraMeta || tMeta).grad};color:#fff;text-align:center;">
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:900;">
        <span>${entry.formBadge}</span>
        <span>Cost ${cost} · #${String(entry.speciesId || entry.id).padStart(4, '0')}</span>
      </div>
      <div id="dexDetailArtWrap" style="width:146px;height:146px;margin:8px auto;cursor:pointer;" title="點擊切換預覽 3D 動態精靈 / 高清官方插畫" class="${teraMeta ? 'aura-tera' : ''}">
        ${renderPokemonImgHtml(entry.id, entry.displayName, 'pkmn-alive')}
      </div>
      <div style="font-size:10px;opacity:0.85;">👆 點擊圖片預覽 3D 動態精靈動作</div>
      <h3 style="margin:4px 0;font-size:20px;font-weight:900;">${entry.displayName}</h3>
      <div style="display:flex;justify-content:center;gap:6px;flex-wrap:wrap;">
        ${(entry.types || [primaryType]).map((tk) => `<span class="type-chip" style="background:rgba(9,13,26,0.5);">${getTypeMeta(tk).icon} ${getTypeMeta(tk).name}</span>`).join('')}
        <span class="type-chip" style="background:rgba(9,13,26,0.68);">${arch.icon} ${arch.name}</span>
      </div>
    </div>
    <div style="margin-top:8px;padding:8px;border-radius:12px;background:var(--surface-inset);font-size:11px;color:var(--text-secondary);">
      <strong style="color:${arch.color};">${arch.icon} ${arch.name}</strong>：${arch.desc}
      ${statsHtml}
    </div>
    <div class="bond-panel">
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;font-weight:900;">
        <span style="color:#f472b6;">${bondRec.hearts} 親密度 Lv.${bondRec.level} · ${bondRec.title}</span>
        <span style="font-size:10.5px;color:var(--text-muted);">${bondRec.level >= 5 ? 'MAX' : `${bondRec.xp} / ${bondRec.nextXp} XP`}</span>
      </div>
      <div class="bond-bar-track"><div class="bond-bar-fill" style="width:${bondRec.pct}%;"></div></div>
      <div style="font-size:10px;color:var(--text-secondary);margin-bottom:7px;">
        ${bondRec.level >= 3
          ? `✨ 已解鎖動畫熱血彩蛋：咬牙留1HP (${Math.round(bondRec.endureChance * 100)}%) · 自解異常 (${Math.round(bondRec.cureChance * 100)}%) · 友情會心 (+${Math.round(bondRec.critBonus * 100)}%)`
          : '升到 Lv.3 即解鎖「咬緊牙關留1HP / 毅力自解異常 / 友情會心一擊」動畫名場面！'}
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
        <button id="btnDexPetBond" type="button" class="hud-pill-btn" style="justify-content:center;padding:7px 6px;border-color:#f472b6;font-size:11px;">🫳 摸頭 +12</button>
        <button id="btnDexFeedBerry" type="button" class="hud-pill-btn" style="justify-content:center;padding:7px 6px;border-color:#fb923c;font-size:11px;">🍓 餵果(${berries})</button>
        <button id="btnDexEquipItem" type="button" class="hud-pill-btn" style="justify-content:center;padding:7px 6px;border-color:#facc15;font-size:11px;">${eqItem ? `${eqItem.icon} ${eqItem.name}` : '🎒 持有道具'}</button>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px;">
      <button id="detailPickP1" type="button" class="hud-pill-btn" style="justify-content:center;padding:10px;border-color:#38bdf8;">💙 爸爸上場</button>
      <button id="detailPickP2" type="button" class="hud-pill-btn" style="justify-content:center;padding:10px;border-color:#fb7185;">❤️ 仔仔上場</button>
    </div>
    <button id="btnDexOpenSuperEncyc" type="button" class="sw2-btn-gold" style="width:100%;margin-top:8px;padding:10px;font-size:12.5px;">📖 睇完整超級百科（訓練家紀錄＋身高對比＋全形態）</button>
    <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;">
      <strong style="font-size:12px;">流派專屬技能（點擊朗讀）</strong>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
        ${fighterObj.moves.map((m) => `
          <button type="button" class="hud-pill-btn detail-speak-move" data-phrase="${entry.displayName}，${m.name}" style="justify-content:space-between;padding:7px 9px;">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${m.kind === 'ult' ? '★ ' : ''}${m.name}</span>
            <span style="color:#fb7185;flex-shrink:0;">-${m.dmg}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;

  pane.querySelector('#detailPickP1').addEventListener('click', () => {
    assignFighterToPlayer(1, ensureBattleFighterFromDex(entry));
    showToast(`💙 已幫爸爸派出「${entry.displayName}」！`);
    switchTab('battle');
  });
  pane.querySelector('#btnDexOpenSuperEncyc')?.addEventListener('click', () => {
    playSound('switch_ok');
    superEncycCtrl?.open(entry.id);
  });
  let dexPreviewAnim = false;
  pane.querySelector('#dexDetailArtWrap')?.addEventListener('click', () => {
    playSound('click');
    dexPreviewAnim = !dexPreviewAnim;
    const wrap = pane.querySelector('#dexDetailArtWrap');
    if (dexPreviewAnim) {
      const chain = getBattleSpriteChain(entry.id, { visualMode: 'animated', facing: 'front' });
      wrap.innerHTML = `<img src="${chain[0]}" data-urls="${chain.join('|')}" data-fb="0" data-battle-sprite="1" alt="${entry.displayName}" class="poke-art-img sprite-gif-alive" onerror="window.handlePokeImgError(this)" />`;
      showToast(`🎬 預覽「${entry.displayName}」3D 動態精靈！`);
    } else {
      wrap.innerHTML = renderPokemonImgHtml(entry.id, entry.displayName, 'pkmn-alive');
    }
  });
  pane.querySelector('#detailPickP2').addEventListener('click', () => {
    assignFighterToPlayer(2, ensureBattleFighterFromDex(entry));
    showToast(`❤️ 已幫仔仔派出「${entry.displayName}」！`);
    switchTab('battle');
  });
  pane.querySelector('#btnDexPetBond')?.addEventListener('click', () => {
    playSound('click');
    triggerHaptic('tap');
    const res = addBondXp(saveData, entry.id, 12);
    syncSave();
    const wrap = pane.querySelector('#dexDetailArtWrap');
    if (wrap) {
      wrap.style.position = 'relative';
      const heart = document.createElement('div');
      heart.className = 'bond-heart-float';
      heart.textContent = res.leveledUp ? '👑💖' : '💖';
      wrap.appendChild(heart);
    }
    if (res.leveledUp) {
      playSound('win');
      showToast(`🎉「${entry.displayName}」親密度升到 Lv.${res.after.level}（${res.after.title}）！`);
      if (state.announcerOn) speakText(`太好啦！${entry.displayName}嘅親密度升到 ${res.after.level} 級啦！`);
    } else {
      showToast(`🫳 摸摸「${entry.displayName}」個頭，好開心！親密度 +12`);
    }
    setTimeout(() => renderDexDetailPane(entry), 380);
  });
  pane.querySelector('#btnDexFeedBerry')?.addEventListener('click', () => {
    const left = getBondBerries(saveData);
    if (left <= 0) {
      showToast('🍓 親密樹果用晒啦！完成對戰或者小博士快問快答可以賺取更多樹果！');
      return;
    }
    playSound('heal');
    triggerHaptic('tap');
    adjustBondBerries(saveData, -1);
    const res = addBondXp(saveData, entry.id, 25);
    syncSave();
    showToast(res.leveledUp
      ? `🍓「${entry.displayName}」食得好滋味，親密度升到 Lv.${res.after.level}！`
      : `🍓 餵咗樹果俾「${entry.displayName}」！親密度 +25（剩 ${left - 1} 粒）`);
    if (res.leveledUp && state.announcerOn) speakText(`${entry.displayName}食完樹果好開心，親密度升到 ${res.after.level} 級！`);
    renderDexDetailPane(entry);
  });
  pane.querySelector('#btnDexEquipItem')?.addEventListener('click', () => {
    openHeldItemModal({ mode: 'dex', dexId: entry.id, name: entry.displayName });
  });
  pane.querySelectorAll('.detail-speak-move').forEach((b) => b.addEventListener('click', () => speakText(b.dataset.phrase)));

  // v5.5 Evolution Chain + Encyclopedia Lore Card inside Pokédex Detail Pane
  const encSlot = document.createElement('div');
  encSlot.id = 'dexDetailEncycSlot';
  encSlot.style.marginTop = '10px';
  pane.appendChild(encSlot);
  fetchPokemonEncyclopedia(entry.id, state.dexAllEntries).then((enc) => {
    if (!enc || state.selectedDexId !== entry.id) return;
    const renderSlot = (expanded) => {
      encSlot.innerHTML = renderEncyclopediaAndEvoHtml(enc, { currentDexId: entry.id, expanded });
      encSlot.querySelector('.btn-deploy-form')?.addEventListener('click', (ev) => {
        const depId = Number(ev.currentTarget.dataset.deployId || entry.id);
        const depName = ev.currentTarget.dataset.deployName || entry.displayName;
        const depEntry = state.dexAllEntries.find((x) => x.id === depId) || {
          id: depId, speciesId: enc.speciesId || depId, name: depName, displayName: depName, types: enc.types || ['normal'], formCategory: 'special', stats: enc.stats
        };
        assignFighterToPlayer(1, ensureBattleFighterFromDex(depEntry));
        showToast(`⚔️ 已派「${depName}」上場對戰！`);
        switchTab('battle');
      });
      encSlot.querySelector('.btn-speak-lore')?.addEventListener('click', (ev) => {
        playPokemonCry(entry.id);
        speakText(ev.currentTarget.dataset.loreText || enc.flavorText);
      });
      encSlot.querySelector('.btn-toggle-encyc')?.addEventListener('click', () => {
        playSound('click');
        renderSlot(!expanded);
      });
      encSlot.querySelectorAll('[data-evo-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const targetId = Number(btn.dataset.evoId);
          const targetName = btn.dataset.evoName || '';
          const hit = state.dexAllEntries.find((x) => x.id === targetId) || {
            id: targetId, speciesId: targetId, name: targetName, displayName: targetName, types: enc.types || ['normal'], formCategory: 'basic'
          };
          playSound('click');
          renderDexDetailPane(hit);
        });
      });
    };
    renderSlot(false);
  });
}

function renderDex() {
  const rawQ = state.dexSearch.trim();
  let filtered = state.dexAllEntries.filter((p) => {
    if (!state.dexExpandForms && state.dexFormFilter === 'all' && p.id >= 10001) return false;
    if (state.dexFormFilter === 'baseEvo') {
      if (!['basic', 'stage1', 'stage2'].includes(p.formCategory) || p.id >= 10001) return false;
    } else if (state.dexFormFilter === 'legendary') {
      if (!p.isLegendary && !p.isMythical) return false;
    } else if (state.dexFormFilter !== 'all') {
      if (p.formCategory !== state.dexFormFilter) return false;
    }
    if (state.dexFilter !== 'all' && !(p.types || []).includes(state.dexFilter)) return false;
    return true;
  });
  if (rawQ) {
    filtered = filtered
      .map((p) => ({ p, m: scorePokemonMatch(p, rawQ) }))
      .filter((x) => x.m.score > 0)
      .sort((a, b) => b.m.score - a.m.score || a.p.id - b.p.id)
      .map((x) => x.p);
  }

  const shown = filtered.slice(0, state.dexPageLimit);
  document.getElementById('dexCountText').textContent = `顯示 ${shown.length} / ${filtered.length} 隻寶可夢`;
  const listEl = document.getElementById('dexList');
  listEl.innerHTML = '';

  if (shown.length && (!state.selectedDexId || !shown.some((e) => e.id === state.selectedDexId))) {
    renderDexDetailPane(shown[0]);
  }

  shown.forEach((entry) => {
    const tMeta = getTypeMeta((entry.types && entry.types[0]) || 'normal');
    const arch = ARCHETYPES[entry.archetype || resolveArchetype(entry)] || ARCHETYPES.speedster;
    const cost = entry.cost || resolvePokemonCost(entry, arch.id);
    const card = document.createElement('div');
    card.className = 'glass-panel';
    card.style.padding = '10px';
    card.style.cursor = 'pointer';
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <div style="width:56px;height:56px;border-radius:14px;background:${tMeta.grad};padding:4px;flex-shrink:0;">
            ${renderPokemonImgHtml(entry.id, entry.displayName, 'w-full h-full')}
          </div>
          <div style="min-width:0;">
            <div style="font-size:10px;font-weight:900;color:var(--text-muted);">${entry.formBadge} · Cost ${cost} · #${String(entry.speciesId || entry.id).padStart(4, '0')}</div>
            <div style="font-size:14px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${entry.displayName}</div>
            <div style="display:flex;gap:4px;margin-top:3px;flex-wrap:wrap;">
              ${(entry.types || ['normal']).map((tk) => `<span class="type-chip" style="background:${getTypeMeta(tk).grad};font-size:9.5px;">${getTypeMeta(tk).icon} ${getTypeMeta(tk).name}</span>`).join('')}
              <span class="archetype-pill-sm" style="background:${arch.bg};color:${arch.color};border-color:${arch.border};">${arch.icon}${arch.short}</span>
            </div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
          <button type="button" class="hud-pill-btn dex-p1" style="padding:4px 9px;font-size:11px;">💙 爸用</button>
          <button type="button" class="hud-pill-btn dex-p2" style="padding:4px 9px;font-size:11px;">❤️ 仔用</button>
        </div>
      </div>
    `;
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      playSound('click');
      renderDexDetailPane(entry);
    });
    card.querySelector('.dex-p1').addEventListener('click', () => {
      playSound('click');
      assignFighterToPlayer(1, ensureBattleFighterFromDex(entry));
      showToast(`💙 爸爸派出「${entry.displayName}」！`);
      switchTab('battle');
    });
    card.querySelector('.dex-p2').addEventListener('click', () => {
      playSound('click');
      assignFighterToPlayer(2, ensureBattleFighterFromDex(entry));
      showToast(`❤️ 仔仔派出「${entry.displayName}」！`);
      switchTab('battle');
    });
    listEl.appendChild(card);
  });

  document.getElementById('btnDexLoadMore').classList.toggle('hidden', filtered.length <= state.dexPageLimit);
}

// ==================== MOVES LOOKUP VIEW ====================
function renderAllTypeButtons() {
  const grid = document.getElementById('allTypeGrid');
  if (!grid) return;
  grid.innerHTML = '';
  ALL_18_TYPES.forEach((t) => {
    const active = state.typeAllSelected === t.key;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'filter-pill';
    btn.style.textAlign = 'center';
    if (active) {
      btn.style.background = t.grad;
      btn.style.color = '#fff';
      btn.style.borderColor = '#fff';
    }
    btn.textContent = `${t.icon} ${t.name}`;
    btn.addEventListener('click', () => {
      playSound('click');
      state.typeAllSelected = t.key;
      renderAllTypeButtons();
      loadTypeAllData(t.key, false);
    });
    grid.appendChild(btn);
  });
}

function formatDamageClassBadge(damageClass, kind) {
  const dc = damageClass || (kind === 'status' ? 'status' : 'special');
  if (dc === 'physical') return '<span class="dmg-class-pill is-physical">💥 物理</span>';
  if (dc === 'status') return '<span class="dmg-class-pill is-status">🛡️ 變化</span>';
  return '<span class="dmg-class-pill is-special">✨ 特殊</span>';
}

const QUICK_MOVE_PKMN = [
  { id: 25, name: '皮卡丘' }, { id: 6, name: '噴火龍' }, { id: 658, name: '甲賀忍蛙' },
  { id: 384, name: '烈空坐' }, { id: 150, name: '超夢' }, { id: 143, name: '卡比獸' },
  { id: 888, name: '蒼響' }, { id: 1008, name: '密勒頓' }, { id: 3, name: '妙蛙花' }
];

function renderMoveQuickChips() {
  const box = document.getElementById('movePkmnQuickChips');
  if (!box) return;
  box.innerHTML = '';
  QUICK_MOVE_PKMN.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filter-pill ${state.moveLookupPkmnId === p.id ? 'is-active' : ''}`;
    btn.textContent = p.name;
    btn.addEventListener('click', () => {
      playSound('click');
      selectMoveLookupPokemon(p.id, p.name);
    });
    box.appendChild(btn);
  });
}

function searchPokemonCandidatesForMoveLookup(rawQuery) {
  const raw = (rawQuery || '').trim();
  if (!raw) return [];
  const seen = new Set();
  const matches = [];
  const consider = (item) => {
    if (!item || seen.has(item.id)) return;
    const m = scorePokemonMatch(item, raw);
    if (m.score > 0) {
      seen.add(item.id);
      matches.push({ ...item, _score: m.score, _matchType: m.matchType });
    }
  };

  POKEMON_LIST.forEach((p) => {
    consider({ id: p.dexId, name: p.name, displayName: p.name, en: p.en, types: p.types || [p.type] });
  });
  state.dexAllEntries.forEach((e) => {
    consider({ id: e.id, name: e.name, displayName: e.displayName || e.name, en: e.en, types: e.types || ['normal'] });
  });

  matches.sort((a, b) => b._score - a._score || a.id - b.id);
  return matches.slice(0, 10).map((m) => ({
    id: m.id,
    name: m.displayName || m.name,
    types: m.types,
    _score: m._score,
    _matchType: m._matchType,
    _prio: m._score >= 950 ? 0 : (m._score >= 640 ? 1 : 2)
  }));
}

function resolvePokemonForMoveLookup(rawQuery) {
  const candidates = searchPokemonCandidatesForMoveLookup(rawQuery);
  return candidates[0] || null;
}

function clearMoveLookupPokemon() {
  state.moveLookupPkmnId = null;
  state.moveLookupPkmnName = '';
  const inp = document.getElementById('movePkmnSearchInput');
  if (inp) inp.value = '';
  const cand = document.getElementById('movePkmnSearchCandidates');
  if (cand) { cand.innerHTML = ''; cand.classList.add('hidden'); }
  renderMoveQuickChips();
  renderMovesLookupView();
}

function selectMoveLookupPokemon(dexId, name, force = false) {
  state.moveLookupPkmnId = dexId;
  state.moveLookupPkmnName = name;
  const cand = document.getElementById('movePkmnSearchCandidates');
  if (cand) cand.classList.add('hidden');
  renderMoveQuickChips();
  loadPokemonMovesData(dexId, name, force);
}

function getBattle6MovesForDexId(dexId, fallbackName, fallbackTypes) {
  const preset = POKEMON_LIST.find((p) => p.dexId === dexId);
  if (preset) {
    return preset.moves.map((m, idx) => ({
      name: m.name,
      power: m.dmg,
      typeKey: preset.type,
      kind: m.kind,
      damageClass: idx % 2 === 0 ? 'physical' : 'special',
      isSignature: idx === 5,
      desc: m.desc,
      pokemon: [preset.name]
    }));
  }
  const dexEntry = state.dexAllEntries.find((e) => e.id === dexId) || {
    id: dexId,
    speciesId: dexId,
    name: fallbackName,
    displayName: fallbackName,
    types: fallbackTypes || ['normal'],
    formCategory: 'stage2'
  };
  const fid = ensureBattleFighterFromDex(dexEntry);
  const fighterObj = getPokemon(fid);
  return (fighterObj.moves || []).map((m, idx) => ({
    name: m.name,
    power: m.dmg,
    typeKey: fighterObj.type || (fallbackTypes && fallbackTypes[0]) || 'normal',
    kind: m.kind,
    damageClass: idx % 2 === 0 ? 'physical' : 'special',
    isSignature: idx === 5,
    desc: m.desc,
    pokemon: [fighterObj.name]
  }));
}

async function loadPokemonMovesData(dexId, name, force = false) {
  if (!dexId) {
    renderMovesLookupView();
    return;
  }
  if (!force && state.pkmnMovesCache[dexId] && state.pkmnMovesCache[dexId].source === 'live') {
    renderMovesLookupView();
    return;
  }
  if (!force) {
    const idbSaved = await readPkmnMovesCache(dexId);
    if (idbSaved && Array.isArray(idbSaved.moves) && idbSaved.moves.length) {
      state.pkmnMovesCache[dexId] = idbSaved;
      renderMovesLookupView();
      return;
    }
  }

  // Instant curated/battle-6 preview while live PokéAPI loads
  const preset = POKEMON_LIST.find((p) => p.dexId === dexId);
  const dexEntry = state.dexAllEntries.find((e) => e.id === dexId);
  const types = (preset && preset.types) || (dexEntry && dexEntry.types) || ['normal'];
  const primaryType = types[0] || 'normal';
  const battle6 = getBattle6MovesForDexId(dexId, name, types);

  state.pkmnMovesCache[dexId] = { source: 'fallback', name, dexId, types, moves: battle6 };
  renderMovesLookupView();

  try {
    const gqlQuery = `
      query GetPokemonRealMoves($id: Int!) {
        pokemon(where: { id: { _eq: $id } }, limit: 1) {
          id name
          pokemontypes(order_by: { slot: asc }) { type { name } }
          pokemonmoves(distinct_on: move_id, order_by: { move_id: asc }) {
            move {
              id name power
              type { name }
              movedamageclass { name }
              movenames(where: { language_id: { _in: [4, 12, 9] } }) { name language_id }
              moveflavortexts(where: { language_id: { _in: [4, 12] } }, limit: 1, order_by: { version_group_id: desc }) { flavor_text }
            }
          }
        }
      }
    `;
    const resp = await fetch('https://graphql.pokeapi.co/v1beta2', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: gqlQuery, variables: { id: dexId } })
    });
    if (!resp.ok) return;
    const json = await resp.json();
    const row = json.data?.pokemon?.[0];
    if (!row || !Array.isArray(row.pokemonmoves)) return;

    const liveTypes = (row.pokemontypes || []).map((t) => t.type?.name).filter(Boolean);
    const seenNames = new Set();
    const moves = [];
    row.pokemonmoves.forEach((pm) => {
      const m = pm.move;
      if (!m) return;
      const zhName = pickZhName(m.movenames, m.name);
      if (!zhName || seenNames.has(zhName)) return;
      seenNames.add(zhName);
      const power = typeof m.power === 'number' ? m.power : 0;
      const dc = m.movedamageclass?.name || (power === 0 ? 'status' : 'special');
      const mvType = m.type?.name || primaryType;
      const desc = (m.moveflavortexts?.[0]?.flavor_text || '').replace(/\s+/g, ' ').trim() || `${getTypeMeta(mvType).name}屬性官方招式`;
      moves.push({
        name: zhName,
        power,
        typeKey: mvType,
        damageClass: dc,
        kind: power === 0 ? 'status' : (power >= 80 ? 'ult' : 'normal'),
        isSignature: power >= 100 && liveTypes.includes(mvType),
        desc,
        pokemon: [name]
      });
    });

    moves.sort((a, b) => (b.power || 0) - (a.power || 0));
    if (moves.length) {
      const payload = { source: 'live', name, dexId, types: liveTypes.length ? liveTypes : types, moves };
      state.pkmnMovesCache[dexId] = payload;
      writePkmnMovesCache(dexId, payload);
      if (state.moveLookupPkmnId === dexId && state.moveLookupMode === 'byPkmn') {
        renderMovesLookupView();
      }
    }
  } catch (e) {}
}

async function loadTypeAllData(typeKey, force = false) {
  if (!force && state.typeAllCache[typeKey]) {
    renderMovesLookupView();
    return;
  }
  const fb = (FALLBACK_TYPE_MOVES[typeKey] || FALLBACK_TYPE_MOVES.normal).map((m) => ({
    ...m,
    typeKey,
    damageClass: m.kind === 'status' ? 'status' : 'special',
    isSignature: (m.pokemon || []).length <= 2 && m.power >= 70
  }));
  state.typeAllCache[typeKey] = { source: 'fallback', moves: fb };
  renderMovesLookupView();

  try {
    const gqlQuery = `
      query GetTypeMovesV2($typeName: String!) {
        pokemon(where: { is_default: { _eq: true }, pokemontypes: { type: { name: { _eq: $typeName } } } }) {
          id name pokemonspecy { pokemonspeciesnames(where: { language_id: { _in: [4, 12, 9] } }) { name language_id } }
        }
        move(where: { type: { name: { _eq: $typeName } } }, order_by: [{ power: desc_nulls_last }, { id: asc }]) {
          id name power
          movedamageclass { name }
          movenames(where: { language_id: { _in: [4, 12, 9] } }) { name language_id }
          moveflavortexts(where: { language_id: { _in: [4, 12] } }, limit: 1, order_by: { version_group_id: desc }) { flavor_text }
          pokemonmoves(distinct_on: pokemon_id, where: { pokemon: { is_default: { _eq: true }, pokemontypes: { type: { name: { _eq: $typeName } } } } }, order_by: { pokemon_id: asc }) { pokemon_id }
        }
      }
    `;
    const resp = await fetch('https://graphql.pokeapi.co/v1beta2', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: gqlQuery, variables: { typeName: typeKey } })
    });
    if (!resp.ok) return;
    const json = await resp.json();
    const pkmnMap = {};
    (json.data?.pokemon || []).forEach((p) => {
      pkmnMap[p.id] = pickZhName(p.pokemonspecy?.pokemonspeciesnames, p.name);
    });
    const moves = (json.data?.move || []).map((m) => {
      const power = typeof m.power === 'number' ? m.power : 0;
      const learners = [...new Set((m.pokemonmoves || []).map((pm) => pkmnMap[pm.pokemon_id]).filter(Boolean))];
      const dc = m.movedamageclass?.name || (power === 0 ? 'status' : 'special');
      return {
        name: pickZhName(m.movenames, m.name),
        power,
        typeKey,
        damageClass: dc,
        kind: power === 0 ? 'status' : (power >= 80 ? 'ult' : 'normal'),
        isSignature: learners.length > 0 && learners.length <= 3 && power >= 60,
        desc: (m.moveflavortexts?.[0]?.flavor_text || '').replace(/\s+/g, ' ').trim() || `${getTypeMeta(typeKey).name}屬性招式`,
        pokemon: learners
      };
    });
    if (moves.length) {
      state.typeAllCache[typeKey] = { source: 'live', moves };
      if (state.typeAllSelected === typeKey && state.moveLookupMode === 'byType') renderMovesLookupView();
    }
  } catch (e) {}
}

function setMoveLookupMode(mode) {
  state.moveLookupMode = mode;
  document.getElementById('btnMoveModeByPkmn').classList.toggle('is-active', mode === 'byPkmn');
  document.getElementById('btnMoveModeByType').classList.toggle('is-active', mode === 'byType');
  document.getElementById('moveLookupByPkmnBox').classList.toggle('hidden', mode !== 'byPkmn');
  document.getElementById('moveLookupByTypeBox').classList.toggle('hidden', mode !== 'byType');

  if (mode === 'byPkmn') {
    renderMoveQuickChips();
    if (state.moveLookupPkmnId) {
      loadPokemonMovesData(state.moveLookupPkmnId, state.moveLookupPkmnName, false);
    } else {
      renderMovesLookupView();
    }
  } else {
    renderAllTypeButtons();
    loadTypeAllData(state.typeAllSelected, false);
  }
}

function renderMoveDetailPane(move, typeInfo) {
  const pane = document.getElementById('moveDetailPane');
  if (!pane || !move) return;
  const mvType = getTypeMeta(move.typeKey || typeInfo.key);
  pane.innerHTML = `
    <div style="border-radius:16px;padding:14px;background:${mvType.grad};color:#fff;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;font-size:11px;font-weight:900;">
        <span>${mvType.icon} ${mvType.name}屬性 · ${move.kind === 'ult' ? '💥 絕招' : (move.kind === 'status' ? '✨ 變化招' : '⚔️ 普通招')}</span>
        ${move.isSignature ? '<span class="sig-gold-pill">🌟 專屬絕招</span>' : ''}
      </div>
      <h3 style="margin:6px 0 6px;font-size:20px;font-weight:900;">${move.name}</h3>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12.5px;font-weight:900;">
        <span>${move.power > 0 ? `官方威力：${move.power}` : '變化／輔助招式'}</span>
        ${formatDamageClassBadge(move.damageClass, move.kind)}
      </div>
    </div>
    <p style="font-size:13px;color:var(--text-secondary);line-height:1.6;">${move.desc}</p>
    <button id="btnDetailSpeakMove" type="button" class="hud-pill-btn active-gold" style="width:100%;justify-content:center;padding:10px;">🔊 廣東話朗讀招式</button>
    ${move.pokemon && move.pokemon.length ? `
      <div style="margin-top:12px;">
        <strong style="font-size:12px;display:block;margin-bottom:6px;">習得寶可夢（共 ${move.pokemon.length} 隻）</strong>
        <div style="display:flex;flex-wrap:wrap;gap:5px;max-height:240px;overflow-y:auto;">
          ${move.pokemon.map((nm) => `<span class="filter-pill" style="padding:4px 9px;">${nm}</span>`).join('')}
        </div>
      </div>
    ` : ''}
  `;
  pane.querySelector('#btnDetailSpeakMove').addEventListener('click', () => {
    const dcLabel = move.damageClass === 'physical' ? '物理' : (move.damageClass === 'status' ? '變化' : '特殊');
    speakText(`${mvType.name}屬性${dcLabel}招式，${move.name}${move.power > 0 ? `，官方威力${move.power}` : ''}`);
  });
}

function getSpeciesFormsForLookup(dexId) {
  const cur = state.dexAllEntries.find((e) => e.id === dexId);
  const spId = (cur && cur.speciesId) || dexId;
  const forms = state.dexAllEntries.filter((e) => e.speciesId === spId);
  const seen = new Set(forms.map((f) => f.id));
  const curated = OFFICIAL_TRANSFORM_FORMS[spId] || {};
  [...(curated.mega || []), ...(curated.gmax || []), ...(curated.tera || [])].forEach((cf) => {
    if (!seen.has(cf.id)) {
      seen.add(cf.id);
      forms.push({ id: cf.id, speciesId: spId, name: cf.name, displayName: cf.name, types: cf.types });
    }
  });
  return forms;
}

function renderMovesLookupView() {
  const list = document.getElementById('typeAllMovesList');
  const badgeEl = document.getElementById('typeAllStatusBadge');
  const statsEl = document.getElementById('typeAllStatsText');
  const pkmnHeader = document.getElementById('movePkmnHeaderCard');
  const subTabs = document.getElementById('movePkmnSubTabs');

  let rawMoves = [];
  let fallbackTypeInfo = getTypeMeta(state.typeAllSelected);

  if (state.moveLookupMode === 'byPkmn') {
    // Before locking onto a single Pokémon, show clean "Currently Battling + Popular" shortcut cards
    if (!state.moveLookupPkmnId) {
      if (pkmnHeader) pkmnHeader.innerHTML = '';
      if (subTabs) subTabs.classList.add('hidden');
      badgeEl.textContent = '🔍 揀選一隻寶可夢（或上方輸入／廣東話語音搜尋）';
      statsEl.textContent = '只顯示該精靈真實招式';

      const inBattleIds = new Set();
      const cards = [];
      [1, 2].forEach((slot) => {
        const f = state.fighters[slot];
        if (!f) return;
        const p = getPokemon(f.id);
        const id = f.overrideDexId || p.dexId;
        if (!inBattleIds.has(id)) {
          inBattleIds.add(id);
          cards.push({ id, name: f.overrideName || p.name, tag: slot === 1 ? '⚔️ 爸爸出戰中' : '⚔️ 仔仔出戰中', inBattle: true });
        }
      });
      const popular = [
        { id: 6, name: '噴火龍' }, { id: 25, name: '皮卡丘' }, { id: 658, name: '甲賀忍蛙' },
        { id: 727, name: '熾焰咆哮虎' }, { id: 150, name: '超夢' }, { id: 448, name: '路卡利歐' },
        { id: 384, name: '烈空坐' }, { id: 149, name: '快龍' }, { id: 1008, name: '密勒頓' },
        { id: 1017, name: '厄鬼椪' }, { id: 1024, name: '太樂巴戈斯' }, { id: 94, name: '耿鬼' }
      ];
      popular.forEach((p) => {
        if (!inBattleIds.has(p.id)) {
          inBattleIds.add(p.id);
          cards.push({ ...p, tag: '🔥 熱門捷徑', inBattle: false });
        }
      });

      list.innerHTML = `<div class="move-shortcut-grid">${cards.map((c) => `
        <button type="button" class="move-shortcut-card ${c.inBattle ? 'is-in-battle' : ''}" data-shortcut-id="${c.id}" data-shortcut-name="${c.name}">
          <span style="font-size:9.5px;font-weight:900;color:${c.inBattle ? '#fde047' : 'var(--text-muted)'};">${c.tag}</span>
          <div style="width:58px;height:58px;display:flex;align-items:center;justify-content:center;">
            ${renderPokemonImgHtml(c.id, c.name, 'w-full h-full')}
          </div>
          <strong style="font-size:13px;">${c.name}</strong>
          <span style="font-size:10px;color:var(--text-muted);">#${String(c.id).padStart(4, '0')}</span>
        </button>
      `).join('')}</div>`;
      list.querySelectorAll('.move-shortcut-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          playSound('click');
          selectMoveLookupPokemon(Number(btn.dataset.shortcutId), btn.dataset.shortcutName);
        });
      });
      return;
    }

    if (subTabs) {
      subTabs.classList.remove('hidden');
      subTabs.querySelectorAll('.pkmn-mv-subtab-btn').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.pkmnmvtab === state.moveLookupSubTab);
      });
    }

    const data = state.pkmnMovesCache[state.moveLookupPkmnId];
    if (!data) return;
    const battle6 = getBattle6MovesForDexId(data.dexId, data.name, data.types);
    const apiAll = data.moves || battle6;

    if (state.moveLookupSubTab === 'battle6') {
      rawMoves = battle6;
    } else if (state.moveLookupSubTab === 'ultOnly') {
      rawMoves = apiAll.filter((m) => (m.power || 0) >= 80 || m.isSignature || m.kind === 'ult');
      if (!rawMoves.length) rawMoves = battle6.filter((m) => m.kind === 'ult');
    } else {
      rawMoves = apiAll;
    }

    fallbackTypeInfo = getTypeMeta(data.types?.[0] || 'normal');
    badgeEl.textContent = `🔍 已鎖定「${data.name}」真實招式 · ${data.source === 'live' ? 'PokéAPI 已快取' : '即時實戰招式'}`;

    const speciesForms = getSpeciesFormsForLookup(data.dexId);
    const formsRowHtml = speciesForms.length > 1
      ? `<div class="filter-pill-row no-scrollbar" style="margin-top:8px;">
          ${speciesForms.map((fm) => `
            <button type="button" class="filter-pill move-form-switch-btn ${fm.id === data.dexId ? 'is-active' : ''}" data-form-id="${fm.id}" data-form-name="${fm.displayName || fm.name}" style="font-size:10.5px;padding:4px 9px;">
              ${fm.displayName || fm.name}
            </button>
          `).join('')}
        </div>`
      : '';

    if (pkmnHeader) {
      pkmnHeader.innerHTML = `
        <div style="padding:10px 12px;border-radius:15px;background:${fallbackTypeInfo.grad};color:#fff;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:10px;">
              <div style="width:56px;height:56px;border-radius:14px;background:rgba(9,13,26,0.35);padding:3px;flex-shrink:0;">
                ${renderPokemonImgHtml(data.dexId, data.name, 'w-full h-full')}
              </div>
              <div>
                <div style="font-size:16px;font-weight:900;">${data.name} <span style="font-size:11px;opacity:.85;">#${String(data.dexId).padStart(4, '0')}</span></div>
                <div style="display:flex;gap:4px;margin-top:3px;flex-wrap:wrap;">
                  ${(data.types || ['normal']).map((tk) => `<span class="type-chip" style="background:rgba(9,13,26,0.5);font-size:10px;">${getTypeMeta(tk).icon} ${getTypeMeta(tk).name}</span>`).join('')}
                </div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <button id="btnMoveOpenSuperEncyc" type="button" class="stage-mini-btn" style="background:linear-gradient(135deg,#ffd43b,#f59e0b);border-color:#fef08a;color:#090d1a;font-weight:900;">📖 睇完整百科簡介</button>
              <button id="btnMoveHeaderSpeak" type="button" class="hud-icon-btn" style="background:rgba(9,13,26,0.45);color:#fff;" title="朗讀精靈名稱">🔊</button>
              <button id="btnClearMoveLookup" type="button" class="stage-mini-btn" style="background:rgba(9,13,26,0.55);border-color:rgba(255,255,255,0.45);color:#fff;">✕ 換查另一隻</button>
            </div>
          </div>
          ${formsRowHtml}
        </div>
        <div id="movePkmnEncycSlot" style="margin-top:8px;display:flex;flex-direction:column;gap:8px;"></div>
      `;
      pkmnHeader.querySelector('#btnMoveOpenSuperEncyc')?.addEventListener('click', () => {
        playSound('switch_ok');
        superEncycCtrl?.open(data.dexId);
      });
      pkmnHeader.querySelector('#btnMoveHeaderSpeak')?.addEventListener('click', () => {
        playPokemonCry(data.dexId);
        speakText(data.name);
      });
      pkmnHeader.querySelector('#btnClearMoveLookup')?.addEventListener('click', () => {
        playSound('click');
        clearMoveLookupPokemon();
      });
      pkmnHeader.querySelectorAll('.move-form-switch-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          playSound('click');
          selectMoveLookupPokemon(Number(btn.dataset.formId), btn.dataset.formName);
        });
      });

      // v5.5 Hydrate Bidirectional Evolution Family Chain + Collapsible Encyclopedia Lore Card
      const encSlot = pkmnHeader.querySelector('#movePkmnEncycSlot');
      if (encSlot) {
        const targetId = data.dexId;
        fetchPokemonEncyclopedia(targetId, state.dexAllEntries).then((enc) => {
          if (!enc || state.moveLookupPkmnId !== targetId || state.moveLookupMode !== 'byPkmn') return;
          const drawEncyc = (expanded) => {
            encSlot.innerHTML = renderEncyclopediaAndEvoHtml(enc, { currentDexId: targetId, expanded });
            encSlot.querySelector('.btn-deploy-form')?.addEventListener('click', (ev) => {
              const depId = Number(ev.currentTarget.dataset.deployId || targetId);
              const depName = ev.currentTarget.dataset.deployName || enc.displayName;
              const depEntry = state.dexAllEntries.find((x) => x.id === depId) || {
                id: depId, speciesId: enc.speciesId || depId, name: depName, displayName: depName, types: enc.types || ['normal'], formCategory: 'special', stats: enc.stats
              };
              assignFighterToPlayer(1, ensureBattleFighterFromDex(depEntry));
              showToast(`⚔️ 已派「${depName}」上場對戰！`);
              switchTab('battle');
            });
            encSlot.querySelector('.btn-speak-lore')?.addEventListener('click', (ev) => {
              playPokemonCry(targetId);
              speakText(ev.currentTarget.dataset.loreText || enc.flavorText);
            });
            encSlot.querySelector('.btn-toggle-encyc')?.addEventListener('click', () => {
              playSound('click');
              drawEncyc(!expanded);
            });
            encSlot.querySelectorAll('[data-evo-id]').forEach((btn) => {
              btn.addEventListener('click', () => {
                playSound('click');
                const nextId = Number(btn.dataset.evoId);
                const nextName = btn.dataset.evoName || '';
                if (nextId && nextId !== state.moveLookupPkmnId) {
                  selectMoveLookupPokemon(nextId, nextName);
                }
              });
            });
          };
          drawEncyc(false);
        });
      }
    }
  } else {
    if (subTabs) subTabs.classList.add('hidden');
    const data = state.typeAllCache[state.typeAllSelected];
    if (!data) return;
    rawMoves = data.moves || [];
    fallbackTypeInfo = getTypeMeta(state.typeAllSelected);
    badgeEl.textContent = `${fallbackTypeInfo.icon} ${fallbackTypeInfo.name}屬性 · ${data.source === 'live' ? '全球圖鑑連線' : '離線精選'}`;
  }

  const q = state.moveLookupMode === 'byType' ? state.typeAllSearch.trim().toLowerCase() : '';
  const filtered = rawMoves.filter((m) => {
    if (state.moveLookupMode === 'byType' && state.typeAllKind !== 'all' && m.kind !== state.typeAllKind) return false;
    if (!q) return true;
    return m.name.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q) || (m.pokemon || []).some((p) => p.toLowerCase().includes(q));
  });

  statsEl.textContent = `共 ${filtered.length} 招`;
  list.innerHTML = '';

  if (filtered.length) renderMoveDetailPane(filtered[0], fallbackTypeInfo);

  filtered.slice(0, 75).forEach((m) => {
    const mvType = getTypeMeta(m.typeKey || fallbackTypeInfo.key);
    const card = document.createElement('div');
    card.className = 'glass-panel';
    card.style.padding = '10px 12px';
    card.style.cursor = 'pointer';
    if (m.isSignature) card.style.borderColor = 'rgba(250,204,21,0.72)';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
          <span class="type-chip" style="background:${mvType.grad};font-size:9.5px;">${mvType.icon}${mvType.name}</span>
          <strong style="font-size:14px;color:${m.kind === 'ult' ? '#f59e0b' : 'var(--text-primary)'};">${m.kind === 'ult' ? '★ ' : ''}${m.name}</strong>
          ${formatDamageClassBadge(m.damageClass, m.kind)}
          ${m.isSignature ? '<span class="sig-gold-pill">🌟 專屬絕招</span>' : ''}
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <span style="font-size:12px;font-weight:900;color:#fb7185;">${m.power > 0 ? `威力 ${m.power}` : '變化'}</span>
          <button type="button" class="hud-icon-btn speak-mv" style="width:28px;height:28px;" title="廣東話朗讀">🔊</button>
        </div>
      </div>
      <p style="margin:5px 0 6px;font-size:11.5px;color:var(--text-muted);">${m.desc}</p>
      ${state.moveLookupMode === 'byType' && m.pokemon?.length ? `
        <div style="display:flex;flex-wrap:wrap;gap:4px;">
          ${m.pokemon.slice(0, 6).map((nm) => `<span style="font-size:10.5px;padding:2px 7px;border-radius:999px;background:var(--surface-inset);border:1px solid var(--border-subtle);">${nm}</span>`).join('')}
          ${m.pokemon.length > 6 ? `<span style="font-size:10.5px;color:#f59e0b;font-weight:800;">+${m.pokemon.length - 6} 隻</span>` : ''}
        </div>
      ` : ''}
    `;
    card.addEventListener('click', (e) => {
      if (e.target.closest('.speak-mv')) {
        speakText(`${m.name}${m.power > 0 ? `，威力${m.power}` : '，變化招式'}`);
        return;
      }
      renderMoveDetailPane(m, mvType);
    });
    list.appendChild(card);
  });
}

function renderTypeAllMoves() {
  renderMovesLookupView();
}

// ==================== STAGE 4: 18-TYPE CHART MODAL & GYM BADGES STATS WALL ====================
function openTypeChartModal() {
  playSound('click');
  const activeP = getPokemon(state.fighters[state.turn].id);
  state.typeChartSelected = activeP.type || 'fire';
  renderTypeChartModal();
  document.getElementById('typeChartModal').classList.remove('hidden');
}

function renderTypeChartModal() {
  const p1 = getPokemon(state.fighters[1].id);
  const p2 = getPokemon(state.fighters[2].id);
  const t1 = getTypeMeta(p1.type);
  const t2 = getTypeMeta(p2.type);
  const e12 = getEffectiveness(p1.type, p2.types || p2.type);
  const e21 = getEffectiveness(p2.type, p1.types || p1.type);

  document.getElementById('typeChartLiveBanner').innerHTML = `
    <div><strong>⚔️ 目前場上屬性相剋：</strong></div>
    <div>💙 爸爸 ${p1.name} (${t1.icon}${t1.name}) 打 ❤️ ${p2.name}：<strong>×${e12.mult} ${e12.label || '一般傷害'}</strong></div>
    <div>❤️ 仔仔 ${p2.name} (${t2.icon}${t2.name}) 打 💙 ${p1.name}：<strong>×${e21.mult} ${e21.label || '一般傷害'}</strong></div>
  `;

  const grid = document.getElementById('typeChartPickerGrid');
  grid.innerHTML = '';
  ALL_18_TYPES.forEach((t) => {
    const active = state.typeChartSelected === t.key;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'filter-pill';
    btn.style.padding = '6px 3px';
    btn.style.fontSize = '10.5px';
    btn.style.textAlign = 'center';
    if (active) {
      btn.style.background = t.grad;
      btn.style.color = '#fff';
      btn.style.borderColor = '#facc15';
    }
    btn.textContent = `${t.icon}${t.name}`;
    btn.addEventListener('click', () => {
      playSound('click');
      state.typeChartSelected = t.key;
      renderTypeChartModal();
    });
    grid.appendChild(btn);
  });

  const info = getTypeChartAnalysis(state.typeChartSelected);
  const pillList = (arr) =>
    arr.length
      ? arr.map((x) => `<span class="type-chip" style="background:${x.grad};font-size:10.5px;">${x.icon} ${x.name}</span>`).join('')
      : '<span style="font-size:11px;color:var(--text-muted);">無</span>';

  document.getElementById('typeChartDetailBox').innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;">
      <span class="type-chip" style="background:${info.meta.grad};font-size:13px;padding:4px 12px;">${info.meta.icon} ${info.meta.name}屬性</span>
      <span style="font-size:11.5px;color:var(--text-muted);">攻擊與防守相剋一覽</span>
    </div>
    <div>
      <div style="font-size:11.5px;font-weight:900;color:#4ade80;margin-bottom:4px;">🔥 進攻剋制（效果絕佳 ×1.35）：</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;">${pillList(info.strongAgainst)}</div>
    </div>
    <div>
      <div style="font-size:11.5px;font-weight:900;color:#fb7185;margin-bottom:4px;">⚠️ 防守弱點（被以下屬性剋制，要小心！）：</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;">${pillList(info.weakAgainst)}</div>
    </div>
    <div>
      <div style="font-size:11.5px;font-weight:900;color:#38bdf8;margin-bottom:4px;">🛡️ 進攻減傷（對手抵抗 ×0.78）：</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;">${pillList(info.resistedBy)}</div>
    </div>
  `;
}

function openBadgesModal() {
  playSound('click');
  renderBadgesModal();
  document.getElementById('badgesModal').classList.remove('hidden');
}

function renderBadgesModal() {
  const dadAce = getAcePokemon(state.scores.aceCounts?.[1]);
  const kidAce = getAcePokemon(state.scores.aceCounts?.[2]);
  const summary = document.getElementById('statsWallSummary');

  const renderAceBox = (label, color, wins, streak, bestStreak, ace) => `
    <div style="border-radius:16px;padding:11px;background:var(--surface-inset);border:1.5px solid ${color};display:flex;flex-direction:column;gap:6px;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong style="font-size:13px;color:${color};">${label}</strong>
        <span style="font-size:18px;font-weight:900;">${wins} 勝</span>
      </div>
      <div style="font-size:11px;color:var(--text-muted);">目前連勝：<strong>${streak}</strong> · 最高連勝：<strong>${bestStreak}</strong></div>
      <div style="display:flex;align-items:center;gap:7px;padding-top:5px;border-top:1px solid var(--border-subtle);">
        ${ace
          ? `<div style="width:36px;height:36px;border-radius:10px;background:${getTypeMeta(ace.type).grad};padding:2px;">${renderPokemonImgHtml(ace.dexId, ace.name, 'w-full h-full')}</div>
             <div style="font-size:11px;"><div style="font-weight:900;">王牌：${ace.name}</div><div style="color:var(--text-muted);">出戰 ${ace.uses} 場</div></div>`
          : '<div style="font-size:11px;color:var(--text-muted);">完成對戰後自動記錄王牌精靈！</div>'}
      </div>
    </div>
  `;

  summary.innerHTML =
    renderAceBox('💙 爸爸 P1', '#38bdf8', state.scores[1] || 0, state.scores.streak?.[1] || 0, state.scores.bestStreak?.[1] || 0, dadAce) +
    renderAceBox('❤️ 仔仔 P2', '#fb7185', state.scores[2] || 0, state.scores.streak?.[2] || 0, state.scores.bestStreak?.[2] || 0, kidAce);

  const unlockedSet = new Set(state.unlockedBadges || []);
  document.getElementById('badgeUnlockCount').textContent = `${unlockedSet.size} / ${GYM_BADGES.length} 已解鎖`;

  const grid = document.getElementById('gymBadgesGrid');
  grid.innerHTML = '';
  GYM_BADGES.forEach((b) => {
    const unlocked = unlockedSet.has(b.id);
    const card = document.createElement('div');
    card.className = `gym-badge-card ${unlocked ? 'is-unlocked' : 'is-locked'}`;
    card.innerHTML = `
      <div style="font-size:26px;line-height:1;flex-shrink:0;">${b.icon}</div>
      <div style="min-width:0;">
        <div style="font-size:12.5px;font-weight:900;color:${unlocked ? '#facc15' : 'var(--text-primary)'};">${b.name}</div>
        <div style="font-size:10px;color:var(--text-muted);margin-top:2px;">${unlocked ? '✅ 已解鎖' : b.cond}</div>
      </div>
    `;
    grid.appendChild(card);
  });
}

// ==================== CLASSIFY / TEAMS VIEW ====================
function updateTeamCounts() {
  document.getElementById('dadTeamCount').textContent = state.dadTeam.length;
  document.getElementById('kidTeamCount').textContent = state.kidTeam.length;
}

function toggleTeamMember(teamKey, entry) {
  const arr = teamKey === 'dad' ? state.dadTeam : state.kidTeam;
  const idx = arr.findIndex((x) => x.id === entry.id);
  if (idx >= 0) {
    arr.splice(idx, 1);
    showToast(`已移除「${entry.displayName || entry.name}」`);
  } else {
    arr.push({ id: entry.id, name: entry.displayName || entry.name, types: entry.types || ['normal'] });
    showToast(`已加入${teamKey === 'dad' ? '爸爸隊 💙' : '仔仔隊 ❤️'}！`);
  }
  syncSave();
  updateTeamCounts();
  renderClassifyGrid();
}

function renderClassifyGrid() {
  updateTeamCounts();
  const q = state.classifySearch.trim().toLowerCase();
  const pool = q ? state.dexAllEntries : (state.classifyMode === 'dad' ? (state.dadTeam.length ? state.dadTeam : state.dexAllEntries.slice(0, 14)) : (state.kidTeam.length ? state.kidTeam : state.dexAllEntries.slice(0, 14)));
  const filtered = pool.filter((p) => !q || (p.displayName || p.name).toLowerCase().includes(q));
  const grid = document.getElementById('classifyGrid');
  grid.innerHTML = '';

  filtered.slice(0, 30).forEach((item) => {
    const tMeta = getTypeMeta((item.types && item.types[0]) || 'normal');
    const inDad = state.dadTeam.some((x) => x.id === item.id);
    const inKid = state.kidTeam.some((x) => x.id === item.id);
    const card = document.createElement('div');
    card.className = 'glass-panel';
    card.style.padding = '10px';
    card.style.textAlign = 'center';
    card.innerHTML = `
      <div style="width:76px;height:76px;margin:0 auto 6px;border-radius:16px;background:${tMeta.grad};padding:6px;">
        ${renderPokemonImgHtml(item.id, item.displayName || item.name, 'w-full h-full')}
      </div>
      <div style="font-size:13px;font-weight:900;margin-bottom:6px;">${item.displayName || item.name}</div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;">
        <button type="button" class="hud-pill-btn cls-dad" style="justify-content:center;padding:5px;font-size:10.5px;${inDad ? 'background:#38bdf8;color:#082f49;' : ''}">${inDad ? '✓ 爸隊' : '+ 爸隊'}</button>
        <button type="button" class="hud-pill-btn cls-kid" style="justify-content:center;padding:5px;font-size:10.5px;${inKid ? 'background:#f43f5e;color:#fff;' : ''}">${inKid ? '✓ 仔隊' : '+ 仔隊'}</button>
      </div>
    `;
    card.querySelector('.cls-dad').addEventListener('click', () => toggleTeamMember('dad', item));
    card.querySelector('.cls-kid').addEventListener('click', () => toggleTeamMember('kid', item));
    grid.appendChild(card);
  });
}

// ==================== PICKER MODAL (5 ARCHETYPE FILTERS + SAVED TEAM LOADER) ====================
function openPicker(playerNum, slotIdx = null) {
  playSound('click');
  state.pickerTarget = playerNum;
  state.pickerSlotIndex = typeof slotIdx === 'number' ? slotIdx : null;
  state.pickerLimit = 36;
  document.getElementById('pickerTitle').textContent = `幫 ${playerNum === 1 ? '爸爸 (P1)' : '仔仔 (P2)'} 揀選寶可夢`;
  const loadBtn = document.getElementById('btnPickerLoadSavedTeam');
  if (loadBtn) {
    loadBtn.textContent = playerNum === 1
      ? `💙 一鍵載入爸爸隊 (${state.dadTeam.length})`
      : `❤️ 一鍵載入仔仔隊 (${state.kidTeam.length})`;
  }
  renderPickerArchetypePills();
  renderPickerPills();
  renderPickerGrid();
  document.getElementById('pickerModal').classList.remove('hidden');
}

function renderPickerArchetypePills() {
  const box = document.getElementById('pickerArchetypeFilters');
  if (!box) return;
  box.innerHTML = '';
  const items = [
    { key: 'all', label: '🌟 全部流派' },
    ...Object.values(ARCHETYPES).map((a) => ({ key: a.id, label: `${a.icon} ${a.short}` }))
  ];
  items.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filter-pill ${state.pickerArchetype === item.key ? 'is-active' : ''}`;
    btn.textContent = item.label;
    btn.addEventListener('click', () => {
      state.pickerArchetype = item.key;
      renderPickerArchetypePills();
      renderPickerGrid();
    });
    box.appendChild(btn);
  });
}

function renderPickerPills() {
  const box = document.getElementById('pickerTypeFilters');
  box.innerHTML = '';
  [{ key: 'all', label: '🌟 全屬性' }, ...ALL_18_TYPES.map((t) => ({ key: t.key, label: `${t.icon} ${t.name}` }))].forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filter-pill ${state.pickerFilter === item.key ? 'is-active' : ''}`;
    btn.textContent = item.label;
    btn.addEventListener('click', () => {
      state.pickerFilter = item.key;
      renderPickerPills();
      renderPickerGrid();
    });
    box.appendChild(btn);
  });
}

function renderPickerGrid() {
  const seen = new Set();
  const combined = [];
  POKEMON_LIST.forEach((p) => {
    seen.add(p.dexId);
    combined.push({
      id: p.dexId,
      speciesId: p.dexId,
      rosterId: p.id,
      name: p.name,
      displayName: p.name,
      en: p.en,
      types: p.types || [p.type],
      archetype: p.archetype,
      cost: p.cost,
      formBadge: `${ARCHETYPES[p.archetype].icon} ${ARCHETYPES[p.archetype].short}`
    });
  });
  state.dexAllEntries.forEach((e) => {
    if (!seen.has(e.id)) {
      seen.add(e.id);
      const archId = e.archetype || resolveArchetype(e);
      combined.push({
        ...e,
        archetype: archId,
        cost: e.cost || resolvePokemonCost(e, archId)
      });
    }
  });

  const rawQ = state.pickerSearch.trim();
  let filtered = combined.filter((p) => {
    if (state.pickerArchetype !== 'all' && p.archetype !== state.pickerArchetype) return false;
    if (state.pickerFilter !== 'all' && !(p.types || []).includes(state.pickerFilter)) return false;
    return true;
  });
  if (rawQ) {
    filtered = filtered
      .map((p) => ({ p, m: scorePokemonMatch(p, rawQ) }))
      .filter((x) => x.m.score > 0)
      .sort((a, b) => b.m.score - a.m.score || a.p.id - b.p.id)
      .map((x) => x.p);
  }

  const grid = document.getElementById('pickerGrid');
  grid.innerHTML = '';
  filtered.slice(0, state.pickerLimit).forEach((entry) => {
    const tMeta = getTypeMeta((entry.types && entry.types[0]) || 'normal');
    const arch = ARCHETYPES[entry.archetype] || ARCHETYPES.speedster;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'move-btn';
    btn.style.setProperty('--move-accent', tMeta.hex);
    btn.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;">
        <div style="width:46px;height:46px;border-radius:12px;background:${tMeta.grad};padding:3px;flex-shrink:0;">
          ${renderPokemonImgHtml(entry.id, entry.displayName, 'w-full h-full')}
        </div>
        <div style="min-width:0;flex:1;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <span class="move-name">${entry.displayName}</span>
            <span class="cost-pill">C${entry.cost || 3}</span>
          </div>
          <div style="font-size:10px;color:${arch.color};font-weight:800;margin-top:2px;">${arch.icon} ${arch.short}</div>
        </div>
      </div>
    `;
    btn.addEventListener('click', () => {
      playSound('click');
      triggerHaptic('tap');
      assignFighterToPlayer(state.pickerTarget, entry.rosterId || ensureBattleFighterFromDex(entry), state.pickerSlotIndex, true);
      document.getElementById('pickerModal').classList.add('hidden');
      renderBattle();
    });
    grid.appendChild(btn);
  });

  document.getElementById('btnPickerLoadMore').classList.toggle('hidden', filtered.length <= state.pickerLimit);
}

// ==================== VOICE SEARCH ====================
function openVoiceModal(target) {
  voiceTarget = target;
  document.getElementById('voiceModal').classList.remove('hidden');
}

function startVoiceSearch() {
  const statusEl = document.getElementById('voiceStatusText');
  if (window.PokeArenaNative && typeof window.PokeArenaNative.startVoiceSearch === 'function') {
    statusEl.textContent = '🎤 正在聆聽廣東話...';
    window.PokeArenaNative.startVoiceSearch('zh-HK');
    return;
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    statusEl.textContent = '此瀏覽器不支援直接語音輸入，可直接喺下方輸入俗稱！';
    return;
  }
  const rec = new SR();
  rec.lang = 'zh-HK';
  rec.interimResults = false;
  statusEl.textContent = '🎤 聆聽中... 請講出寶可夢名！';
  rec.onresult = (ev) => {
    const text = ev.results[0][0].transcript;
    document.getElementById('voiceManualInput').value = text;
    handleVoiceQuery(text);
  };
  rec.onerror = () => { statusEl.textContent = '未能聽到語音，請再試一次或直接輸入！'; };
  rec.start();
}

function handleVoiceQuery(raw) {
  const q = normalizeSpokenQuery(raw);
  if (!q) return;
  if (voiceTarget === 'wsName') {
    const cleanName = (raw || '').trim().replace(/[。，、！？!?,.\s]+/g, '').slice(0, 18);
    if (cleanName) {
      document.getElementById('wsNameInput').value = cleanName;
      showToast(`🎤 招式命名為：「${cleanName}」！`);
    }
    document.getElementById('voiceModal').classList.add('hidden');
    return;
  }
  if (voiceTarget === 'dex') {
    state.dexSearch = q;
    document.getElementById('dexSearchInput').value = q;
    document.getElementById('voiceModal').classList.add('hidden');
    renderDex();
    return;
  }
  if (voiceTarget === 'picker') {
    state.pickerSearch = q;
    document.getElementById('pickerSearchInput').value = q;
    document.getElementById('voiceModal').classList.add('hidden');
    renderPickerGrid();
    return;
  }
  if (voiceTarget === 'movePkmn') {
    const hit = resolvePokemonForMoveLookup(q);
    document.getElementById('movePkmnSearchInput').value = hit ? hit.name : q;
    document.getElementById('voiceModal').classList.add('hidden');
    if (hit) {
      selectMoveLookupPokemon(hit.id, hit.name);
      showToast(`🔍 已極速載入「${hit.name}」全部真實招式！`);
    } else {
      showToast(`搵唔到「${q}」，試下講「比卡超」或「噴火龍」！`);
    }
    return;
  }
  if (voiceTarget === 'typeAll') {
    state.typeAllSearch = q;
    document.getElementById('typeAllSearchInput').value = q;
    document.getElementById('voiceModal').classList.add('hidden');
    renderMovesLookupView();
    return;
  }

  // v5.7 Unified Fuzzy & Phonetic Candidate Search inside Top Voice Modal (Never cold "not found"!)
  const seenIds = new Set();
  const pool = [];
  const pushPool = (item) => {
    if (!item || seenIds.has(item.id)) return;
    seenIds.add(item.id);
    pool.push(item);
  };
  POKEMON_LIST.forEach((p) => pushPool({
    id: p.dexId, speciesId: p.dexId, name: p.name, displayName: p.name, en: p.en,
    types: p.types || [p.type], formBadge: '⚔️ 人氣王牌'
  }));
  state.dexAllEntries.forEach((e) => pushPool(e));

  const ranked = pool
    .map((entry) => ({ entry, m: scorePokemonMatch(entry, raw) }))
    .filter((x) => x.m.score > 0)
    .sort((a, b) => b.m.score - a.m.score || a.entry.id - b.entry.id)
    .slice(0, 5);

  const box = document.getElementById('voiceResultsBox');
  const statusEl = document.getElementById('voiceStatusText');
  box.innerHTML = '';
  if (!ranked.length) {
    statusEl.textContent = `搵唔到「${raw}」，試下講「比卡超」、「池塘霸主」、「劈斬將軍」或「噴火龍」！`;
    return;
  }
  const exactHit = ranked[0].m.score >= 950;
  statusEl.textContent = exactHit
    ? `✅ 精準搵到「${ranked[0].entry.displayName}」（共 ${ranked.length} 個相關結果）`
    : `🔍 幫你搵到最接近「${raw}」嘅前 ${ranked.length} 隻候選寶可夢：`;
  speakText(`搵到${ranked[0].entry.displayName}`);

  ranked.forEach(({ entry, m }) => {
    const tMeta = getTypeMeta((entry.types && entry.types[0]) || 'normal');
    const row = document.createElement('div');
    row.className = 'glass-panel';
    row.style.padding = '9px 10px';
    row.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:7px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <div style="width:46px;height:46px;border-radius:12px;background:${tMeta.grad};padding:3px;flex-shrink:0;">
              ${renderPokemonImgHtml(entry.id, entry.displayName, 'w-full h-full')}
            </div>
            <div style="min-width:0;">
              <div style="font-size:14px;font-weight:900;">${entry.displayName} <span style="font-size:10.5px;opacity:.75;">#${String(entry.id).padStart(4, '0')}</span></div>
              <div style="font-size:10.5px;color:var(--text-muted);">${entry.formBadge || ''} ${m.matchType === 'phonetic' || m.matchType === 'fuzzy' ? '· 近似推薦' : ''}</div>
            </div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;">
          <button type="button" class="hud-pill-btn active-gold v-encyc" style="justify-content:center;padding:6px 4px;font-size:11px;">📖 睇百科</button>
          <button type="button" class="hud-pill-btn v-moves" style="justify-content:center;padding:6px 4px;font-size:11px;">⚡ 查招式</button>
          <button type="button" class="hud-pill-btn vp1" style="justify-content:center;padding:6px 4px;font-size:11px;border-color:#38bdf8;">💙 爸上場</button>
          <button type="button" class="hud-pill-btn vp2" style="justify-content:center;padding:6px 4px;font-size:11px;border-color:#fb7185;">❤️ 仔上場</button>
        </div>
      </div>
    `;
    row.querySelector('.v-encyc').addEventListener('click', () => {
      document.getElementById('voiceModal').classList.add('hidden');
      superEncycCtrl?.open(entry.id);
    });
    row.querySelector('.v-moves').addEventListener('click', () => {
      document.getElementById('voiceModal').classList.add('hidden');
      switchTab('typeAll');
      setMoveLookupMode('byPkmn');
      selectMoveLookupPokemon(entry.id, entry.displayName);
    });
    row.querySelector('.vp1').addEventListener('click', () => {
      assignFighterToPlayer(1, ensureBattleFighterFromDex(entry));
      document.getElementById('voiceModal').classList.add('hidden');
      switchTab('battle');
    });
    row.querySelector('.vp2').addEventListener('click', () => {
      assignFighterToPlayer(2, ensureBattleFighterFromDex(entry));
      document.getElementById('voiceModal').classList.add('hidden');
      switchTab('battle');
    });
    box.appendChild(row);
  });
}

// ==================== JSON BACKUP IMPORT / EXPORT ====================
function importSaveFromText(raw) {
  try {
    const parsed = JSON.parse(raw);
    const merged = mergeSaveData(saveData, parsed);
    Object.assign(saveData, merged);
    persistSaveData(saveData);
    state.scores = { ...state.scores, ...merged.scores };
    state.unlockedBadges = Array.isArray(merged.badges) ? merged.badges.slice() : [];
    state.dadTeam = merged.teams.dad;
    state.kidTeam = merged.teams.kid;
    applyTheme(merged.settings.theme);
    selectArenaScene(merged.settings.sceneId, true);
    renderBattle();
    renderClassifyGrid();
    renderBadgesModal();
    showToast('✅ 已成功匯入完整 JSON 備份（隊伍、戰績、徽章、設定）！');
  } catch (e) {
    showToast('❌ JSON 備份檔案格式無效');
  }
}

function triggerImportSave() {
  if (window.PokeArenaNative && typeof window.PokeArenaNative.requestImportSaveJson === 'function') {
    window.PokeArenaNative.requestImportSaveJson();
    return;
  }
  document.getElementById('jsonImportInput').click();
}

// ==================== TAB & COMMAND DECK NAVIGATION ====================
function switchTab(tab) {
  const normalized = tab === 'classify' ? 'honors' : tab;
  state.activeTab = normalized;
  document.body.classList.toggle('is-battle-tab', normalized === 'battle');
  if (normalized !== 'battle' && state.bigArena) {
    state.bigArena = false;
    document.body.classList.remove('focus-battle-mode');
    document.getElementById('arenaStage')?.classList.remove('big-arena-mode');
    const focusBtn = document.getElementById('btnFocusBattle');
    if (focusBtn) focusBtn.textContent = '🔍 放大專注對戰';
  }
  const map = {
    battle: 'viewBattle',
    playground: 'viewPlayground',
    dex: 'viewDex',
    typeAll: 'viewTypeAll',
    honors: 'viewHonors'
  };
  const btnMap = {
    battle: 'tabBattle',
    playground: 'tabPlayground',
    dex: 'tabDex',
    typeAll: 'tabTypeAll',
    honors: 'tabHonors'
  };
  Object.entries(map).forEach(([k, id]) => document.getElementById(id)?.classList.toggle('hidden', k !== normalized));
  Object.entries(btnMap).forEach(([k, id]) => document.getElementById(id)?.classList.toggle('is-active', k === normalized));

  if (normalized === 'battle') renderBattle();
  else if (normalized === 'playground') playgroundCtrl?.renderHub();
  else if (normalized === 'dex') renderDex();
  else if (normalized === 'typeAll') { setMoveLookupMode(state.moveLookupMode); }
  else {
    rewardsCtrl?.renderRewardsVault();
    refreshOfflinePackUi();
    renderClassifyGrid();
  }
}

async function refreshOfflinePackUi() {
  const badge = document.getElementById('offlineStatsBadge');
  const txt = document.getElementById('offlineProgressText');
  const fill = document.getElementById('offlineProgressFill');
  if (!badge || !txt) return;
  const stats = await getOfflinePackStats();
  const pct = stats.totalTargetFiles ? Math.min(100, Math.round((stats.cachedFiles / stats.totalTargetFiles) * 100)) : 0;
  badge.textContent = stats.cachedFiles > 0 ? `已快取 ${stats.cachedFiles} 檔 (${stats.estimatedMb} MB)` : '未下載';
  if (!isOfflineDownloadRunning()) {
    if (fill) fill.style.width = `${pct}%`;
    txt.textContent = stats.cachedFiles > 0
      ? `✅ 離線資源包已就緒（已快取 ${stats.cachedFiles} / ${stats.totalTargetFiles} 個精靈圖檔與叫聲，已用約 ${stats.estimatedMb} MB）`
      : `✈️ 尚未預載離線包（可一鍵背景快取 ${stats.totalTargetFiles} 個精靈動態圖與叫聲）`;
  }
}

function switchCmdTab(which) {
  document.getElementById('cmdPanelMoves').classList.toggle('hidden', which !== 'moves');
  document.getElementById('cmdPanelPower').classList.toggle('hidden', which !== 'power');
  document.getElementById('cmdPanelBag').classList.toggle('hidden', which !== 'bag');
  document.getElementById('cmdTabMoves').className = `cmd-subtab-btn ${which === 'moves' ? 'active-moves' : ''}`;
  document.getElementById('cmdTabPower').className = `cmd-subtab-btn ${which === 'power' ? 'active-power' : ''}`;
  document.getElementById('cmdTabBag').className = `cmd-subtab-btn ${which === 'bag' ? 'active-bag' : ''}`;
}

// ==================== WIRE ALL EVENTS & BOOT ====================
function initApp() {
  if (
    !window.__POKEARENA_IS_ANDROID_APK &&
    'serviceWorker' in navigator &&
    window.location.protocol !== 'file:' &&
    window.location.hostname !== 'appassets.androidplatform.net'
  ) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  const canvas = document.getElementById('arenaSceneCanvas');
  if (canvas) sceneEngine = new BattleSceneEngine(canvas);
  const vfxCanvas = document.getElementById('arenaVfxCanvas');
  if (vfxCanvas) vfxEngine = new BattleVfxEngine(vfxCanvas);

  document.body.classList.add('is-battle-tab');
  applyTheme(state.theme);
  selectArenaScene(state.sceneId, true);
  renderWeatherFx();
  updateDeviceModeSubtitle();
  window.addEventListener('resize', updateDeviceModeSubtitle);

  document.getElementById('tabBattle')?.addEventListener('click', () => { playSound('switch_nav'); switchTab('battle'); });
  document.getElementById('tabPlayground')?.addEventListener('click', () => { playSound('switch_nav'); switchTab('playground'); });
  document.getElementById('tabDex')?.addEventListener('click', () => { playSound('switch_nav'); switchTab('dex'); });
  document.getElementById('tabTypeAll')?.addEventListener('click', () => { playSound('switch_nav'); switchTab('typeAll'); });
  document.getElementById('tabHonors')?.addEventListener('click', () => { playSound('switch_nav'); switchTab('honors'); });
  document.getElementById('btnCoinHudJump')?.addEventListener('click', () => { playSound('switch_ok'); switchTab('honors'); });
  document.getElementById('btnPgGoRewards')?.addEventListener('click', () => { playSound('switch_ok'); switchTab('honors'); });
  document.getElementById('btnQuickOfflinePack')?.addEventListener('click', () => { playSound('switch_ok'); switchTab('honors'); });

  document.getElementById('btnThemeToggle').addEventListener('click', () => {
    const order = ['dark', 'light', 'system'];
    const next = order[(order.indexOf(state.theme) + 1) % order.length];
    applyTheme(next);
    showToast(`🎨 主題已切換為：${next === 'dark' ? '深色模式' : (next === 'light' ? '淺色模式' : '跟隨系統')}`);
  });

  document.getElementById('btnSound').addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    audioSettings.soundOn = state.soundOn;
    document.getElementById('btnSound').textContent = state.soundOn ? '🔊' : '🔇';
    syncSave();
  });

  document.getElementById('btnBgmToggle').addEventListener('click', () => {
    state.bgmOn = !state.bgmOn;
    audioSettings.bgmOn = state.bgmOn;
    document.getElementById('btnBgmToggle').classList.toggle('active-gold', state.bgmOn);
    if (state.bgmOn) startBgm();
    else stopBgm();
    updateBgmRuntimeBadge();
    syncSave();
    showToast(state.bgmOn ? '🎵 已開啟對戰背景音樂' : '🎵 已暫停背景音樂');
  });

  document.getElementById('btnFreeUlt').addEventListener('click', () => {
    playSound('click');
    state.freeUltMode = !state.freeUltMode;
    document.getElementById('btnFreeUlt').classList.toggle('active-gold', state.freeUltMode);
    document.getElementById('freeUltIcon').textContent = state.freeUltMode ? '🔥' : '⚡';
    document.getElementById('freeUltText').textContent = state.freeUltMode ? '無限絕招' : '儲氣制';
    syncSave();
    renderBattle();
  });

  document.getElementById('btnOpenScenePicker').addEventListener('click', () => {
    playSound('click');
    renderScenePickers();
    document.getElementById('sceneModal').classList.remove('hidden');
  });
  document.getElementById('btnCloseSceneModal').addEventListener('click', () => document.getElementById('sceneModal').classList.add('hidden'));
  document.getElementById('sceneModal').addEventListener('click', (e) => { if (e.target.id === 'sceneModal') e.target.classList.add('hidden'); });

  document.getElementById('btnRestartBattle').addEventListener('click', () => {
    if (!duelCtrl?.requestRematch()) resetBothHP();
  });
  document.getElementById('btnRematch').addEventListener('click', () => {
    if (!duelCtrl?.requestRematch()) resetBothHP();
  });
  document.getElementById('btnVictoryRandom').addEventListener('click', randomMatch);
  document.getElementById('btnRandomMatch').addEventListener('click', randomMatch);
  document.getElementById('btnSwitchTurn').addEventListener('click', () => {
    if (state.isAnimating || state.gameOver) return;
    state.turn = state.turn === 1 ? 2 : 1;
    renderBattle();
  });
  const setFocusBattleMode = (enabled) => {
    state.bigArena = Boolean(enabled);
    document.body.classList.toggle('focus-battle-mode', state.bigArena);
    document.getElementById('arenaStage')?.classList.toggle('big-arena-mode', state.bigArena);
    const focusBtn = document.getElementById('btnFocusBattle');
    if (focusBtn) {
      focusBtn.textContent = state.bigArena ? '↙️ 縮小返回' : '🔍 放大專注對戰';
    }
    if (state.bigArena) {
      document.getElementById('battleSettingsModal')?.classList.add('hidden');
      switchCmdTab('moves');
    }
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      setTimeout(() => window.dispatchEvent(new Event('resize')), 120);
    });
  };

  document.getElementById('btnFocusBattle')?.addEventListener('click', () => {
    playSound('switch_ok');
    setFocusBattleMode(!state.bigArena);
  });
  document.getElementById('btnExitFocusBattle')?.addEventListener('click', () => {
    playSound('click');
    setFocusBattleMode(false);
  });
  document.getElementById('btnStartFocusFromSettings')?.addEventListener('click', () => {
    playSound('switch_ok');
    setFocusBattleMode(true);
  });

  // v5.1 Battle Settings Modal Drawer
  const settingsModal = document.getElementById('battleSettingsModal');
  document.getElementById('btnOpenBattleSettings')?.addEventListener('click', () => {
    playSound('click');
    settingsModal?.classList.remove('hidden');
  });
  document.getElementById('btnCloseBattleSettings')?.addEventListener('click', () => {
    settingsModal?.classList.add('hidden');
  });
  settingsModal?.addEventListener('click', (e) => {
    if (e.target.id === 'battleSettingsModal') settingsModal.classList.add('hidden');
  });
  document.querySelectorAll('[data-close-settings="1"]').forEach((btn) => {
    btn.addEventListener('click', () => settingsModal?.classList.add('hidden'));
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (settingsModal && !settingsModal.classList.contains('hidden')) {
        settingsModal.classList.add('hidden');
      } else if (state.bigArena) {
        setFocusBattleMode(false);
      }
    }
  });

  document.getElementById('btnMode1v1').addEventListener('click', () => setBattleMode('1v1'));
  document.getElementById('btnMode3v3').addEventListener('click', () => setBattleMode('3v3'));

  // 3-Tier AI Cycling (雙人 -> 普通訓練家 -> 道館館主 -> 四天王)
  document.getElementById('btnAiMode').addEventListener('click', () => {
    playSound('click');
    const idx = AI_LEVELS.findIndex((a) => a.id === state.aiLevel);
    const next = AI_LEVELS[(idx + 1) % AI_LEVELS.length];
    state.aiLevel = next.id;
    clearTimeout(aiTimer);
    syncSave();
    showToast(`${next.label}：${next.desc}`);
    renderBattle();
    if (isAiActive() && state.turn === 2 && !state.gameOver) scheduleAiTurn();
  });

  // Handicap / Parent-Kid Balance Cycling
  document.getElementById('btnHandicapMode').addEventListener('click', () => {
    playSound('click');
    const idx = HANDICAP_MODES.findIndex((h) => h.id === state.handicapMode);
    const next = HANDICAP_MODES[(idx + 1) % HANDICAP_MODES.length];
    state.handicapMode = next.id;
    syncSave();
    showToast(`${next.label} — ${next.desc}`);
    renderBattle();
  });

  document.getElementById('btnWeatherCycle').addEventListener('click', () => {
    const order = ['clear', 'sun', 'rain', 'storm', 'hail'];
    state.weather = order[(order.indexOf(state.weather) + 1) % order.length];
    renderWeatherFx();
    syncSave();
    showToast(`🌍 天氣切換：${WEATHER_INFO[state.weather].label}`);
    renderBattle();
  });

  const updateFirstBtns = () => {
    document.getElementById('btnFirstDad').className = `stage-mini-btn ${state.firstPlayer === 1 ? 'is-p1-active' : ''}`;
    document.getElementById('btnFirstKid').className = `stage-mini-btn ${state.firstPlayer === 2 ? 'is-p2-active' : ''}`;
    document.getElementById('btnFirstRandom').className = `stage-mini-btn ${state.firstPlayer === 'random' ? 'is-active' : ''}`;
  };
  document.getElementById('btnFirstDad').addEventListener('click', () => { state.firstPlayer = 1; state.turn = 1; updateFirstBtns(); syncSave(); renderBattle(); });
  document.getElementById('btnFirstKid').addEventListener('click', () => { state.firstPlayer = 2; state.turn = 2; updateFirstBtns(); syncSave(); renderBattle(); });
  document.getElementById('btnFirstRandom').addEventListener('click', () => { state.firstPlayer = 'random'; state.turn = Math.random() < 0.5 ? 1 : 2; updateFirstBtns(); syncSave(); renderBattle(); });

  document.getElementById('cmdTabMoves').addEventListener('click', () => switchCmdTab('moves'));
  document.getElementById('cmdTabPower').addEventListener('click', () => switchCmdTab('power'));
  document.getElementById('cmdTabBag').addEventListener('click', () => switchCmdTab('bag'));
  document.getElementById('btnTransMega').addEventListener('click', () => triggerAwakening('mega'));
  document.getElementById('btnTransGmax').addEventListener('click', () => triggerAwakening('gmax'));
  document.getElementById('btnTransTera').addEventListener('click', () => triggerAwakening('tera'));
  document.getElementById('btnBattleEvolve').addEventListener('click', triggerBattleEvolution);
  document.getElementById('btnItemPotion').addEventListener('click', () => useBattleItem('potion'));
  document.getElementById('btnItemHealAll').addEventListener('click', () => useBattleItem('healAll'));
  document.getElementById('btnItemEnergy').addEventListener('click', () => useBattleItem('energy'));

  const bgmSlider = document.getElementById('bgmVolSlider');
  bgmSlider.value = Math.round(state.bgmVolume * 100);
  document.getElementById('bgmVolText').textContent = `${bgmSlider.value}%`;
  bgmSlider.addEventListener('input', (e) => {
    const pct = Number(e.target.value);
    state.bgmVolume = pct / 100;
    audioSettings.bgmVolume = state.bgmVolume;
    document.getElementById('bgmVolText').textContent = `${pct}%`;
    syncSave();
  });

  const sfxSlider = document.getElementById('sfxVolSlider');
  if (sfxSlider) {
    sfxSlider.value = Math.round(state.sfxVolume * 100);
    document.getElementById('sfxVolText').textContent = `${sfxSlider.value}%`;
    sfxSlider.addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      state.sfxVolume = pct / 100;
      audioSettings.sfxVolume = state.sfxVolume;
      document.getElementById('sfxVolText').textContent = `${pct}%`;
      syncSave();
    });
  }
  renderBgmTrackSelector();

  document.getElementById('btnAnnouncerToggle').addEventListener('click', () => {
    state.announcerOn = !state.announcerOn;
    const b = document.getElementById('btnAnnouncerToggle');
    b.classList.toggle('active-gold', state.announcerOn);
    b.textContent = state.announcerOn ? '🗣️ 廣東話旁述:開' : '🗣️ 廣東話旁述:關';
    syncSave();
  });

  document.getElementById('btnToggleLog').addEventListener('click', () => {
    state.logOpen = !state.logOpen;
    document.getElementById('battleLogBox').classList.toggle('hidden', !state.logOpen);
  });

  document.getElementById('btnExportSave').addEventListener('click', () => { exportSaveJson(saveData); showToast(`💾 已匯出 PokeArena v${APP_VERSION} JSON 存檔`); });
  document.getElementById('btnClsExport').addEventListener('click', () => { exportSaveJson(saveData); showToast(`💾 已匯出 PokeArena v${APP_VERSION} JSON 存檔`); });
  document.getElementById('btnImportSave').addEventListener('click', triggerImportSave);
  document.getElementById('btnClsImport').addEventListener('click', triggerImportSave);
  document.getElementById('jsonImportInput').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then(importSaveFromText);
    e.target.value = '';
  });

  // One-click Saved Team loaders
  document.getElementById('btnLoadDadTeamBattle').addEventListener('click', () => loadSavedTeamIntoBattle(1));
  document.getElementById('btnLoadKidTeamBattle').addEventListener('click', () => loadSavedTeamIntoBattle(2));
  document.getElementById('btnPickerLoadSavedTeam').addEventListener('click', () => {
    if (loadSavedTeamIntoBattle(state.pickerTarget)) {
      document.getElementById('pickerModal').classList.add('hidden');
    }
  });

  document.getElementById('btnChangeP1').addEventListener('click', () => openPicker(1));
  document.getElementById('btnChangeP2').addEventListener('click', () => openPicker(2));
  document.getElementById('btnHeldItemP1')?.addEventListener('click', () => {
    const p1 = getPokemon(state.fighters[1].id);
    openHeldItemModal({ mode: 'battle', playerNum: 1, dexId: p1.dexId, name: p1.name });
  });
  document.getElementById('btnHeldItemP2')?.addEventListener('click', () => {
    const p2 = getPokemon(state.fighters[2].id);
    openHeldItemModal({ mode: 'battle', playerNum: 2, dexId: p2.dexId, name: p2.name });
  });
  document.getElementById('btnCloseHeldItem')?.addEventListener('click', () => document.getElementById('heldItemModal')?.classList.add('hidden'));
  document.getElementById('heldItemModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'heldItemModal') document.getElementById('heldItemModal')?.classList.add('hidden');
  });
  document.getElementById('btnUnequipHeldItem')?.addEventListener('click', () => {
    const t = state.heldItemTarget;
    if (!t) return;
    playSound('click');
    setEquippedItemId(saveData, t.dexId, '');
    if (t.mode === 'battle' && state.fighters[t.playerNum]) {
      state.fighters[t.playerNum].heldItemId = '';
      state.fighters[t.playerNum].heldItemConsumed = false;
    }
    syncSave();
    document.getElementById('heldItemModal')?.classList.add('hidden');
    renderBattle();
    if (t.mode === 'dex') {
      const entry = state.dexAllEntries.find((e) => e.id === state.selectedDexId);
      if (entry) renderDexDetailPane(entry);
    }
    showToast(`❌ 已卸下「${t.name}」嘅持有道具`);
  });

  // Fair Competitive Mode toggle (enables/disables Lv.3+ Bond anime comeback easter eggs)
  const syncFairBtn = () => {
    const b = document.getElementById('btnFairModeToggle');
    if (!b) return;
    b.classList.toggle('is-active', state.fairMode);
    b.textContent = state.fairMode ? '⚖️ 公平競技:開' : '💖 羈絆彩蛋:開';
  };
  syncFairBtn();
  document.getElementById('btnFairModeToggle')?.addEventListener('click', () => {
    playSound('click');
    state.fairMode = !state.fairMode;
    syncFairBtn();
    syncSave();
    renderBattle();
    showToast(state.fairMode
      ? '⚖️ 公平競技模式已開啟（暫時停用親密度熱血彩蛋，純粹拼實力！）'
      : '💖 親密度熱血彩蛋已開啟（Lv.3+ 精靈有機會觸發留 1 HP／自解異常／友情會心！）');
  });

  // Kid-Friendly Type Effectiveness Hint Light toggle
  const syncKidHintBtn = () => {
    const b = document.getElementById('btnKidHintToggle');
    if (!b) return;
    b.classList.toggle('is-active', state.kidEffHint);
    b.textContent = state.kidEffHint ? '👶 剋制燈:開' : '👶 剋制燈:關';
  };
  syncKidHintBtn();
  document.getElementById('btnKidHintToggle')?.addEventListener('click', () => {
    playSound('click');
    state.kidEffHint = !state.kidEffHint;
    syncKidHintBtn();
    syncSave();
    renderBattle();
    showToast(state.kidEffHint
      ? '👶 小朋友屬性剋制提示燈已開啟（招式右上角顯示 🔥2× 絕佳／⚠️0.5× 微弱／❌無效）'
      : '👶 已隱藏屬性剋制提示燈');
  });
  document.getElementById('btnClosePicker').addEventListener('click', () => document.getElementById('pickerModal').classList.add('hidden'));
  document.getElementById('pickerModal').addEventListener('click', (e) => { if (e.target.id === 'pickerModal') e.target.classList.add('hidden'); });
  document.getElementById('pickerSearchInput').addEventListener('input', (e) => { state.pickerSearch = e.target.value; renderPickerGrid(); });
  document.getElementById('btnPickerLoadMore').addEventListener('click', () => { state.pickerLimit += 36; renderPickerGrid(); });

  document.getElementById('btnVoiceSearch').addEventListener('click', () => openVoiceModal(null));
  document.getElementById('btnCloseVoice').addEventListener('click', () => document.getElementById('voiceModal').classList.add('hidden'));
  document.getElementById('voiceModal').addEventListener('click', (e) => { if (e.target.id === 'voiceModal') e.target.classList.add('hidden'); });
  document.getElementById('btnStartMic').addEventListener('click', startVoiceSearch);
  document.getElementById('btnVoiceManualGo').addEventListener('click', () => handleVoiceQuery(document.getElementById('voiceManualInput').value));
  document.getElementById('voiceManualInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') handleVoiceQuery(e.target.value); });
  document.querySelectorAll('.quick-voice-chip').forEach((b) => b.addEventListener('click', () => handleVoiceQuery(b.dataset.quickVoice)));
  document.querySelectorAll('.inline-mic-btn').forEach((b) => b.addEventListener('click', () => openVoiceModal(b.dataset.voiceTarget)));

  document.getElementById('btnSyncLatestDex').addEventListener('click', () => syncAllLatestDex(true));
  document.getElementById('dexSearchInput').addEventListener('input', (e) => { state.dexSearch = e.target.value; renderDex(); });
  document.getElementById('chkDexExpandForms')?.addEventListener('change', (e) => {
    state.dexExpandForms = Boolean(e.target.checked);
    renderDex();
  });
  document.getElementById('btnDexLoadMore').addEventListener('click', () => { state.dexPageLimit += 40; renderDex(); });
  document.querySelectorAll('.dex-form-btn').forEach((b) => b.addEventListener('click', () => {
    state.dexFormFilter = b.dataset.dexform;
    document.querySelectorAll('.dex-form-btn').forEach((x) => x.classList.toggle('is-active', x.dataset.dexform === state.dexFormFilter));
    renderDex();
  }));
  const dexTypeBox = document.getElementById('dexTypeFilters');
  [{ key: 'all', label: '🌟 全部屬性' }, ...ALL_18_TYPES.map((t) => ({ key: t.key, label: `${t.icon} ${t.name}` }))].forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `filter-pill ${state.dexFilter === item.key ? 'is-active' : ''}`;
    btn.textContent = item.label;
    btn.addEventListener('click', () => {
      state.dexFilter = item.key;
      dexTypeBox.querySelectorAll('button').forEach((x) => x.classList.remove('is-active'));
      btn.classList.add('is-active');
      renderDex();
    });
    dexTypeBox.appendChild(btn);
  });

  document.getElementById('btnOpenBadges').addEventListener('click', openBadgesModal);
  document.getElementById('btnCloseBadges').addEventListener('click', () => document.getElementById('badgesModal').classList.add('hidden'));
  document.getElementById('badgesModal').addEventListener('click', (e) => { if (e.target.id === 'badgesModal') e.target.classList.add('hidden'); });
  document.getElementById('btnWallExport').addEventListener('click', () => { exportSaveJson(saveData); showToast(`💾 已匯出 PokeArena v${APP_VERSION} 完整 JSON 備份`); });
  document.getElementById('btnWallImport').addEventListener('click', triggerImportSave);

  document.getElementById('btnOpenTypeChart').addEventListener('click', openTypeChartModal);
  document.getElementById('btnCloseTypeChart').addEventListener('click', () => document.getElementById('typeChartModal').classList.add('hidden'));
  document.getElementById('typeChartModal').addEventListener('click', (e) => { if (e.target.id === 'typeChartModal') e.target.classList.add('hidden'); });

  document.getElementById('btnCloseMegaChoice')?.addEventListener('click', () => {
    document.getElementById('megaFormChoiceModal')?.classList.add('hidden');
  });
  document.getElementById('megaFormChoiceModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'megaFormChoiceModal') document.getElementById('megaFormChoiceModal')?.classList.add('hidden');
  });

  document.getElementById('btnMoveModeByPkmn').addEventListener('click', () => { playSound('click'); setMoveLookupMode('byPkmn'); });
  document.getElementById('btnMoveModeByType').addEventListener('click', () => { playSound('click'); setMoveLookupMode('byType'); });
  document.querySelectorAll('.pkmn-mv-subtab-btn').forEach((b) => b.addEventListener('click', () => {
    playSound('click');
    state.moveLookupSubTab = b.dataset.pkmnmvtab;
    renderMovesLookupView();
  }));
  document.getElementById('movePkmnSearchInput').addEventListener('input', (e) => {
    const raw = e.target.value.trim();
    const candBox = document.getElementById('movePkmnSearchCandidates');
    if (!raw) {
      if (candBox) { candBox.innerHTML = ''; candBox.classList.add('hidden'); }
      return;
    }
    const candidates = searchPokemonCandidatesForMoveLookup(raw);
    if (candidates.length === 1 || (candidates.length > 0 && candidates[0]._prio <= 1)) {
      const top = candidates[0];
      if (top.id !== state.moveLookupPkmnId) {
        selectMoveLookupPokemon(top.id, top.name);
      }
    }
    if (candBox && candidates.length > 1) {
      candBox.classList.remove('hidden');
      candBox.innerHTML = candidates.map((c) => `
        <button type="button" class="filter-pill ${c.id === state.moveLookupPkmnId ? 'is-active' : ''}" data-cid="${c.id}" data-cname="${c.name}" style="font-size:11px;padding:5px 10px;">
          ${c.name} #${c.id}
        </button>
      `).join('');
      candBox.querySelectorAll('button').forEach((btn) => {
        btn.addEventListener('click', () => {
          playSound('click');
          selectMoveLookupPokemon(Number(btn.dataset.cid), btn.dataset.cname);
        });
      });
    } else if (candBox) {
      candBox.classList.add('hidden');
    }
  });
  document.getElementById('btnReloadTypeApi').addEventListener('click', () => {
    if (state.moveLookupMode === 'byPkmn') {
      if (state.moveLookupPkmnId) selectMoveLookupPokemon(state.moveLookupPkmnId, state.moveLookupPkmnName, true);
      else showToast('請先揀選或搜尋一隻寶可夢！');
    } else {
      loadTypeAllData(state.typeAllSelected, true);
    }
  });
  document.getElementById('typeAllSearchInput').addEventListener('input', (e) => { state.typeAllSearch = e.target.value; renderMovesLookupView(); });
  document.querySelectorAll('.type-kind-btn').forEach((b) => b.addEventListener('click', () => {
    state.typeAllKind = b.dataset.kind;
    document.querySelectorAll('.type-kind-btn').forEach((x) => x.classList.toggle('is-active', x.dataset.kind === state.typeAllKind));
    renderMovesLookupView();
  }));

  document.querySelectorAll('.cls-mode-btn').forEach((b) => b.addEventListener('click', () => {
    state.classifyMode = b.dataset.clsmode;
    document.querySelectorAll('.cls-mode-btn').forEach((x) => x.classList.toggle('is-active', x.dataset.clsmode === state.classifyMode));
    renderClassifyGrid();
  }));
  document.getElementById('classifySearchInput').addEventListener('input', (e) => { state.classifySearch = e.target.value; renderClassifyGrid(); });

  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (state.activeTab === 'battle') {
      if (e.key >= '1' && e.key <= '6') executeMove(Number(e.key) - 1);
      else if (e.key === 'r' || e.key === 'R') resetBothHP();
      else if (e.key === ' ') { e.preventDefault(); state.turn = state.turn === 1 ? 2 : 1; renderBattle(); }
    }
    if (e.key === '?' || e.key === '/') openTypeChartModal();
    if (e.key === 't' || e.key === 'T') document.getElementById('btnThemeToggle').click();
  });

  duelCtrl = createDuelController({
    state,
    getPokemon,
    createFighterState,
    syncActiveFighters,
    renderBattle,
    renderWeatherFx,
    selectArenaScene,
    showArenaCutin,
    showFloatingDamage,
    playElementalVfx,
    getVfxEngine: () => vfxEngine,
    showToast,
    syncSave,
    renderClassifyGrid,
    setBattleMode,
    resetFighterStats,
    checkAndAwardBadges,
    recordAceUsage,
    getNextEvolutionTarget,
    ensureBattleFighterFromDex
  });
  duelCtrl.wireEvents();

  gymCtrl = createGymAlbumController({
    state,
    saveData,
    getPokemon,
    createFighterState,
    setBattleMode,
    selectArenaScene,
    renderWeatherFx,
    renderBattle,
    renderBgmTrackSelector,
    getVfxEngine: () => vfxEngine,
    showToast,
    syncSave,
    switchTab
  });
  gymCtrl.wireEvents();

  workshopCtrl = createWorkshopController({
    state,
    saveData,
    getPokemon,
    renderBattle,
    syncSave,
    showToast
  });
  workshopCtrl.wireEvents();

  raidCtrl = createCoopRaidController({
    state,
    saveData,
    getPokemon,
    syncSave,
    showToast
  });
  raidCtrl.wireEvents();

  towerCtrl = createBattleTowerController({
    state,
    saveData,
    getPokemon,
    syncSave,
    showToast
  });
  towerCtrl.wireEvents();

  recapCtrl = createMatchRecapController({
    state,
    saveData,
    syncSave
  });

  gistCtrl = createGistSyncController({
    saveData,
    importSaveFromText,
    showToast
  });
  gistCtrl.wireEvents();

  // v5.0 Economy, Rewards Vault, Offline Pack Preloader & 6-Mode Playground Hub
  ensureEconomyState(saveData);
  updateCoinHudBadges(saveData);

  rewardsCtrl = createRewardsVaultController({
    saveData,
    syncSave,
    showToast
  });
  rewardsCtrl.wireEvents();

  playgroundCtrl = createPlaygroundHubController({
    saveData,
    syncSave,
    showToast,
    getPokemon,
    getAllCatalog: () => state.dexCatalog || [],
    promptParentPin: (title, cb) => rewardsCtrl.promptParentPin(title, cb)
  });
  playgroundCtrl.wireEvents();

  // v5.7 Fullscreen Super Encyclopedia Controller
  superEncycCtrl = createSuperEncyclopediaController({
    getDexAllEntries: () => state.dexAllEntries,
    getBattle6MovesForDexId,
    getPkmnMovesCache: (id) => state.pkmnMovesCache[id],
    loadPokemonMovesForEncyc: (id, nm) => loadPokemonMovesData(id, nm, false),
    deployToPlayer: (playerNum, dexId, enc) => {
      const depEntry = state.dexAllEntries.find((x) => x.id === dexId) || {
        id: dexId, speciesId: enc.speciesId || dexId, name: enc.displayName, displayName: enc.displayName, types: enc.types || ['normal'], formCategory: 'special', stats: enc.stats
      };
      assignFighterToPlayer(playerNum, ensureBattleFighterFromDex(depEntry));
      showToast(`${playerNum === 1 ? '💙 已幫爸爸' : '❤️ 已幫仔仔'}派出「${enc.displayName}」！`);
      switchTab('battle');
    },
    jumpToMoveLookup: (dexId, name) => {
      switchTab('typeAll');
      setMoveLookupMode('byPkmn');
      selectMoveLookupPokemon(dexId, name);
    },
    openArPhotoWithPokemon: (opts) => {
      playgroundCtrl?.openArPhotoWithPokemon(opts);
    },
    showToast
  });
  superEncycCtrl.wireEvents();

  // Official Cry on Dex Detail art tap & Battle Fighter avatar/name tap (name opens Super Encyclopedia!)
  document.addEventListener('click', (e) => {
    const dexArt = e.target.closest?.('#dexDetailArtWrap');
    if (dexArt && state.selectedDexId) {
      playPokemonCry(state.selectedDexId);
    }
    const nm1 = e.target.closest?.('#nameP1');
    if (nm1 && state.fighters[1]) {
      const f1 = state.fighters[1];
      superEncycCtrl?.open(f1.overrideDexId || getPokemon(f1.id).dexId);
      return;
    }
    const nm2 = e.target.closest?.('#nameP2');
    if (nm2 && state.fighters[2]) {
      const f2 = state.fighters[2];
      superEncycCtrl?.open(f2.overrideDexId || getPokemon(f2.id).dexId);
      return;
    }
    const av1 = e.target.closest?.('#avatarP1');
    if (av1 && state.fighters[1]) {
      playPokemonCry(getPokemon(state.fighters[1].id).dexId);
    }
    const av2 = e.target.closest?.('#avatarP2');
    if (av2 && state.fighters[2]) {
      playPokemonCry(getPokemon(state.fighters[2].id).dexId);
    }
  });

  // Wire Offline Preloader buttons
  document.getElementById('btnStartOfflinePreload')?.addEventListener('click', async () => {
    const btn = document.getElementById('btnStartOfflinePreload');
    const fill = document.getElementById('offlineProgressFill');
    const txt = document.getElementById('offlineProgressText');
    if (isOfflineDownloadRunning()) {
      cancelOfflineDownload();
      btn.textContent = '📥 一鍵預載離線包 (155+ 精靈)';
      showToast('⏸️ 已暫停離線包下載');
      return;
    }
    playSound('switch_ok');
    btn.textContent = '⏸️ 背景下載中（點擊暫停）';
    const res = await startOfflinePreload({
      onProgress: ({ completed, total, percent }) => {
        if (fill) fill.style.width = `${percent}%`;
        if (txt) txt.textContent = `📥 正在背景預載離線資源：${completed} / ${total} (${percent}%) — 可繼續遊玩不受影響！`;
      }
    });
    btn.textContent = '📥 一鍵預載離線包 (155+ 精靈)';
    if (res.ok) {
      playSound('win');
      showToast(`✈️ 離線包預載完成！新下載 ${res.downloaded} 檔，搭飛機高鐵零破圖！`);
    }
    refreshOfflinePackUi();
  });

  document.getElementById('btnClearOfflinePack')?.addEventListener('click', async () => {
    await clearOfflinePack();
    playSound('click');
    showToast('🗑️ 已清空離線資源包快取空間');
    refreshOfflinePackUi();
  });

  // Switch 2 Keyboard / Gamepad D-Pad Tab Navigation (Left/Right when nav focused)
  document.querySelector('.nav-tabs')?.addEventListener('keydown', (e) => {
    const tabs = ['battle', 'playground', 'dex', 'typeAll', 'honors'];
    const cur = tabs.indexOf(state.activeTab);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = tabs[(cur + 1) % tabs.length];
      playSound('switch_nav');
      switchTab(next);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = tabs[(cur - 1 + tabs.length) % tabs.length];
      playSound('switch_nav');
      switchTab(prev);
    }
  });

  // Forward native Android voice result to Quiz if Quiz requested it
  const origNativeVoice = window.onNativeVoiceResult;
  window.onNativeVoiceResult = (spoken) => {
    if (typeof window.__pokeQuizVoiceCallback === 'function') {
      const cb = window.__pokeQuizVoiceCallback;
      window.__pokeQuizVoiceCallback = null;
      cb(spoken);
      return;
    }
    if (typeof origNativeVoice === 'function') origNativeVoice(spoken);
  };

  const updateSpriteToggleButtons = () => {
    const mBtn = document.getElementById('btnSpriteModeToggle');
    const fBtn = document.getElementById('btnFacingToggle');
    if (mBtn) {
      mBtn.textContent = state.visualMode === 'animated' ? '🎬 動態精靈' : '🖼️ 高清插畫';
      mBtn.classList.toggle('is-active', state.visualMode === 'animated');
    }
    if (fBtn) {
      fBtn.textContent = state.playerBackView ? '🕹️ 背向掌機' : '👁️ 正面';
      fBtn.classList.toggle('is-active', state.playerBackView);
      fBtn.classList.toggle('hidden', state.visualMode !== 'animated');
    }
  };
  updateSpriteToggleButtons();
  document.getElementById('btnSpriteModeToggle')?.addEventListener('click', () => {
    playSound('click');
    state.visualMode = state.visualMode === 'animated' ? 'artwork' : 'animated';
    updateSpriteToggleButtons();
    syncSave();
    renderBattle();
    showToast(state.visualMode === 'animated' ? '🎬 已切換為 3D 多格動態精靈！' : '🖼️ 已切換為高清官方插畫！');
  });
  document.getElementById('btnFacingToggle')?.addEventListener('click', () => {
    playSound('click');
    state.playerBackView = !state.playerBackView;
    updateSpriteToggleButtons();
    syncSave();
    renderBattle();
    showToast(state.playerBackView ? '🕹️ 我方切換為經典掌機背向動態！' : '👁️ 我方切換為正面清晰動態！');
  });

  startIdleSpriteHopper();
  renderBattle();
  duelCtrl.checkUrlAutoJoin();
  syncAllLatestDex(false);
  console.info(`[PokeArena v${APP_VERSION}] All v4.0 engines ready (Animated Sprites, Zero-Install QR, Held Items/Bond, 2v2 Raid, Battle Tower, Professor Recap & Gist Sync).`);
}

initApp();
