/**
 * PokeArena v2.0 — Stage 2 Deep Combat Engine
 * - 5 Distinct Battle Archetypes (速攻連擊 / 重裝坦克 / 異常控場 / 傳說爆發 / 成長進化)
 * - Cooldown Rounds, Multi-Hit Combos, Reflect Shields, Escalating Toxic, Leech Seed
 * - 3v3 Team Cost System (Max 10 pts) & Parent-Kid Handicap Balance Modes
 * - 3v3 Entry Abilities (威嚇 / 日照 / 降雨 / 電氣製造 / 降雪 / 堅硬護甲 / 疾風迅影 / 傳說威壓)
 * - 3-Tier AI Difficulty (普通訓練家 / 道館館主 / 四天王)
 */

export const ARCHETYPES = {
  speedster: {
    id: 'speedster',
    icon: '⚡',
    name: '速攻連擊型',
    short: '速攻連擊',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.24)',
    border: 'rgba(56, 189, 248, 0.65)',
    desc: '高先手、2–3段連擊、高會心率、低氣力快放大絕（血量較薄）',
    hpMult: 0.90,
    atkMult: 1.04,
    defReduction: 0,
    baseCritBonus: 0.16,
    spMax: 100,
    ultCost1: 45,
    ultCost2: 75,
    evoCost: 45,
    spOnHitTaken: 4
  },
  tank: {
    id: 'tank',
    icon: '🛡️',
    name: '重裝坦克型',
    short: '重裝坦克',
    color: '#60a5fa',
    bg: 'rgba(59, 130, 246, 0.26)',
    border: 'rgba(96, 165, 250, 0.68)',
    desc: '高血高防（常駐減傷14%）、反傷護盾與回血技、受擊亦會儲氣',
    hpMult: 1.24,
    atkMult: 0.96,
    defReduction: 0.14,
    baseCritBonus: 0.04,
    spMax: 100,
    ultCost1: 60,
    ultCost2: 95,
    evoCost: 50,
    spOnHitTaken: 10
  },
  controller: {
    id: 'controller',
    icon: '☠️',
    name: '異常控場型',
    short: '異常控場',
    color: '#c084fc',
    bg: 'rgba(192, 132, 252, 0.24)',
    border: 'rgba(192, 132, 252, 0.68)',
    desc: '灼傷降攻、遞增劇毒、麻痺冰凍睡眠、寄生種子吸血，對異常目標傷害+22%',
    hpMult: 1.00,
    atkMult: 0.98,
    defReduction: 0.04,
    baseCritBonus: 0.06,
    spMax: 100,
    ultCost1: 55,
    ultCost2: 90,
    evoCost: 50,
    spOnHitTaken: 6,
    statusExploitMult: 1.22
  },
  legendary: {
    id: 'legendary',
    icon: '🐉',
    name: '傳說爆發型',
    short: '傳說爆發',
    color: '#facc15',
    bg: 'rgba(250, 204, 21, 0.24)',
    border: 'rgba(250, 204, 21, 0.78)',
    desc: '傳說神獸級威壓與超強專屬大絕；受招式冷卻與較高氣力門檻制約',
    hpMult: 1.18,
    atkMult: 1.18,
    defReduction: 0.06,
    baseCritBonus: 0.10,
    spMax: 120,
    ultCost1: 75,
    ultCost2: 110,
    evoCost: 50,
    spOnHitTaken: 5
  },
  growth: {
    id: 'growth',
    icon: '🥚',
    name: '成長進化型',
    short: '成長進化',
    color: '#4ade80',
    bg: 'rgba(74, 222, 128, 0.24)',
    border: 'rgba(74, 222, 128, 0.68)',
    desc: '初階極速儲氣，只需40氣即可連環進化並觸發「逆轉爆發 Buff」！',
    hpMult: 0.92,
    atkMult: 0.95,
    defReduction: 0,
    baseCritBonus: 0.08,
    spMax: 100,
    ultCost1: 55,
    ultCost2: 85,
    evoCost: 40,
    spOnHitTaken: 12
  }
};

export const HANDICAP_MODES = [
  { id: 'off',    label: '⚖️ 平衡:正常', desc: '標準規則（傳說神獸保持原本威壓）' },
  { id: 'auto',   label: '⚖️ 親子平衡',   desc: '普通精靈對戰傳說神獸時，攻擊 +20% 兼減傷 12%，反殺更刺激！' },
  { id: 'kidAid', label: '❤️ 爸爸讓賽',   desc: '仔仔 (P2) 獲得 +22% 傷害與減傷 15%，爸爸輕鬆陪玩！' },
  { id: 'dadAid', label: '💙 仔仔讓賽',   desc: '爸爸 (P1) 獲得 +22% 傷害與減傷 15%！' }
];

export const AI_LEVELS = [
  { id: 'off',       label: '👨‍👦 雙人',    short: '雙人',     desc: '爸爸 (P1) vs 仔仔 (P2) 同機對戰' },
  { id: 'trainer',   label: '🤖 訓練家',    short: '普通訓練家', desc: '新手友善 AI，隨機出招偶爾使用道具' },
  { id: 'gymLeader', label: '🏅 道館館主',  short: '道館館主',  desc: '識睇屬性相剋、會進化覺醒與關鍵回血' },
  { id: 'eliteFour', label: '👑 四天王',    short: '四天王',    desc: '戰術高手 AI：精準控場、冷卻管理與 3v3 屬性聯防換人！' }
];

export const SQUAD_COST_CAP = 10;

// Known iconic Legendary / Mythical dex IDs for instant classification
const LEGENDARY_IDS = new Set([
  144, 145, 146, 150, 151, 243, 244, 245, 249, 250, 251,
  377, 378, 379, 380, 381, 382, 383, 384, 385, 386,
  480, 481, 482, 483, 484, 485, 486, 487, 488, 491, 492, 493, 494,
  638, 639, 640, 641, 642, 643, 644, 645, 646, 649,
  716, 717, 718, 719, 785, 786, 787, 788, 791, 792, 800, 807,
  888, 889, 890, 892, 898, 1001, 1002, 1003, 1004, 1007, 1008, 1017, 1024
]);

// Known iconic roster archetype overrides for crisp recognizable playstyles
const ARCHETYPE_OVERRIDES = {
  25: 'speedster', 658: 'speedster', 807: 'speedster', 815: 'speedster', 887: 'speedster', 448: 'speedster',
  9: 'tank', 143: 'tank', 376: 'tank', 131: 'tank', 812: 'tank', 68: 'tank', 149: 'tank',
  94: 'controller', 3: 'controller', 282: 'controller', 471: 'controller',
  384: 'legendary', 150: 'legendary', 888: 'legendary', 383: 'legendary', 382: 'legendary', 1008: 'legendary', 1007: 'legendary', 493: 'legendary',
  1: 'growth', 2: 'growth', 4: 'growth', 5: 'growth', 7: 'growth', 8: 'growth', 172: 'growth', 447: 'growth', 147: 'growth', 148: 'growth', 133: 'growth', 656: 'growth', 657: 'growth'
};

/**
 * Determine which of the 5 Battle Archetypes a Pokémon belongs to using real stats & metadata.
 */
export function resolveArchetype(entry) {
  const spId = Number(entry.speciesId || entry.dexId || entry.id || 0);
  if (ARCHETYPE_OVERRIDES[spId] && !['mega', 'gmax'].includes(entry.formCategory)) {
    return ARCHETYPE_OVERRIDES[spId];
  }
  if (entry.isLegendary || entry.isMythical || LEGENDARY_IDS.has(spId)) {
    return 'legendary';
  }
  if (entry.canEvolve || entry.formCategory === 'basic') {
    // Non-legendary basic forms with evolutions belong to Growth archetype
    if (!entry.stats || (entry.stats.bst || 0) < 430) {
      return 'growth';
    }
  }

  const stats = entry.stats;
  if (stats) {
    const bulk = (stats.hp || 80) + (stats.def || 80) + (stats.spd || 80);
    const spe = stats.spe || 75;
    const off = Math.max(stats.atk || 80, stats.spa || 80);
    if ((stats.bst || 0) >= 640 || ['mega', 'gmax'].includes(entry.formCategory)) {
      return 'legendary';
    }
    if (spe >= 100 && off >= 85 && bulk < 265) return 'speedster';
    if (bulk >= 275 || ((stats.hp || 80) >= 105 && (stats.def || 80) >= 80)) return 'tank';
    const types = entry.types || [];
    if (types.some((t) => ['ghost', 'poison', 'psychic', 'grass', 'fairy', 'ice'].includes(t)) && (stats.spa || 0) >= (stats.atk || 0)) {
      return 'controller';
    }
    if (spe >= 92) return 'speedster';
    if (bulk >= 245) return 'tank';
  }

  const primaryType = (entry.types && entry.types[0]) || entry.type || 'normal';
  if (['electric', 'flying', 'dark'].includes(primaryType)) return 'speedster';
  if (['steel', 'rock', 'ground', 'water'].includes(primaryType)) return 'tank';
  if (['ghost', 'poison', 'psychic', 'grass', 'fairy', 'ice'].includes(primaryType)) return 'controller';
  return 'speedster';
}

/**
 * Calculate 3v3 Team Cost (2–5 pts) for balanced squad building.
 */
export function resolvePokemonCost(entry, archetypeId) {
  const spId = Number(entry.speciesId || entry.dexId || entry.id || 0);
  if (entry.isLegendary || entry.isMythical || LEGENDARY_IDS.has(spId) || archetypeId === 'legendary') {
    return 5;
  }
  if (['mega', 'gmax', 'tera'].includes(entry.formCategory) || (entry.stats && entry.stats.bst >= 580)) {
    return 4;
  }
  if (archetypeId === 'growth' || entry.formCategory === 'basic') {
    return 2;
  }
  return 3;
}

/**
 * Determine authentic 3v3 Entry Ability (上場特性) for a Pokémon.
 */
export function resolveEntryAbility(pkmn) {
  const dexId = Number(pkmn.speciesId || pkmn.dexId || 0);
  const arch = pkmn.archetype || 'speedster';
  const t = pkmn.type || (pkmn.types && pkmn.types[0]) || 'normal';

  if (dexId === 383 || dexId === 6 || dexId === 38) {
    return { id: 'drought', icon: '☀️', name: '日照', desc: '上場立即轉為「烈日」天氣（火系 +25%）！' };
  }
  if (dexId === 382 || dexId === 9 || dexId === 131) {
    return { id: 'drizzle', icon: '🌧️', name: '降雨', desc: '上場立即轉為「大雨」天氣（水系 +25%）！' };
  }
  if (dexId === 1008 || dexId === 25 || dexId === 807) {
    return { id: 'electricSurge', icon: '⚡', name: '電氣製造者', desc: '上場立即引發「雷暴」天氣（電系 +25%）！' };
  }
  if (dexId === 471 || dexId === 144) {
    return { id: 'snowWarning', icon: '❄️', name: '降雪', desc: '上場立即引發「冰雹」天氣（冰系 +25%）！' };
  }
  if (dexId === 149 || dexId === 68 || dexId === 130 || dexId === 727) {
    return { id: 'intimidate', icon: '😤', name: '威嚇', desc: '上場威嚇對手，令對手未來 2 回合攻擊 -22%！' };
  }
  if (arch === 'legendary') {
    return { id: 'pressure', icon: '👑', name: '傳說威壓', desc: '上場震懾對手，即時削減對手 15 點氣力！' };
  }
  if (arch === 'tank') {
    return { id: 'ironGuard', icon: '🛡️', name: '堅硬護甲', desc: '上場即時展開減傷護盾！' };
  }
  if (arch === 'speedster') {
    return { id: 'speedBoost', icon: '💨', name: '疾風先聲', desc: '上場即時 +18 氣力並強化首擊 +20%！' };
  }
  if (arch === 'controller') {
    return { id: 'hexAura', icon: '🔮', name: '詭異結界', desc: '上場強化異常命中率並即時吸取對手 12 HP！' };
  }
  if (arch === 'growth') {
    return { id: 'potential', icon: '🌱', name: '無限潛能', desc: '上場自動獲得 +22 進化氣力！' };
  }
  if (t === 'fire') return { id: 'drought', icon: '☀️', name: '烈火氣場', desc: '上場轉為「烈日」天氣！' };
  return { id: 'speedBoost', icon: '💨', name: '疾風先聲', desc: '上場即時 +18 氣力！' };
}

/**
 * Apply Entry Ability when a Pokémon enters the battlefield.
 * Returns { message, weatherChanged } for UI feedback.
 */
export function applyEntryAbility(enteringNum, state, getPokemon) {
  const oppNum = enteringNum === 1 ? 2 : 1;
  const f = state.fighters[enteringNum];
  const oppF = state.fighters[oppNum];
  const p = getPokemon(f.id);
  const oppP = getPokemon(oppF.id);
  const ab = p.ability || resolveEntryAbility(p);
  const owner = enteringNum === 1 ? '爸爸' : '仔仔';
  let weatherChanged = null;

  switch (ab.id) {
    case 'drought':
      weatherChanged = 'sun';
      return { message: `☀️【特性·${ab.name}】${owner}嘅${p.name}令全場變成烈日當空！`, weatherChanged };
    case 'drizzle':
      weatherChanged = 'rain';
      return { message: `🌧️【特性·${ab.name}】${owner}嘅${p.name}召喚傾盆大雨！`, weatherChanged };
    case 'electricSurge':
      weatherChanged = 'storm';
      return { message: `⚡【特性·${ab.name}】${owner}嘅${p.name}展開雷暴磁場！`, weatherChanged };
    case 'snowWarning':
      weatherChanged = 'hail';
      return { message: `❄️【特性·${ab.name}】${owner}嘅${p.name}喚來暴雪冰雹！`, weatherChanged };
    case 'intimidate':
      oppF.atkDebuffTurns = Math.max(oppF.atkDebuffTurns || 0, 2);
      return { message: `😤【特性·${ab.name}】${owner}嘅${p.name}威嚇了${oppP.name}（對手攻擊下降2回合）！`, weatherChanged };
    case 'pressure':
      oppF.sp = Math.max(0, oppF.sp - 15);
      return { message: `👑【特性·${ab.name}】${p.name}釋放傳說威壓，削減對手 15 氣力！`, weatherChanged };
    case 'ironGuard':
      f.shield = true;
      f.reflectShield = true;
      return { message: `🛡️【特性·${ab.name}】${p.name}以反傷鐵壁姿態上場！`, weatherChanged };
    case 'speedBoost': {
      const spMax = ARCHETYPES[p.archetype]?.spMax || 100;
      f.sp = Math.min(spMax, f.sp + 18);
      f.atkBoost = Math.max(f.atkBoost || 1, 1.2);
      return { message: `💨【特性·${ab.name}】${p.name}搶先蓄勢（+18氣 · 下招+20%）！`, weatherChanged };
    }
    case 'hexAura':
      oppF.hp = Math.max(1, oppF.hp - 12);
      f.hp = Math.min(f.maxHp, f.hp + 12);
      return { message: `🔮【特性·${ab.name}】${p.name}展開詭異結界吸取對手 12 HP！`, weatherChanged };
    case 'potential':
    default: {
      const spMax = ARCHETYPES[p.archetype]?.spMax || 100;
      f.sp = Math.min(spMax, f.sp + 22);
      return { message: `🌱【特性·${ab.name}】${p.name}激發成長潛能（+22 進化氣力）！`, weatherChanged };
    }
  }
}

/**
 * Build individualized 6-move tactical profile according to the Pokémon's Archetype!
 * Completely replaces the flat "low dmg = high SP, high dmg = low SP" template.
 */
export function decorateArchetypeMoves(baseMoves, archetypeId, primaryType) {
  const arch = ARCHETYPES[archetypeId] || ARCHETYPES.speedster;

  return baseMoves.map((m, idx) => {
    const move = { ...m };
    const isUlt = move.kind === 'ult';

    if (archetypeId === 'speedster') {
      if (idx === 0) {
        move.spGain = 26;
        move.fx = { kind: 'multihit', hits: 2, tag: '⚡ 2連擊', bg: 'rgba(56,189,248,0.28)', color: '#bae6fd' };
      } else if (idx === 1) {
        move.spGain = 28;
        move.fx = { kind: 'multihit', hits: 3, tag: '⚡ 3段連擊', bg: 'rgba(14,165,233,0.32)', color: '#7dd3fc' };
      } else if (idx === 2) {
        move.spGain = 24;
        move.fx = { kind: 'crit', chance: 0.65, tag: '💥 65%會心', bg: 'rgba(244,63,94,0.28)', color: '#fda4af' };
      } else if (idx === 3) {
        move.spGain = 22;
        move.fx = { kind: 'boost', tag: '💨 連擊蓄勢+35%', bg: 'rgba(250,204,21,0.26)', color: '#fde047' };
      } else if (idx === 4) {
        move.spCost = arch.ultCost1;
        move.cooldown = 1;
        move.fx = { kind: 'multihit', hits: 3, tag: '⚡ 3連暴擊絕招', bg: 'rgba(56,189,248,0.34)', color: '#e0f2fe' };
      } else {
        move.spCost = arch.ultCost2;
        move.cooldown = 2;
        move.fx = { kind: 'supercrit', chance: 0.75, tag: '🌟 75%必殺暴擊', bg: 'rgba(250,204,21,0.34)', color: '#fef08a' };
      }
    } else if (archetypeId === 'tank') {
      if (idx === 0) {
        move.spGain = 28;
        move.fx = { kind: 'reflect', tag: '🛡️ 反傷護盾', bg: 'rgba(59,130,246,0.3)', color: '#bfdbfe' };
      } else if (idx === 1) {
        move.spGain = 24;
        move.fx = { kind: 'heal', amount: 45, tag: '💚 堅守回血+45', bg: 'rgba(16,185,129,0.28)', color: '#6ee7b7' };
      } else if (idx === 2) {
        move.spGain = 26;
        move.fx = { kind: 'counter', tag: '💢 血越低越痛', bg: 'rgba(249,115,22,0.28)', color: '#fdba74' };
      } else if (idx === 3) {
        move.spGain = 22;
        move.fx = { kind: 'reflect', tag: '🛡️ 鐵壁反擊', bg: 'rgba(59,130,246,0.3)', color: '#bfdbfe' };
      } else if (idx === 4) {
        move.spCost = arch.ultCost1;
        move.cooldown = 1;
        move.fx = { kind: 'drain', ratio: 0.4, tag: '💚 重壓兼回血', bg: 'rgba(16,185,129,0.3)', color: '#6ee7b7' };
      } else {
        move.spCost = arch.ultCost2;
        move.cooldown = 2;
        move.fx = { kind: 'pierce', tag: '🛡️ 破盾重砲+護盾', grantShield: true, bg: 'rgba(250,204,21,0.32)', color: '#fef08a' };
      }
    } else if (archetypeId === 'controller') {
      const primaryStatus = primaryType === 'fire'
        ? { status: 'burn', tag: '🔥 65%灼傷降攻', bg: 'rgba(249,115,22,0.3)', color: '#fdba74' }
        : primaryType === 'ice'
          ? { status: 'freeze', tag: '❄️ 50%冰凍停招', bg: 'rgba(34,211,238,0.3)', color: '#a5f3fc' }
          : primaryType === 'psychic'
            ? { status: 'sleep', tag: '💤 50%催眠控場', bg: 'rgba(217,70,239,0.3)', color: '#f5d0fe' }
            : { status: 'toxic', tag: '☠️ 70%遞增劇毒', bg: 'rgba(168,85,247,0.32)', color: '#e9d5ff' };

      if (idx === 0) {
        move.spGain = 30;
        move.fx = { kind: 'leech', tag: '🌱 寄生吸血', bg: 'rgba(16,185,129,0.3)', color: '#6ee7b7' };
      } else if (idx === 1) {
        move.spGain = 26;
        move.fx = { kind: 'status', status: primaryStatus.status, chance: 0.68, turns: 3, tag: primaryStatus.tag, bg: primaryStatus.bg, color: primaryStatus.color };
      } else if (idx === 2) {
        move.spGain = 24;
        move.fx = { kind: 'status', status: primaryType === 'ghost' ? 'burn' : 'paralyze', chance: 0.55, turns: 2, tag: primaryType === 'ghost' ? '🔥 鬼火灼傷' : '⚡ 麻痺控場', bg: 'rgba(234,179,8,0.28)', color: '#fef08a' };
      } else if (idx === 3) {
        move.spGain = 22;
        move.fx = { kind: 'hex', tag: '🔮 異常雙倍痛', bg: 'rgba(192,132,252,0.32)', color: '#f3e8ff' };
      } else if (idx === 4) {
        move.spCost = arch.ultCost1;
        move.cooldown = 1;
        move.fx = { kind: 'drain', ratio: 0.5, tag: '💚 50%深度吸血', bg: 'rgba(16,185,129,0.32)', color: '#6ee7b7' };
      } else {
        move.spCost = arch.ultCost2;
        move.cooldown = 2;
        move.fx = { kind: 'hex', tag: '☠️ 控場處決大絕', bg: 'rgba(192,132,252,0.36)', color: '#f3e8ff' };
      }
    } else if (archetypeId === 'legendary') {
      if (idx === 0) {
        move.spGain = 28;
        move.fx = { kind: 'boost', tag: '👑 神威蓄力+35%', bg: 'rgba(250,204,21,0.28)', color: '#fef08a' };
      } else if (idx === 1) {
        move.spGain = 26;
        move.fx = { kind: 'pierce', tag: '⚔️ 無視護盾', bg: 'rgba(245,158,11,0.28)', color: '#fde68a' };
      } else if (idx === 2) {
        move.spGain = 24;
        move.cooldown = 1;
        move.dmg = Math.round(move.dmg * 1.15);
        move.fx = { kind: 'crit', chance: 0.45, tag: '💥 神獸重擊(冷卻1)', bg: 'rgba(244,63,94,0.3)', color: '#fda4af' };
      } else if (idx === 3) {
        move.spGain = 22;
        move.cooldown = 2;
        move.dmg = Math.round(move.dmg * 1.25);
        move.fx = { kind: 'pierce', tag: '🐉 毀滅衝擊(冷卻2)', bg: 'rgba(234,88,12,0.32)', color: '#fed7aa' };
      } else if (idx === 4) {
        move.spCost = arch.ultCost1;
        move.cooldown = 2;
        move.dmg = Math.round(move.dmg * 1.15);
        move.fx = { kind: 'pierce', tag: '🔥 神獸大絕(冷卻2)', bg: 'rgba(245,158,11,0.36)', color: '#fef08a' };
      } else {
        move.spCost = arch.ultCost2;
        move.cooldown = 3;
        move.dmg = Math.round(move.dmg * 1.22);
        move.fx = { kind: 'supercrit', chance: 0.55, tag: '👑 傳說終極(冷卻3)', bg: 'rgba(250,204,21,0.4)', color: '#fef9c3' };
      }
    } else {
      // growth (🥚 成長進化型) — super fast SP gain to trigger anime evolution!
      if (idx === 0) {
        move.spGain = 42;
        move.fx = { kind: 'boost', tag: '🥚 極速儲氣+42', bg: 'rgba(74,222,128,0.28)', color: '#bbf7d0' };
      } else if (idx === 1) {
        move.spGain = 38;
        move.fx = { kind: 'shield', tag: '🛡️ 成長守護+38氣', bg: 'rgba(56,189,248,0.28)', color: '#bae6fd' };
      } else if (idx === 2) {
        move.spGain = 34;
        move.fx = { kind: 'crit', chance: 0.4, tag: '✨ 潛能會心+34氣', bg: 'rgba(250,204,21,0.28)', color: '#fef08a' };
      } else if (idx === 3) {
        move.spGain = 30;
        move.fx = { kind: 'drain', ratio: 0.35, tag: '💚 韌性回血+30氣', bg: 'rgba(16,185,129,0.28)', color: '#6ee7b7' };
      } else if (idx === 4) {
        move.spCost = arch.ultCost1;
        move.fx = { kind: 'pierce', tag: '🔥 逆轉爆發技', bg: 'rgba(245,158,11,0.32)', color: '#fef08a' };
      } else {
        move.spCost = arch.ultCost2;
        move.cooldown = 1;
        move.fx = { kind: 'supercrit', chance: 0.5, tag: '🌟 羈絆終極一擊', bg: 'rgba(250,204,21,0.36)', color: '#fef08a' };
      }
    }

    if (isUlt && !move.spCost) move.spCost = arch.ultCost1;
    return move;
  });
}

/**
 * Compute Handicap & Legendary-vs-Standard balance multiplier.
 */
export function getHandicapModifiers(atkNum, atkPkmn, defPkmn, handicapMode) {
  let atkMult = 1.0;
  let dmgTakenMult = 1.0;

  if (handicapMode === 'auto') {
    // Non-legendary fighting a Legendary gets Giant-Slayer balance boost!
    if (atkPkmn.archetype !== 'legendary' && defPkmn.archetype === 'legendary') {
      atkMult *= 1.20;
    }
    if (atkPkmn.archetype === 'legendary' && defPkmn.archetype !== 'legendary') {
      dmgTakenMult *= 0.88;
    }
  } else if (handicapMode === 'kidAid') {
    if (atkNum === 2) atkMult *= 1.22;
    if (atkNum === 1) dmgTakenMult *= 0.85;
  } else if (handicapMode === 'dadAid') {
    if (atkNum === 1) atkMult *= 1.22;
    if (atkNum === 2) dmgTakenMult *= 0.85;
  }

  return { atkMult, dmgTakenMult };
}

/**
 * Calculate total 3v3 squad Cost.
 */
export function getSquadTotalCost(squad, getPokemon) {
  return squad.reduce((sum, f) => {
    const p = getPokemon(f.id);
    return sum + (p.cost || 3);
  }, 0);
}
