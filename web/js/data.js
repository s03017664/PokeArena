/**
 * PokeArena v2.0 — Official Pokémon Data, 18-Type Chart, HK Cantonese Aliases & PokéAPI Sync
 */

import {
  ARCHETYPES,
  resolveArchetype,
  resolvePokemonCost,
  resolveEntryAbility,
  decorateArchetypeMoves
} from './battleEngine.js';
import { normalizeQueryV55 } from './fuzzySearch.js';

export const ALL_18_TYPES = [
  { key: 'fire',     name: '火',     icon: '🔥', hex: '#f97316', glow: 'rgba(249,115,22,0.55)', grad: 'linear-gradient(135deg,#f97316,#dc2626)' },
  { key: 'water',    name: '水',     icon: '💧', hex: '#0ea5e9', glow: 'rgba(14,165,233,0.55)', grad: 'linear-gradient(135deg,#0ea5e9,#2563eb)' },
  { key: 'grass',    name: '草',     icon: '🌿', hex: '#10b981', glow: 'rgba(16,185,129,0.55)', grad: 'linear-gradient(135deg,#10b981,#16a34a)' },
  { key: 'electric', name: '電',     icon: '⚡', hex: '#eab308', glow: 'rgba(234,179,8,0.6)',   grad: 'linear-gradient(135deg,#facc15,#d97706)' },
  { key: 'dragon',   name: '龍',     icon: '🐉', hex: '#6366f1', glow: 'rgba(99,102,241,0.55)', grad: 'linear-gradient(135deg,#6366f1,#7c3aed)' },
  { key: 'psychic',  name: '超能力', icon: '🔮', hex: '#d946ef', glow: 'rgba(217,70,239,0.55)', grad: 'linear-gradient(135deg,#d946ef,#db2777)' },
  { key: 'fighting', name: '格鬥',   icon: '🥊', hex: '#e11d48', glow: 'rgba(225,29,72,0.55)',  grad: 'linear-gradient(135deg,#e11d48,#991b1b)' },
  { key: 'ghost',    name: '幽靈',   icon: '👻', hex: '#9333ea', glow: 'rgba(147,51,234,0.55)', grad: 'linear-gradient(135deg,#9333ea,#3b0764)' },
  { key: 'ice',      name: '冰',     icon: '❄️', hex: '#22d3ee', glow: 'rgba(34,211,238,0.55)', grad: 'linear-gradient(135deg,#22d3ee,#0284c7)' },
  { key: 'steel',    name: '鋼',     icon: '⚙️', hex: '#94a3b8', glow: 'rgba(148,163,184,0.55)', grad: 'linear-gradient(135deg,#94a3b8,#475569)' },
  { key: 'fairy',    name: '妖精',   icon: '✨', hex: '#f472b6', glow: 'rgba(244,114,182,0.55)', grad: 'linear-gradient(135deg,#f472b6,#e11d48)' },
  { key: 'dark',     name: '惡',     icon: '🌙', hex: '#52525b', glow: 'rgba(113,113,122,0.55)', grad: 'linear-gradient(135deg,#52525b,#18181b)' },
  { key: 'ground',   name: '地面',   icon: '🏜️', hex: '#d97706', glow: 'rgba(217,119,6,0.55)',  grad: 'linear-gradient(135deg,#d97706,#92400e)' },
  { key: 'rock',     name: '岩石',   icon: '🪨', hex: '#a8a29e', glow: 'rgba(168,162,158,0.55)', grad: 'linear-gradient(135deg,#78716c,#92400e)' },
  { key: 'flying',   name: '飛行',   icon: '🕊️', hex: '#38bdf8', glow: 'rgba(56,189,248,0.55)', grad: 'linear-gradient(135deg,#38bdf8,#6366f1)' },
  { key: 'bug',      name: '蟲',     icon: '🐛', hex: '#84cc16', glow: 'rgba(132,204,22,0.55)', grad: 'linear-gradient(135deg,#84cc16,#15803d)' },
  { key: 'poison',   name: '毒',     icon: '☠️', hex: '#a855f7', glow: 'rgba(168,85,247,0.55)', grad: 'linear-gradient(135deg,#a855f7,#701a75)' },
  { key: 'normal',   name: '一般',   icon: '⭐', hex: '#64748b', glow: 'rgba(100,116,139,0.5)', grad: 'linear-gradient(135deg,#64748b,#334155)' }
];

export const TYPE_MAP = Object.fromEntries(ALL_18_TYPES.map((t) => [t.key, t]));

export function getTypeMeta(key) {
  return TYPE_MAP[key] || TYPE_MAP.normal;
}

// Official 18-type super-effective & resistance chart (balanced for parent-kid play)
export const TYPE_SUPER = {
  fire:     ['grass', 'ice', 'bug', 'steel'],
  water:    ['fire', 'ground', 'rock'],
  grass:    ['water', 'ground', 'rock'],
  electric: ['water', 'flying'],
  dragon:   ['dragon'],
  psychic:  ['fighting', 'poison'],
  fighting: ['normal', 'ice', 'rock', 'dark', 'steel'],
  ghost:    ['psychic', 'ghost'],
  ice:      ['grass', 'ground', 'flying', 'dragon'],
  steel:    ['ice', 'rock', 'fairy'],
  fairy:    ['fighting', 'dragon', 'dark'],
  dark:     ['psychic', 'ghost'],
  ground:   ['fire', 'electric', 'poison', 'rock', 'steel'],
  rock:     ['fire', 'ice', 'flying', 'bug'],
  flying:   ['grass', 'fighting', 'bug'],
  bug:      ['grass', 'psychic', 'dark'],
  poison:   ['grass', 'fairy'],
  normal:   []
};

export const TYPE_RESIST = {
  fire:     ['fire', 'water', 'rock', 'dragon'],
  water:    ['water', 'grass', 'dragon'],
  grass:    ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon', 'steel'],
  electric: ['electric', 'grass', 'dragon', 'ground'],
  dragon:   ['steel', 'fairy'],
  psychic:  ['psychic', 'steel', 'dark'],
  fighting: ['poison', 'flying', 'psychic', 'bug', 'fairy', 'ghost'],
  ghost:    ['dark', 'normal'],
  ice:      ['fire', 'water', 'ice', 'steel'],
  steel:    ['fire', 'water', 'electric', 'steel'],
  fairy:    ['fire', 'poison', 'steel'],
  dark:     ['fighting', 'dark', 'fairy'],
  ground:   ['grass', 'bug', 'flying'],
  rock:     ['fighting', 'ground', 'steel'],
  flying:   ['electric', 'rock', 'steel'],
  bug:      ['fire', 'fighting', 'poison', 'flying', 'ghost', 'steel', 'fairy'],
  poison:   ['poison', 'ground', 'rock', 'ghost', 'steel'],
  normal:   ['rock', 'steel', 'ghost']
};

export function getEffectiveness(atkType, defTypes) {
  const list = Array.isArray(defTypes) ? defTypes : [defTypes];
  let mult = 1.0;
  list.forEach((dt) => {
    if ((TYPE_SUPER[atkType] || []).includes(dt)) mult *= 1.35;
    else if ((TYPE_RESIST[atkType] || []).includes(dt)) mult *= 0.78;
  });
  mult = Math.max(0.6, Math.min(1.65, Number(mult.toFixed(2))));
  if (mult >= 1.2) return { mult, label: '效果絕佳！' };
  if (mult <= 0.85) return { mult, label: '效果唔太好...' };
  return { mult: 1.0, label: '' };
}

export const TRANSFORM_ART_MAP = {
  mega: {
    3: 10033, 6: 10034, 9: 10036, 94: 10038, 130: 10041, 150: 10043,
    282: 10051, 376: 10076, 382: 10077, 383: 10078, 384: 10079,
    445: 10058, 448: 10059, 658: 10117, 888: 10188, 889: 10189
  },
  gmax: {
    3: 10195, 6: 10196, 9: 10197, 25: 10199, 68: 10201, 94: 10202,
    131: 10204, 143: 10206, 812: 10209, 815: 10210, 818: 10211, 890: 10190
  },
  tera: {
    1017: 1017,
    1024: 10276
  }
};

// v5.4 Curated Official Transform Forms Registry (Mega X/Y, Ash-Greninja, G-Max, Primal, Crowned, Tera)
export const OFFICIAL_TRANSFORM_FORMS = {
  3: {
    mega: [{ id: 10033, name: '超級妙蛙花', badge: '🧬 Mega', types: ['grass', 'poison'] }],
    gmax: [{ id: 10195, name: '超極巨化妙蛙花', badge: '⚡ 超極巨化', types: ['grass', 'poison'] }]
  },
  6: {
    mega: [
      { id: 10034, name: '超級噴火龍 X', badge: '🧬 Mega X', types: ['fire', 'dragon'] },
      { id: 10035, name: '超級噴火龍 Y', badge: '🧬 Mega Y', types: ['fire', 'flying'] }
    ],
    gmax: [{ id: 10196, name: '超極巨化噴火龍', badge: '⚡ 超極巨化', types: ['fire', 'flying'] }]
  },
  9: {
    mega: [{ id: 10036, name: '超級水箭龜', badge: '🧬 Mega', types: ['water'] }],
    gmax: [{ id: 10197, name: '超極巨化水箭龜', badge: '⚡ 超極巨化', types: ['water'] }]
  },
  25: {
    gmax: [{ id: 10199, name: '超極巨化皮卡丘', badge: '⚡ 超極巨化', types: ['electric'] }]
  },
  68: {
    gmax: [{ id: 10201, name: '超極巨化怪力', badge: '⚡ 超極巨化', types: ['fighting'] }]
  },
  94: {
    mega: [{ id: 10038, name: '超級耿鬼', badge: '🧬 Mega', types: ['ghost', 'poison'] }],
    gmax: [{ id: 10202, name: '超極巨化耿鬼', badge: '⚡ 超極巨化', types: ['ghost', 'poison'] }]
  },
  130: {
    mega: [{ id: 10041, name: '超級暴鯉龍', badge: '🧬 Mega', types: ['water', 'dark'] }]
  },
  131: {
    gmax: [{ id: 10204, name: '超極巨化拉普拉斯', badge: '⚡ 超極巨化', types: ['water', 'ice'] }]
  },
  143: {
    gmax: [{ id: 10206, name: '超極巨化卡比獸', badge: '⚡ 超極巨化', types: ['normal'] }]
  },
  150: {
    mega: [
      { id: 10043, name: '超級超夢 X', badge: '🧬 Mega X', types: ['psychic', 'fighting'] },
      { id: 10044, name: '超級超夢 Y', badge: '🧬 Mega Y', types: ['psychic'] }
    ]
  },
  282: {
    mega: [{ id: 10051, name: '超級沙奈朵', badge: '🧬 Mega', types: ['psychic', 'fairy'] }]
  },
  376: {
    mega: [{ id: 10076, name: '超級巨金怪', badge: '🧬 Mega', types: ['steel', 'psychic'] }]
  },
  382: {
    mega: [{ id: 10077, name: '原始蓋歐卡', badge: '🌊 原始回歸', types: ['water'] }]
  },
  383: {
    mega: [{ id: 10078, name: '原始固拉多', badge: '🌋 原始回歸', types: ['ground', 'fire'] }]
  },
  384: {
    mega: [{ id: 10079, name: '超級烈空坐', badge: '🧬 Mega', types: ['dragon', 'flying'] }]
  },
  445: {
    mega: [{ id: 10058, name: '超級烈咬陸鯊', badge: '🧬 Mega', types: ['dragon', 'ground'] }]
  },
  448: {
    mega: [{ id: 10059, name: '超級路卡利歐', badge: '🧬 Mega', types: ['fighting', 'steel'] }]
  },
  658: {
    mega: [{ id: 10117, name: '小智版甲賀忍蛙', badge: '💧 羈絆變身', types: ['water', 'dark'] }]
  },
  812: {
    gmax: [{ id: 10209, name: '超極巨化轟擂金剛猩', badge: '⚡ 超極巨化', types: ['grass'] }]
  },
  815: {
    gmax: [{ id: 10210, name: '超極巨化閃焰王牌', badge: '⚡ 超極巨化', types: ['fire'] }]
  },
  818: {
    gmax: [{ id: 10211, name: '超極巨化千面避役', badge: '⚡ 超極巨化', types: ['water'] }]
  },
  888: {
    mega: [{ id: 10188, name: '蒼響 (劍之王)', badge: '⚔️ 劍之王', types: ['fairy', 'steel'] }]
  },
  889: {
    mega: [{ id: 10189, name: '藏瑪然特 (盾之王)', badge: '🛡️ 盾之王', types: ['fighting', 'steel'] }]
  },
  890: {
    gmax: [{ id: 10190, name: '無極巨化無極汰那', badge: '⚡ 無極巨化', types: ['poison', 'dragon'] }]
  },
  1017: {
    tera: [{ id: 1017, name: '厄鬼椪 (太晶化)', badge: '💎 太晶化', types: ['grass'] }]
  },
  1024: {
    tera: [{ id: 10276, name: '太樂巴戈斯 (太晶形態)', badge: '💎 太晶形態', types: ['normal'] }]
  }
};

// 20 Signature Parent-Kid Roster Fighters (extended dynamically by all 1,025+ Pokémon & forms)
export const POKEMON_LIST = [
  {
    id: 'charizard', dexId: 6, name: '噴火龍', en: 'Charizard', type: 'fire', types: ['fire', 'flying'], maxHp: 260,
    moves: [
      { name: '火花', dmg: 25, kind: 'normal', spGain: 30, desc: '向對手吐出細小火焰攻擊' },
      { name: '火焰牙', dmg: 35, kind: 'normal', spGain: 25, desc: '用燃燒嘅尖牙咬住對手' },
      { name: '龍爪', dmg: 40, kind: 'normal', spGain: 25, desc: '用鋒利龍爪用力劈開對手' },
      { name: '噴射火焰', dmg: 48, kind: 'normal', spGain: 20, desc: '噴出猛烈高溫火焰柱灼燒對手' },
      { name: '大字爆炎', dmg: 85, kind: 'ult', spCost: 60, desc: '射出巨大嘅「大」字形烈焰炸裂！' },
      { name: '爆炸烈焰', dmg: 115, kind: 'ult', spCost: 100, desc: '終極火系絕招！用毀滅性火海吞噬對手！' }
    ]
  },
  {
    id: 'cinderace', dexId: 815, name: '閃焰王牌', en: 'Cinderace', type: 'fire', types: ['fire'], maxHp: 245,
    moves: [
      { name: '電光一閃', dmg: 25, kind: 'normal', spGain: 35, desc: '高速衝撞對手搶佔先機' },
      { name: '蓄能焰襲', dmg: 35, kind: 'normal', spGain: 30, desc: '全身包住火焰高速衝鋒' },
      { name: '二連踢', dmg: 40, kind: 'normal', spGain: 25, desc: '快速連續踢擊對手兩次' },
      { name: '火焰踢', dmg: 46, kind: 'normal', spGain: 20, desc: '使出纏繞烈火嘅強勁飛踢' },
      { name: '閃焰衝鋒', dmg: 85, kind: 'ult', spCost: 60, desc: '化身火球全速撞向對手！' },
      { name: '火焰球', dmg: 110, kind: 'ult', spCost: 100, desc: '專屬絕招！踢出超高溫巨型火焰足球！' }
    ]
  },
  {
    id: 'blastoise', dexId: 9, name: '水箭龜', en: 'Blastoise', type: 'water', types: ['water'], maxHp: 280,
    moves: [
      { name: '水槍', dmg: 25, kind: 'normal', spGain: 30, desc: '猛烈噴射水流攻擊對手' },
      { name: '泡沫光線', dmg: 34, kind: 'normal', spGain: 30, desc: '發射大量強力泡沫衝擊對手' },
      { name: '水之波動', dmg: 40, kind: 'normal', spGain: 25, desc: '用強烈水流震盪波攻擊對手' },
      { name: '水流尾', dmg: 46, kind: 'normal', spGain: 20, desc: '捲起狂暴巨浪般嘅尾巴橫掃' },
      { name: '水炮', dmg: 85, kind: 'ult', spCost: 60, desc: '背上雙炮噴出超強高壓水柱！' },
      { name: '加農水炮', dmg: 115, kind: 'ult', spCost: 100, desc: '水系終極絕招！釋放海嘯級巨型水炮！' }
    ]
  },
  {
    id: 'greninja', dexId: 658, name: '甲賀忍蛙', en: 'Greninja', type: 'water', types: ['water', 'dark'], maxHp: 240,
    moves: [
      { name: '飛水手裏劍', dmg: 28, kind: 'normal', spGain: 35, desc: '連續投擲水流造成嘅忍者飛鏢' },
      { name: '燕返', dmg: 35, kind: 'normal', spGain: 25, desc: '以迅雷不及掩耳嘅速度斬擊對手' },
      { name: '暗襲要害', dmg: 42, kind: 'normal', spGain: 25, desc: '趁對手不備精準斬擊弱點' },
      { name: '水流裂破', dmg: 48, kind: 'normal', spGain: 20, desc: '用高壓水流利刃劈開對手防禦' },
      { name: '衝浪巨浪', dmg: 82, kind: 'ult', spCost: 60, desc: '捲起鋪天蓋地嘅巨浪衝擊全場！' },
      { name: '巨大黃金水手裏劍', dmg: 112, kind: 'ult', spCost: 100, desc: '羈絆絕招！凝聚巨型發光水手裏劍一擊必殺！' }
    ]
  },
  {
    id: 'venusaur', dexId: 3, name: '妙蛙花', en: 'Venusaur', type: 'grass', types: ['grass', 'poison'], maxHp: 275,
    moves: [
      { name: '藤鞭', dmg: 25, kind: 'normal', spGain: 35, desc: '甩出兩條長藤鞭打對手' },
      { name: '飛葉快刀', dmg: 35, kind: 'normal', spGain: 25, desc: '射出無數鋒利樹葉切割對手' },
      { name: '種子炸彈', dmg: 42, kind: 'normal', spGain: 25, desc: '從高空擲下硬殼種子爆炸攻擊' },
      { name: '能量球', dmg: 46, kind: 'normal', spGain: 20, desc: '匯聚大自然力量發射綠色光球' },
      { name: '日光束', dmg: 88, kind: 'ult', spCost: 60, desc: '吸收陽光射出耀眼嘅超級雷射光束！' },
      { name: '瘋狂植物', dmg: 115, kind: 'ult', spCost: 100, desc: '草系終極絕招！召喚巨型狂暴樹根貫穿地面！' }
    ]
  },
  {
    id: 'rillaboom', dexId: 812, name: '轟擂金剛猩', en: 'Rillaboom', type: 'grass', types: ['grass'], maxHp: 270,
    moves: [
      { name: '木枝突刺', dmg: 26, kind: 'normal', spGain: 30, desc: '用堅硬鼓棒猛力突刺對手' },
      { name: '青草滑梯', dmg: 36, kind: 'normal', spGain: 30, desc: '沿住草地高速滑行撞擊對手' },
      { name: '拍落', dmg: 40, kind: 'normal', spGain: 25, desc: '用巨掌狠狠拍擊對手' },
      { name: '木槌', dmg: 48, kind: 'normal', spGain: 20, desc: '用粗大樹幹重重敲擊對手' },
      { name: '鼓擊', dmg: 86, kind: 'ult', spCost: 60, desc: '狂打樹幹巨鼓引發超強草系震波！' },
      { name: '超極巨狂烈狂打', dmg: 112, kind: 'ult', spCost: 100, desc: '終極絕招！巨型樹根隨鼓聲猛烈轟炸對手！' }
    ]
  },
  {
    id: 'pikachu', dexId: 25, name: '皮卡丘', en: 'Pikachu', type: 'electric', types: ['electric'], maxHp: 230,
    moves: [
      { name: '電擊', dmg: 25, kind: 'normal', spGain: 35, desc: '釋放電流電擊對手' },
      { name: '電球', dmg: 35, kind: 'normal', spGain: 30, desc: '高速擲出閃電凝聚嘅電氣光球' },
      { name: '鐵尾', dmg: 42, kind: 'normal', spGain: 25, desc: '把尾巴變成鋼鐵般堅硬猛力抽打' },
      { name: '十萬伏特', dmg: 50, kind: 'normal', spGain: 20, desc: '皮卡丘招牌絕技！釋放十萬伏特強勁電流！' },
      { name: '打雷', dmg: 88, kind: 'ult', spCost: 60, desc: '召喚從天而降嘅巨型轟雷劈落對手！' },
      { name: '千萬伏特', dmg: 118, kind: 'ult', spCost: 100, desc: '七彩超級大絕招！釋放千萬伏特雷霆風暴！' }
    ]
  },
  {
    id: 'zeraora', dexId: 807, name: '捷拉奧拉', en: 'Zeraora', type: 'electric', types: ['electric'], maxHp: 250,
    moves: [
      { name: '電光一閃', dmg: 26, kind: 'normal', spGain: 35, desc: '化作閃電殘影極速突襲' },
      { name: '雷電拳', dmg: 38, kind: 'normal', spGain: 25, desc: '雙拳纏繞高壓電流重擊對手' },
      { name: '瘋狂伏特', dmg: 44, kind: 'normal', spGain: 25, desc: '全身放電猛烈衝撞對手' },
      { name: '近身雷爪', dmg: 48, kind: 'normal', spGain: 20, desc: '用帶電利爪連環高速撕裂' },
      { name: '等離子閃電拳', dmg: 90, kind: 'ult', spCost: 60, desc: '專屬絕招！雙拳釋放等離子電漿轟爆全場！' },
      { name: '終極伏特狂雷閃', dmg: 115, kind: 'ult', spCost: 100, desc: '化身雷神降下超巨大雷電光柱！' }
    ]
  },
  {
    id: 'dragonite', dexId: 149, name: '快龍', en: 'Dragonite', type: 'dragon', types: ['dragon', 'flying'], maxHp: 275,
    moves: [
      { name: '龍捲風', dmg: 26, kind: 'normal', spGain: 35, desc: '拍動雙翼捲起猛烈龍捲風' },
      { name: '神速', dmg: 38, kind: 'normal', spGain: 30, desc: '以睇唔見嘅超高速衝撞對手' },
      { name: '龍之波動', dmg: 44, kind: 'normal', spGain: 25, desc: '張口發射強大嘅龍系衝擊波' },
      { name: '龍之俯衝', dmg: 50, kind: 'normal', spGain: 20, desc: '裹住驚人龍氣從高空猛力俯衝' },
      { name: '逆鱗', dmg: 90, kind: 'ult', spCost: 60, desc: '爆發出無盡龍族力量狂暴連擊！' },
      { name: '流星群', dmg: 118, kind: 'ult', spCost: 100, desc: '龍系最強絕招！從宇宙召喚大量隕石轟炸！' }
    ]
  },
  {
    id: 'rayquaza', dexId: 384, name: '烈空坐', en: 'Rayquaza', type: 'dragon', types: ['dragon', 'flying'], maxHp: 285,
    moves: [
      { name: '空氣斬', dmg: 28, kind: 'normal', spGain: 30, desc: '射出鋒利氣流利刃斬開空氣' },
      { name: '咬碎', dmg: 36, kind: 'normal', spGain: 30, desc: '用強大顎力咬碎對手防禦' },
      { name: '龍爪連斬', dmg: 45, kind: 'normal', spGain: 25, desc: '高速揮舞翡翠龍爪猛烈斬擊' },
      { name: '破壞光線', dmg: 52, kind: 'normal', spGain: 20, desc: '發射超強烈金色能量光線' },
      { name: '龍星群', dmg: 92, kind: 'ult', spCost: 60, desc: '召喚天空流星雨無差別轟擊對手！' },
      { name: '畫龍點睛', dmg: 120, kind: 'ult', spCost: 100, desc: '傳說級專屬絕招！從大氣層極速俯衝粉碎一切！' }
    ]
  },
  {
    id: 'mewtwo', dexId: 150, name: '超夢', en: 'Mewtwo', type: 'psychic', types: ['psychic'], maxHp: 270,
    moves: [
      { name: '念力', dmg: 28, kind: 'normal', spGain: 35, desc: '用強大精神念力震飛對手' },
      { name: '幻象光線', dmg: 38, kind: 'normal', spGain: 25, desc: '射出不可思議嘅彩虹精神光線' },
      { name: '波導彈', dmg: 44, kind: 'normal', spGain: 25, desc: '凝聚藍色氣功光彈必中攻擊' },
      { name: '精神強念', dmg: 50, kind: 'normal', spGain: 20, desc: '釋放超強念動力直接壓制對手' },
      { name: '精神擊破', dmg: 92, kind: 'ult', spCost: 60, desc: '專屬絕招！把精神念波實體化猛烈爆破！' },
      { name: '至高精神破壞波', dmg: 120, kind: 'ult', spCost: 100, desc: '超能力終極大絕！引發毀天滅地嘅念力風暴！' }
    ]
  },
  {
    id: 'gardevoir', dexId: 282, name: '沙奈朵', en: 'Gardevoir', type: 'psychic', types: ['psychic', 'fairy'], maxHp: 245,
    moves: [
      { name: '魔法葉', dmg: 25, kind: 'normal', spGain: 35, desc: '射出會自動追蹤對手嘅發光樹葉' },
      { name: '吸取之吻', dmg: 34, kind: 'normal', spGain: 30, desc: '用粉紅魔力光波吸取對手體力' },
      { name: '魔法閃耀', dmg: 42, kind: 'normal', spGain: 25, desc: '釋放耀眼星光衝擊對手' },
      { name: '精神衝擊', dmg: 48, kind: 'normal', spGain: 20, desc: '射出集中嘅心靈光束擊穿對手' },
      { name: '月亮之力', dmg: 88, kind: 'ult', spCost: 60, desc: '借用明月力量降下強大月光砲擊！' },
      { name: '黑洞念力風暴', dmg: 112, kind: 'ult', spCost: 100, desc: '全力守護夥伴！召喚迷你黑洞吞噬對手！' }
    ]
  },
  {
    id: 'lucario', dexId: 448, name: '路卡利歐', en: 'Lucario', type: 'fighting', types: ['fighting', 'steel'], maxHp: 255,
    moves: [
      { name: '發勁', dmg: 26, kind: 'normal', spGain: 35, desc: '運氣出掌發出強力衝擊波' },
      { name: '金屬爪', dmg: 36, kind: 'normal', spGain: 25, desc: '用鋼鐵利爪迅速劈向對手' },
      { name: '骨棒亂打', dmg: 42, kind: 'normal', spGain: 25, desc: '凝聚藍色光棒連續快速敲打' },
      { name: '波導彈', dmg: 48, kind: 'normal', spGain: 20, desc: '招牌招式！雙手推出巨大波導能量球' },
      { name: '近身戰', dmg: 88, kind: 'ult', spCost: 60, desc: '貼身發動狂風暴雨般嘅連續拳腳攻擊！' },
      { name: '超極巨波導爆發', dmg: 115, kind: 'ult', spCost: 100, desc: '終極絕招！釋放全力量超巨型波導光球！' }
    ]
  },
  {
    id: 'machamp', dexId: 68, name: '怪力', en: 'Machamp', type: 'fighting', types: ['fighting'], maxHp: 275,
    moves: [
      { name: '空手劈', dmg: 28, kind: 'normal', spGain: 30, desc: '用手刀猛力劈向對手' },
      { name: '踢倒', dmg: 36, kind: 'normal', spGain: 30, desc: '大力掃堂腿將對手踢飛' },
      { name: '地球上投', dmg: 44, kind: 'normal', spGain: 25, desc: '抱起對手衝上高空旋轉摔落地面' },
      { name: '十字劈', dmg: 50, kind: 'normal', spGain: 20, desc: '雙手交叉使出超重劈擊' },
      { name: '爆裂拳', dmg: 90, kind: 'ult', spCost: 60, desc: '凝聚全身怪力轟出震碎大地嘅一拳！' },
      { name: '全力無雙激烈拳', dmg: 116, kind: 'ult', spCost: 100, desc: '四臂齊發每秒五百拳嘅超級連打絕招！' }
    ]
  },
  {
    id: 'gengar', dexId: 94, name: '耿鬼', en: 'Gengar', type: 'ghost', types: ['ghost', 'poison'], maxHp: 245,
    moves: [
      { name: '舌舔', dmg: 24, kind: 'normal', spGain: 35, desc: '伸出長舌頭嚇親同攻擊對手' },
      { name: '暗影拳', dmg: 36, kind: 'normal', spGain: 30, desc: '從黑影中突然伸出拳頭必中攻擊' },
      { name: '污泥炸彈', dmg: 44, kind: 'normal', spGain: 25, desc: '投擲紫色毒泥炸彈炸向對手' },
      { name: '暗影球', dmg: 50, kind: 'normal', spGain: 20, desc: '投出漆黑神秘嘅幽靈能量球' },
      { name: '食夢幽影', dmg: 88, kind: 'ult', spCost: 60, desc: '召喚暗影漩渦吞噬對手嘅體力！' },
      { name: '無盡暗夜之誘惑', dmg: 114, kind: 'ult', spCost: 100, desc: '幽靈終極絕招！展開異次元黑影空間重擊對手！' }
    ]
  },
  {
    id: 'dragapult', dexId: 887, name: '多龍巴魯托', en: 'Dragapult', type: 'ghost', types: ['dragon', 'ghost'], maxHp: 255,
    moves: [
      { name: '驚嚇', dmg: 25, kind: 'normal', spGain: 35, desc: '突然現身大叫嚇對手一跳' },
      { name: '急速折返', dmg: 36, kind: 'normal', spGain: 30, desc: '超音速撞擊對手後靈活閃開' },
      { name: '潛靈奇襲', dmg: 45, kind: 'normal', spGain: 25, desc: '消失於影中再從背後突襲' },
      { name: '龍之箭', dmg: 50, kind: 'normal', spGain: 20, desc: '從雙角高速發射兩隻多龍梅西亞衝擊' },
      { name: '幽靈飛彈群', dmg: 88, kind: 'ult', spCost: 60, desc: '連環發射超音速幽靈光彈轟炸！' },
      { name: '究極龍箭風暴', dmg: 115, kind: 'ult', spCost: 100, desc: '專屬絕招！引發紫紅龍影衝擊波貫穿全場！' }
    ]
  },
  {
    id: 'lapras', dexId: 131, name: '拉普拉斯', en: 'Lapras', type: 'ice', types: ['water', 'ice'], maxHp: 285,
    moves: [
      { name: '冰礫', dmg: 25, kind: 'normal', spGain: 35, desc: '快速射出尖銳小冰塊攻擊對手' },
      { name: '冷凍之風', dmg: 35, kind: 'normal', spGain: 30, desc: '吹出冰冷刺骨嘅寒風凍住對手' },
      { name: '水流環擊', dmg: 42, kind: 'normal', spGain: 25, desc: '捲起冰涼海浪衝擊對手' },
      { name: '急凍光線', dmg: 50, kind: 'normal', spGain: 20, desc: '射出極低溫冰凍光束結冰攻擊' },
      { name: '暴風雪', dmg: 88, kind: 'ult', spCost: 60, desc: '召喚猛烈冰雪風暴席捲整個戰場！' },
      { name: '絕對零度', dmg: 115, kind: 'ult', spCost: 100, desc: '冰系終極絕招！一瞬間將周圍凍成冰雕！' }
    ]
  },
  {
    id: 'glaceon', dexId: 471, name: '冰伊布', en: 'Glaceon', type: 'ice', types: ['ice'], maxHp: 245,
    moves: [
      { name: '細雪', dmg: 25, kind: 'normal', spGain: 35, desc: '吹出閃亮細雪凍結對手' },
      { name: '冰凍牙', dmg: 35, kind: 'normal', spGain: 30, desc: '用帶住寒氣嘅尖牙咬住對手' },
      { name: '鏡面反射', dmg: 42, kind: 'normal', spGain: 25, desc: '用冰晶鏡面折射強光攻擊' },
      { name: '冷凍乾燥', dmg: 48, kind: 'normal', spGain: 20, desc: '瞬間急凍對手，連水系都頂唔順' },
      { name: '鑽石星塵', dmg: 86, kind: 'ult', spCost: 60, desc: '降下無數鋒利冰鑽結晶連環打擊！' },
      { name: '激狂大地萬里冰', dmg: 112, kind: 'ult', spCost: 100, desc: '冰系超大絕！喚出巨型冰山轟然壓落！' }
    ]
  },
  {
    id: 'metagross', dexId: 376, name: '巨金怪', en: 'Metagross', type: 'steel', types: ['steel', 'psychic'], maxHp: 280,
    moves: [
      { name: '子彈拳', dmg: 28, kind: 'normal', spGain: 35, desc: '如子彈般極速出拳連擊對手' },
      { name: '意念頭錘', dmg: 38, kind: 'normal', spGain: 25, desc: '把念力集中喺額頭猛力撞擊' },
      { name: '加農光炮', dmg: 44, kind: 'normal', spGain: 25, desc: '聚集全身金屬光芒發射銀色雷射' },
      { name: '彗星拳', dmg: 52, kind: 'normal', spGain: 20, desc: '招牌招式！如彗星墜落般轟出超重鋼鐵拳' },
      { name: '鐵蹄光線', dmg: 90, kind: 'ult', spCost: 60, desc: '釋放毀滅性銀白鋼鐵能量大砲！' },
      { name: '超絕螺旋連擊', dmg: 116, kind: 'ult', spCost: 100, desc: '鋼系終極絕招！四臂合體高速鑽擊粉碎對手！' }
    ]
  },
  {
    id: 'zacian', dexId: 888, name: '蒼響', en: 'Zacian', type: 'steel', types: ['fairy', 'steel'], maxHp: 265, isLegendary: true,
    moves: [
      { name: '電光斬', dmg: 28, kind: 'normal', spGain: 35, desc: '銜住長劍極速掠過斬擊對手' },
      { name: '聖劍', dmg: 38, kind: 'normal', spGain: 30, desc: '用神聖劍光無視防禦劈開對手' },
      { name: '嬉鬧突襲', dmg: 44, kind: 'normal', spGain: 25, desc: '靈活跳躍連環突擊對手' },
      { name: '鐵頭撞擊', dmg: 50, kind: 'normal', spGain: 20, desc: '用鋼鐵般堅硬嘅力量猛衝' },
      { name: '王者劍舞斬', dmg: 92, kind: 'ult', spCost: 60, desc: '舞動聖劍斬出交叉金色衝擊波！' },
      { name: '巨獸斬', dmg: 122, kind: 'ult', spCost: 100, desc: '傳說專屬絕招！長劍化為巨型光刃一刀兩斷！' }
    ]
  },
  // ICONIC TANK: SNORLAX
  {
    id: 'snorlax', dexId: 143, name: '卡比獸', en: 'Snorlax', type: 'normal', types: ['normal'], maxHp: 310,
    moves: [
      { name: '重磅衝撞', dmg: 28, kind: 'normal', spGain: 30, desc: '憑龐大體重壓制對手並張開反傷護盾' },
      { name: '睡覺回復', dmg: 22, kind: 'normal', spGain: 25, desc: '打個小盹瞬間回復大量體力' },
      { name: '泰山壓頂', dmg: 42, kind: 'normal', spGain: 25, desc: '從高空壓落對手，血越低反擊越痛' },
      { name: '十萬馬力', dmg: 48, kind: 'normal', spGain: 22, desc: '全身爆發怪力猛烈衝撞' },
      { name: '終極衝擊', dmg: 88, kind: 'ult', spCost: 60, desc: '全力撞飛對手並回復體力！' },
      { name: '超極巨資源再生', dmg: 114, kind: 'ult', spCost: 95, desc: '巨大身軀轟鳴壓境，破盾同時築起鐵壁！' }
    ]
  },
  // ICONIC LEGENDARIES: GROUDON & MIRAIDON
  {
    id: 'groudon', dexId: 383, name: '固拉多', en: 'Groudon', type: 'ground', types: ['ground'], maxHp: 290, isLegendary: true,
    moves: [
      { name: '原始之力', dmg: 30, kind: 'normal', spGain: 28, desc: '喚醒太古大地之力強化下招威力' },
      { name: '火焰拳', dmg: 40, kind: 'normal', spGain: 26, desc: '烈日下揮出熾熱熔岩重拳' },
      { name: '地震', dmg: 52, kind: 'normal', spGain: 24, desc: '震撼全場大地嘅毀滅性強震' },
      { name: '噴火烈焰', dmg: 58, kind: 'normal', spGain: 22, desc: '爆發火山熔岩柱轟擊對手' },
      { name: '大地之力爆發', dmg: 94, kind: 'ult', spCost: 75, desc: '從地心噴發超巨大熔岩能量柱！' },
      { name: '斷崖之劍', dmg: 126, kind: 'ult', spCost: 110, desc: '固拉多傳說專屬絕招！裂開大地召喚巨型岩刃貫穿一切！' }
    ]
  },
  {
    id: 'miraidon', dexId: 1008, name: '密勒頓', en: 'Miraidon', type: 'electric', types: ['electric', 'dragon'], maxHp: 280, isLegendary: true,
    moves: [
      { name: '充電光束', dmg: 30, kind: 'normal', spGain: 28, desc: '釋放高壓等離子電流並蓄積神威' },
      { name: '拋物面充電', dmg: 40, kind: 'normal', spGain: 26, desc: '貫穿護盾嘅未來電能脈衝' },
      { name: '龍之波動', dmg: 50, kind: 'normal', spGain: 24, desc: '高速噴射紫藍未來龍系光砲' },
      { name: '十萬伏特超載', dmg: 56, kind: 'normal', spGain: 22, desc: '強子引擎超頻放出高壓電流' },
      { name: '流星群', dmg: 95, kind: 'ult', spCost: 75, desc: '召喚未來星隕狂轟戰場！' },
      { name: '閃電猛衝', dmg: 126, kind: 'ult', spCost: 110, desc: '密勒頓傳說專屬絕招！化作光速閃電龍貫穿對手！' }
    ]
  },
  // ICONIC GROWTH / EVOLUTION STARTERS (🥚 成長進化型)
  {
    id: 'charmander', dexId: 4, name: '小火龍', en: 'Charmander', type: 'fire', types: ['fire'], maxHp: 215, canEvolve: true,
    moves: [
      { name: '抓', dmg: 22, kind: 'normal', spGain: 42, desc: '靈活爪擊並極速蓄積進化氣力' },
      { name: '火花', dmg: 28, kind: 'normal', spGain: 38, desc: '吐出炙熱火花同時防備反擊' },
      { name: '火焰漩渦', dmg: 34, kind: 'normal', spGain: 34, desc: '捲起小火圈困住對手' },
      { name: '噴射火焰', dmg: 42, kind: 'normal', spGain: 30, desc: '全力噴出高溫火焰柱' },
      { name: '蓄能爆炎', dmg: 76, kind: 'ult', spCost: 55, desc: '燃起尾巴烈火全力突擊！' },
      { name: '進化之炎', dmg: 98, kind: 'ult', spCost: 85, desc: '激發小火龍無限潛能嘅羈絆烈焰！' }
    ]
  },
  {
    id: 'bulbasaur', dexId: 1, name: '妙蛙種子', en: 'Bulbasaur', type: 'grass', types: ['grass', 'poison'], maxHp: 220, canEvolve: true,
    moves: [
      { name: '藤鞭', dmg: 22, kind: 'normal', spGain: 42, desc: '甩出雙藤快速蓄積進化氣力' },
      { name: '飛葉快刀', dmg: 28, kind: 'normal', spGain: 38, desc: '射出銳利葉刃並張開守護' },
      { name: '種子機關槍', dmg: 34, kind: 'normal', spGain: 34, desc: '連發硬殼種子突襲對手' },
      { name: '超級吸取', dmg: 40, kind: 'normal', spGain: 30, desc: '吸取對手體力回復自己' },
      { name: '能量球', dmg: 76, kind: 'ult', spCost: 55, desc: '匯聚森林生命力發射光球！' },
      { name: '陽光烈焰', dmg: 98, kind: 'ult', spCost: 85, desc: '背上花苞綻放耀眼陽光雷射！' }
    ]
  },
  {
    id: 'squirtle', dexId: 7, name: '傑尼龜', en: 'Squirtle', type: 'water', types: ['water'], maxHp: 220, canEvolve: true,
    moves: [
      { name: '水槍', dmg: 22, kind: 'normal', spGain: 42, desc: '高速噴射水柱並極速儲氣' },
      { name: '縮入殼中', dmg: 26, kind: 'normal', spGain: 38, desc: '縮殼衝撞並張開減傷防禦' },
      { name: '水之波動', dmg: 35, kind: 'normal', spGain: 34, desc: '發射震盪水波重擊對手' },
      { name: '水流尾', dmg: 42, kind: 'normal', spGain: 30, desc: '捲起海浪尾巴橫掃對手' },
      { name: '水流噴射', dmg: 76, kind: 'ult', spCost: 55, desc: '化身高速水彈衝鋒！' },
      { name: '高壓水炮', dmg: 98, kind: 'ult', spCost: 85, desc: '激發全部潛能射出強力水炮！' }
    ]
  },
  {
    id: 'pichu', dexId: 172, name: '皮丘', en: 'Pichu', type: 'electric', types: ['electric'], maxHp: 205, canEvolve: true,
    moves: [
      { name: '電擊', dmg: 22, kind: 'normal', spGain: 42, desc: '放出活潑電流極速蓄氣進化' },
      { name: '撒嬌放電', dmg: 27, kind: 'normal', spGain: 38, desc: '可愛放電同時保護自己' },
      { name: '電球', dmg: 35, kind: 'normal', spGain: 34, desc: '擲出高速旋轉電氣球' },
      { name: '蹭蹭臉頰', dmg: 40, kind: 'normal', spGain: 30, desc: '貼近對手釋放電流兼回復精力' },
      { name: '十萬伏特', dmg: 76, kind: 'ult', spCost: 55, desc: '小小身軀爆發強大電流！' },
      { name: '伏特攻擊', dmg: 98, kind: 'ult', spCost: 85, desc: '全身包覆閃電衝刺準備進化！' }
    ]
  },
  {
    id: 'riolu', dexId: 447, name: '利歐路', en: 'Riolu', type: 'fighting', types: ['fighting'], maxHp: 215, canEvolve: true,
    moves: [
      { name: '電光一閃', dmg: 23, kind: 'normal', spGain: 42, desc: '靈巧突擊極速累積波導氣力' },
      { name: '發勁', dmg: 29, kind: 'normal', spGain: 38, desc: '運氣出掌同時穩住防守' },
      { name: '金屬爪', dmg: 35, kind: 'normal', spGain: 34, desc: '銳利鋼爪瞄準要害連斬' },
      { name: '波導拳', dmg: 42, kind: 'normal', spGain: 30, desc: '凝聚波導之力重拳出擊' },
      { name: '波導彈', dmg: 78, kind: 'ult', spCost: 55, desc: '發射必中藍色波導光球！' },
      { name: '覺醒波導衝擊', dmg: 100, kind: 'ult', spCost: 85, desc: '點燃羈絆之力向路卡利歐進化！' }
    ]
  },
  {
    id: 'dratini', dexId: 147, name: '迷你龍', en: 'Dratini', type: 'dragon', types: ['dragon'], maxHp: 215, canEvolve: true,
    moves: [
      { name: '龍捲風', dmg: 23, kind: 'normal', spGain: 42, desc: '捲起旋風快速積蓄龍族進化氣力' },
      { name: '水流尾', dmg: 29, kind: 'normal', spGain: 38, desc: '擺動尾巴掀起水波並護體' },
      { name: '龍息', dmg: 36, kind: 'normal', spGain: 34, desc: '吐出神秘龍息攻擊要害' },
      { name: '龍之波動', dmg: 43, kind: 'normal', spGain: 30, desc: '凝聚龍氣發射衝擊波' },
      { name: '神速突襲', dmg: 78, kind: 'ult', spCost: 55, desc: '化作銀藍光影高速穿刺！' },
      { name: '逆鱗覺醒', dmg: 100, kind: 'ult', spCost: 85, desc: '釋放沉睡龍族血脈準備連環進化！' }
    ]
  }
];

// Hydrate every preset Pokémon with Stage 2 Archetype, Cost, Entry Ability & Individualized Moves
POKEMON_LIST.forEach((p) => {
  p.archetype = resolveArchetype(p);
  const arch = ARCHETYPES[p.archetype];
  p.maxHp = Math.round(p.maxHp * arch.hpMult);
  p.cost = resolvePokemonCost(p, p.archetype);
  p.ability = resolveEntryAbility(p);
  p.moves = decorateArchetypeMoves(p.moves, p.archetype, p.type);
});

export const CURATED_ALL_FORMS_FALLBACK = [
  { id: 1, speciesId: 1, name: '妙蛙種子', displayName: '妙蛙種子', en: 'bulbasaur', types: ['grass', 'poison'], formCategory: 'basic', formBadge: '🥚 基礎' },
  { id: 2, speciesId: 2, name: '妙蛙草', displayName: '妙蛙草', en: 'ivysaur', types: ['grass', 'poison'], formCategory: 'stage1', formBadge: '⬆️ 一階進化' },
  { id: 3, speciesId: 3, name: '妙蛙花', displayName: '妙蛙花', en: 'venusaur', types: ['grass', 'poison'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 10033, speciesId: 3, name: '妙蛙花', displayName: '超級妙蛙花 (Mega)', en: 'venusaur-mega', types: ['grass', 'poison'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 10195, speciesId: 3, name: '妙蛙花', displayName: '超極巨化妙蛙花', en: 'venusaur-gmax', types: ['grass', 'poison'], formCategory: 'gmax', formBadge: '⚡ 超極巨化' },
  { id: 4, speciesId: 4, name: '小火龍', displayName: '小火龍', en: 'charmander', types: ['fire'], formCategory: 'basic', formBadge: '🥚 基礎' },
  { id: 5, speciesId: 5, name: '火恐龍', displayName: '火恐龍', en: 'charmeleon', types: ['fire'], formCategory: 'stage1', formBadge: '⬆️ 一階進化' },
  { id: 6, speciesId: 6, name: '噴火龍', displayName: '噴火龍', en: 'charizard', types: ['fire', 'flying'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 10034, speciesId: 6, name: '噴火龍', displayName: '超級噴火龍 X (Mega)', en: 'charizard-mega-x', types: ['fire', 'dragon'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 10035, speciesId: 6, name: '噴火龍', displayName: '超級噴火龍 Y (Mega)', en: 'charizard-mega-y', types: ['fire', 'flying'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 10196, speciesId: 6, name: '噴火龍', displayName: '超極巨化噴火龍', en: 'charizard-gmax', types: ['fire', 'flying'], formCategory: 'gmax', formBadge: '⚡ 超極巨化' },
  { id: 7, speciesId: 7, name: '傑尼龜', displayName: '傑尼龜', en: 'squirtle', types: ['water'], formCategory: 'basic', formBadge: '🥚 基礎' },
  { id: 8, speciesId: 8, name: '卡咪龜', displayName: '卡咪龜', en: 'wartortle', types: ['water'], formCategory: 'stage1', formBadge: '⬆️ 一階進化' },
  { id: 9, speciesId: 9, name: '水箭龜', displayName: '水箭龜', en: 'blastoise', types: ['water'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 10036, speciesId: 9, name: '水箭龜', displayName: '超級水箭龜 (Mega)', en: 'blastoise-mega', types: ['water'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 10197, speciesId: 9, name: '水箭龜', displayName: '超極巨化水箭龜', en: 'blastoise-gmax', types: ['water'], formCategory: 'gmax', formBadge: '⚡ 超極巨化' },
  { id: 172, speciesId: 172, name: '皮丘', displayName: '皮丘', en: 'pichu', types: ['electric'], formCategory: 'basic', formBadge: '🥚 基礎' },
  { id: 25, speciesId: 25, name: '皮卡丘', displayName: '皮卡丘', en: 'pikachu', types: ['electric'], formCategory: 'stage1', formBadge: '⬆️ 一階進化' },
  { id: 26, speciesId: 26, name: '雷丘', displayName: '雷丘', en: 'raichu', types: ['electric'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 10100, speciesId: 26, name: '雷丘', displayName: '阿羅拉雷丘', en: 'raichu-alola', types: ['electric', 'psychic'], formCategory: 'regional', formBadge: '🌍 阿羅拉形態' },
  { id: 10199, speciesId: 25, name: '皮卡丘', displayName: '超極巨化皮卡丘', en: 'pikachu-gmax', types: ['electric'], formCategory: 'gmax', formBadge: '⚡ 超極巨化' },
  { id: 94, speciesId: 94, name: '耿鬼', displayName: '耿鬼', en: 'gengar', types: ['ghost', 'poison'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 10038, speciesId: 94, name: '耿鬼', displayName: '超級耿鬼 (Mega)', en: 'gengar-mega', types: ['ghost', 'poison'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 10202, speciesId: 94, name: '耿鬼', displayName: '超極巨化耿鬼', en: 'gengar-gmax', types: ['ghost', 'poison'], formCategory: 'gmax', formBadge: '⚡ 超極巨化' },
  { id: 130, speciesId: 130, name: '暴鯉龍', displayName: '暴鯉龍', en: 'gyarados', types: ['water', 'flying'], formCategory: 'stage1', formBadge: '⬆️ 一階進化' },
  { id: 10041, speciesId: 130, name: '暴鯉龍', displayName: '超級暴鯉龍 (Mega)', en: 'gyarados-mega', types: ['water', 'dark'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 143, speciesId: 143, name: '卡比獸', displayName: '卡比獸', en: 'snorlax', types: ['normal'], formCategory: 'stage1', formBadge: '⬆️ 一階進化' },
  { id: 10206, speciesId: 143, name: '卡比獸', displayName: '超極巨化卡比獸', en: 'snorlax-gmax', types: ['normal'], formCategory: 'gmax', formBadge: '⚡ 超極巨化' },
  { id: 149, speciesId: 149, name: '快龍', displayName: '快龍', en: 'dragonite', types: ['dragon', 'flying'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 150, speciesId: 150, name: '超夢', displayName: '超夢', en: 'mewtwo', types: ['psychic'], formCategory: 'basic', formBadge: '🥚 基礎' },
  { id: 10043, speciesId: 150, name: '超夢', displayName: '超級超夢 X (Mega)', en: 'mewtwo-mega-x', types: ['psychic', 'fighting'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 10044, speciesId: 150, name: '超夢', displayName: '超級超夢 Y (Mega)', en: 'mewtwo-mega-y', types: ['psychic'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 282, speciesId: 282, name: '沙奈朵', displayName: '沙奈朵', en: 'gardevoir', types: ['psychic', 'fairy'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 10051, speciesId: 282, name: '沙奈朵', displayName: '超級沙奈朵 (Mega)', en: 'gardevoir-mega', types: ['psychic', 'fairy'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 376, speciesId: 376, name: '巨金怪', displayName: '巨金怪', en: 'metagross', types: ['steel', 'psychic'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 10076, speciesId: 376, name: '巨金怪', displayName: '超級巨金怪 (Mega)', en: 'metagross-mega', types: ['steel', 'psychic'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 382, speciesId: 382, name: '蓋歐卡', displayName: '蓋歐卡', en: 'kyogre', types: ['water'], formCategory: 'basic', formBadge: '🥚 基礎' },
  { id: 10077, speciesId: 382, name: '蓋歐卡', displayName: '原始蓋歐卡', en: 'kyogre-primal', types: ['water'], formCategory: 'mega', formBadge: '🌊 原始回歸' },
  { id: 383, speciesId: 383, name: '固拉多', displayName: '固拉多', en: 'groudon', types: ['ground'], formCategory: 'basic', formBadge: '🥚 基礎' },
  { id: 10078, speciesId: 383, name: '固拉多', displayName: '原始固拉多', en: 'groudon-primal', types: ['ground', 'fire'], formCategory: 'mega', formBadge: '🌋 原始回歸' },
  { id: 384, speciesId: 384, name: '烈空坐', displayName: '烈空坐', en: 'rayquaza', types: ['dragon', 'flying'], formCategory: 'basic', formBadge: '🥚 基礎' },
  { id: 10079, speciesId: 384, name: '烈空坐', displayName: '超級烈空坐 (Mega)', en: 'rayquaza-mega', types: ['dragon', 'flying'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 445, speciesId: 445, name: '烈咬陸鯊', displayName: '烈咬陸鯊', en: 'garchomp', types: ['dragon', 'ground'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 10058, speciesId: 445, name: '烈咬陸鯊', displayName: '超級烈咬陸鯊 (Mega)', en: 'garchomp-mega', types: ['dragon', 'ground'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 447, speciesId: 447, name: '利歐路', displayName: '利歐路', en: 'riolu', types: ['fighting'], formCategory: 'basic', formBadge: '🥚 基礎' },
  { id: 448, speciesId: 448, name: '路卡利歐', displayName: '路卡利歐', en: 'lucario', types: ['fighting', 'steel'], formCategory: 'stage1', formBadge: '⬆️ 一階進化' },
  { id: 10059, speciesId: 448, name: '路卡利歐', displayName: '超級路卡利歐 (Mega)', en: 'lucario-mega', types: ['fighting', 'steel'], formCategory: 'mega', formBadge: '🧬 超級進化' },
  { id: 625, speciesId: 625, name: '劈斬司令', displayName: '劈斬司令', en: 'bisharp', types: ['dark', 'steel'], formCategory: 'stage1', formBadge: '⬆️ 一階進化' },
  { id: 658, speciesId: 658, name: '甲賀忍蛙', displayName: '甲賀忍蛙', en: 'greninja', types: ['water', 'dark'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 10117, speciesId: 658, name: '甲賀忍蛙', displayName: '小智版甲賀忍蛙', en: 'greninja-ash', types: ['water', 'dark'], formCategory: 'special', formBadge: '💧 羈絆變身' },
  { id: 727, speciesId: 727, name: '熾焰咆哮虎', displayName: '熾焰咆哮虎', en: 'incineroar', types: ['fire', 'dark'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 746, speciesId: 746, name: '弱丁魚', displayName: '弱丁魚 (單獨形態)', en: 'wishiwashi-solo', types: ['water'], formCategory: 'basic', formBadge: '🐟 單獨形態', stats: { hp: 45, atk: 20, def: 20, spa: 25, spd: 25, spe: 40, bst: 175 } },
  { id: 10127, speciesId: 746, name: '弱丁魚', displayName: '弱丁魚 (魚群形態)', en: 'wishiwashi-school', types: ['water'], formCategory: 'special', formBadge: '🐟 魚群形態', stats: { hp: 45, atk: 140, def: 130, spa: 140, spd: 135, spe: 30, bst: 620 } },
  { id: 888, speciesId: 888, name: '蒼響', displayName: '蒼響', en: 'zacian', types: ['fairy', 'steel'], formCategory: 'basic', formBadge: '🥚 基礎' },
  { id: 10188, speciesId: 888, name: '蒼響', displayName: '蒼響 (劍之王)', en: 'zacian-crowned', types: ['fairy', 'steel'], formCategory: 'special', formBadge: '⚔️ 劍之王' },
  { id: 983, speciesId: 983, name: '仆斬將軍', displayName: '仆斬將軍', en: 'kingambit', types: ['dark', 'steel'], formCategory: 'stage2', formBadge: '⏫ 二階進化' },
  { id: 1008, speciesId: 1008, name: '密勒頓', displayName: '密勒頓', en: 'miraidon', types: ['electric', 'dragon'], formCategory: 'basic', formBadge: '🥚 基礎' },
  { id: 1017, speciesId: 1017, name: '厄鬼椪', displayName: '厄鬼椪 (碧草面具)', en: 'ogerpon', types: ['grass'], formCategory: 'tera', formBadge: '💎 太晶化' },
  { id: 1024, speciesId: 1024, name: '太樂巴戈斯', displayName: '太樂巴戈斯', en: 'terapagos', types: ['normal'], formCategory: 'tera', formBadge: '💎 太晶化' },
  { id: 10276, speciesId: 1024, name: '太樂巴戈斯', displayName: '太樂巴戈斯 (太晶形態)', en: 'terapagos-terastal', types: ['normal'], formCategory: 'tera', formBadge: '💎 太晶化' }
];

export const FALLBACK_EVO_NEXT = {
  1: [2], 2: [3],
  4: [5], 5: [6],
  7: [8], 8: [9],
  172: [25], 25: [26],
  66: [67], 67: [68],
  92: [93], 93: [94],
  133: [471, 134, 135, 136],
  147: [148], 148: [149],
  280: [281], 281: [282],
  374: [375], 375: [376],
  447: [448],
  656: [657], 657: [658],
  810: [811], 811: [812],
  813: [814], 814: [815],
  885: [886], 886: [887],
  906: [907], 907: [908],
  909: [910], 910: [911],
  912: [913], 913: [914]
};

export const FALLBACK_EVO_NAMES = {
  2: { name: '妙蛙草', types: ['grass', 'poison'] },
  3: { name: '妙蛙花', types: ['grass', 'poison'] },
  5: { name: '火恐龍', types: ['fire'] },
  6: { name: '噴火龍', types: ['fire', 'flying'] },
  8: { name: '卡咪龜', types: ['water'] },
  9: { name: '水箭龜', types: ['water'] },
  25: { name: '皮卡丘', types: ['electric'] },
  26: { name: '雷丘', types: ['electric'] },
  67: { name: '豪力', types: ['fighting'] },
  68: { name: '怪力', types: ['fighting'] },
  93: { name: '鬼斯通', types: ['ghost', 'poison'] },
  94: { name: '耿鬼', types: ['ghost', 'poison'] },
  148: { name: '哈克龍', types: ['dragon'] },
  149: { name: '快龍', types: ['dragon', 'flying'] },
  281: { name: '奇魯莉安', types: ['psychic', 'fairy'] },
  282: { name: '沙奈朵', types: ['psychic', 'fairy'] },
  375: { name: '金屬怪', types: ['steel', 'psychic'] },
  376: { name: '巨金怪', types: ['steel', 'psychic'] },
  448: { name: '路卡利歐', types: ['fighting', 'steel'] },
  471: { name: '冰伊布', types: ['ice'] },
  657: { name: '呱頭蛙', types: ['water'] },
  658: { name: '甲賀忍蛙', types: ['water', 'dark'] },
  811: { name: '啪咚猴', types: ['grass'] },
  812: { name: '轟擂金剛猩', types: ['grass'] },
  814: { name: '騰蹴小將', types: ['fire'] },
  815: { name: '閃焰王牌', types: ['fire'] },
  886: { name: '多龍奇', types: ['dragon', 'ghost'] },
  887: { name: '多龍巴魯托', types: ['dragon', 'ghost'] }
};

export const HK_POKEMON_ALIASES = {
  '比卡超': '皮卡丘', '皮卡超': '皮卡丘', '比加超': '皮卡丘', 'pikachu': '皮卡丘',
  '超夢夢': '超夢', '超梦': '超夢', 'mewtwo': '超夢',
  '夢夢': '夢幻', '梦幻': '夢幻', 'mew': '夢幻',
  '奇異種子': '妙蛙種子', '奇異草': '妙蛙草', '奇異花': '妙蛙花', '妙娃花': '妙蛙花',
  '車厘龜': '傑尼龜', '車里龜': '傑尼龜', '卡美龜': '卡咪龜',
  '火龍': '噴火龍', '噴火': '噴火龍', 'charizard': '噴火龍',
  '啟暴龍': '快龍', '啓暴龍': '快龍', '肥大': '快龍',
  '背背龍': '拉普拉斯', '乘龍': '拉普拉斯', '背背': '拉普拉斯',
  '鯉魚龍': '暴鯉龍', '伊貝': '伊布', '冰伊貝': '冰伊布',
  '忍蛙': '甲賀忍蛙', '小智忍蛙': '小智版甲賀忍蛙', '小智版忍蛙': '小智版甲賀忍蛙', 'greninja': '甲賀忍蛙',
  '咆哮虎': '熾焰咆哮虎', '火貓': '熾焰咆哮虎', '火老虎': '熾焰咆哮虎', 'incineroar': '熾焰咆哮虎',
  '烈空座': '烈空坐', '裂空座': '烈空坐',
  '路卡': '路卡利歐', '路卡利奧': '路卡利歐', '利奧路': '利歐路',
  '卡比': '卡比獸', '沙奈': '沙奈朵', '巨金': '巨金怪',
  '劍狗': '蒼響', '多龍': '多龍巴魯托', '火兔': '閃焰王牌',
  '大猩猩': '轟擂金剛猩', '電貓': '捷拉奧拉',
  '古拉頓': '固拉多', '海皇牙': '蓋歐卡', '創世神': '阿爾宙斯',
  '假面喵': '魔幻假面喵', '傻鴨': '可達鴨',
  '密勒頓': '密勒頓', 'miraidon': '密勒頓',
  '厄鬼椪': '厄鬼椪', 'ogerpon': '厄鬼椪',
  '太樂巴戈斯': '太樂巴戈斯', 'terapagos': '太樂巴戈斯'
};

export function normalizeSpokenQuery(raw) {
  return normalizeQueryV55(raw);
}

export const FALLBACK_TYPE_MOVES = {
  grass: [
    { name: '瘋狂植物', power: 150, kind: 'ult', desc: '草系終極大絕！用巨大樹根猛烈敲打對手。', pokemon: ['妙蛙花', '蜥蜴王', '轟擂金剛猩', '魔幻假面喵'] },
    { name: '飛葉風暴', power: 130, kind: 'ult', desc: '刮起狂暴尖銳葉片風暴橫掃對手。', pokemon: ['妙蛙花', '蜥蜴王', '君主蛇', '魔幻假面喵'] },
    { name: '日光束', power: 120, kind: 'ult', desc: '收集滿滿陽光發射超強雷射光束。', pokemon: ['妙蛙花', '轟擂金剛猩', '厄鬼椪'] },
    { name: '能量球', power: 90, kind: 'ult', desc: '從大自然吸收生命力發射光球。', pokemon: ['妙蛙花', '羅絲雷朵', '時拉比'] },
    { name: '飛葉快刀', power: 55, kind: 'normal', desc: '飛出大量鋒利葉片切向對手。', pokemon: ['妙蛙種子', '妙蛙花', '葉伊布'] },
    { name: '藤鞭', power: 45, kind: 'normal', desc: '用細長藤蔓像鞭子般抽打對手。', pokemon: ['妙蛙種子', '妙蛙花', '藤藤蛇'] },
    { name: '寄生種子', power: 0, kind: 'status', desc: '種下種子每回合吸取對手體力。', pokemon: ['妙蛙種子', '妙蛙花', '堅果啞鈴'] }
  ],
  fire: [
    { name: '爆炸烈焰', power: 150, kind: 'ult', desc: '火系終極大絕！用毀滅烈焰吞噬對手。', pokemon: ['噴火龍', '閃焰王牌', '骨紋巨聲鱷'] },
    { name: '火焰球', power: 120, kind: 'ult', desc: '閃焰王牌專屬絕招！踢出超高溫燃燒足球。', pokemon: ['閃焰王牌'] },
    { name: '大字爆炎', power: 110, kind: 'ult', desc: '用「大」字形猛烈火焰燒盡對手。', pokemon: ['噴火龍', '風速狗', '鳳王'] },
    { name: '噴射火焰', power: 90, kind: 'ult', desc: '向對手發射強烈火焰柱。', pokemon: ['噴火龍', '火焰雞', '烈焰猴'] },
    { name: '火焰牙', power: 65, kind: 'normal', desc: '用纏繞火焰嘅尖牙咬住對手。', pokemon: ['噴火龍', '風速狗', '炎帝'] },
    { name: '火花', power: 40, kind: 'normal', desc: '向對手吐出細小火焰攻擊。', pokemon: ['小火龍', '炎兔兒', '呆火鱷'] }
  ],
  water: [
    { name: '加農水炮', power: 150, kind: 'ult', desc: '水系終極大絕！發射超巨型高壓水砲。', pokemon: ['水箭龜', '甲賀忍蛙', '巨沼怪'] },
    { name: '水炮', power: 110, kind: 'ult', desc: '猛烈噴射超高壓水柱轟擊對手。', pokemon: ['水箭龜', '甲賀忍蛙', '暴鯉龍'] },
    { name: '衝浪', power: 90, kind: 'ult', desc: '捲起巨浪衝擊全場對手。', pokemon: ['水箭龜', '拉普拉斯', '水君'] },
    { name: '水之波動', power: 60, kind: 'normal', desc: '用水流震動波攻擊對手。', pokemon: ['傑尼龜', '水箭龜', '拉普拉斯'] },
    { name: '水槍', power: 40, kind: 'normal', desc: '向對手猛烈噴水攻擊。', pokemon: ['傑尼龜', '呱呱泡蛙', '潤水鴨'] }
  ],
  electric: [
    { name: '伏特攻擊', power: 120, kind: 'ult', desc: '皮卡丘家族專屬絕招！纏繞超強電流猛撞。', pokemon: ['皮卡丘', '雷丘'] },
    { name: '打雷', power: 110, kind: 'ult', desc: '向對手劈下猛烈雷電。', pokemon: ['皮卡丘', '閃電鳥', '捷克羅姆'] },
    { name: '等離子閃電拳', power: 100, kind: 'ult', desc: '捷拉奧拉專屬絕招！電漿拳轟爆對手。', pokemon: ['捷拉奧拉'] },
    { name: '十萬伏特', power: 90, kind: 'ult', desc: '向對手發出強力十萬伏特電流。', pokemon: ['皮卡丘', '雷伊布', '密勒頓'] },
    { name: '電擊', power: 40, kind: 'normal', desc: '發出電流電擊對手。', pokemon: ['皮卡丘', '皮丘', '布撥'] }
  ],
  dragon: [
    { name: '流星群', power: 130, kind: 'ult', desc: '從天而降大量隕石轟炸對手！', pokemon: ['快龍', '烈空坐', '多龍巴魯托', '密勒頓'] },
    { name: '逆鱗', power: 120, kind: 'ult', desc: '爆發龍族怒氣連續猛攻。', pokemon: ['快龍', '烈咬陸鯊', '烈空坐'] },
    { name: '龍爪', power: 80, kind: 'ult', desc: '用尖銳巨爪劈開對手。', pokemon: ['快龍', '烈空坐', '噴火龍'] },
    { name: '龍捲風', power: 40, kind: 'normal', desc: '捲起龍捲風吹向對手。', pokemon: ['迷你龍', '快龍', '烈空坐'] }
  ],
  psychic: [
    { name: '精神擊破', power: 100, kind: 'ult', desc: '超夢專屬絕招！把神奇念波實體化爆破。', pokemon: ['超夢'] },
    { name: '精神強念', power: 90, kind: 'ult', desc: '發射強大念動力攻擊對手。', pokemon: ['超夢', '沙奈朵', '巨金怪'] },
    { name: '念力', power: 50, kind: 'normal', desc: '用微弱念力攻擊對手。', pokemon: ['超夢', '沙奈朵', '拉魯拉絲'] }
  ],
  fighting: [
    { name: '近身戰', power: 120, kind: 'ult', desc: '衝入懷中發動狂暴連續格鬥技！', pokemon: ['路卡利歐', '怪力', '故勒頓'] },
    { name: '波導彈', power: 80, kind: 'ult', desc: '放出必中嘅波導能量球。', pokemon: ['路卡利歐', '超夢'] },
    { name: '發勁', power: 60, kind: 'normal', desc: '出掌發出衝擊波攻擊對手。', pokemon: ['利歐路', '路卡利歐'] }
  ],
  ghost: [
    { name: '靈騷', power: 110, kind: 'ult', desc: '操縱對手持有物進行超強幽靈猛攻。', pokemon: ['耿鬼', '蒼炎刃鬼'] },
    { name: '暗影球', power: 80, kind: 'ult', desc: '投出一團黑影球攻擊對手。', pokemon: ['耿鬼', '多龍巴魯托', '賽富豪'] },
    { name: '暗影拳', power: 60, kind: 'normal', desc: '從影中出拳必定命中對手。', pokemon: ['耿鬼'] }
  ],
  ice: [
    { name: '暴風雪', power: 110, kind: 'ult', desc: '刮起猛烈冰雪風暴吹向對手！', pokemon: ['拉普拉斯', '冰伊布', '急凍鳥'] },
    { name: '急凍光線', power: 90, kind: 'ult', desc: '發射極凍光束攻擊對手。', pokemon: ['拉普拉斯', '冰伊布'] },
    { name: '冰礫', power: 40, kind: 'normal', desc: '迅速製出冰塊先制擲向對手。', pokemon: ['拉普拉斯', '冰伊布'] }
  ],
  steel: [
    { name: '鐵蹄光線', power: 140, kind: 'ult', desc: '鋼系終極大絕！集中全身金屬發射毀滅光線！', pokemon: ['巨金怪', '鋁鋼橋龍', '賽富豪'] },
    { name: '巨獸斬', power: 100, kind: 'ult', desc: '蒼響專屬絕招！長劍化作巨刃劈開對手！', pokemon: ['蒼響'] },
    { name: '彗星拳', power: 90, kind: 'ult', desc: '如彗星般轟出超重鋼鐵拳。', pokemon: ['巨金怪', '路卡利歐'] },
    { name: '子彈拳', power: 40, kind: 'normal', desc: '如子彈般高速先制出拳。', pokemon: ['巨金怪', '巨鉗螳螂', '路卡利歐'] }
  ],
  normal: [
    { name: '破壞光線', power: 150, kind: 'ult', desc: '向對手發射超強烈金色光線！', pokemon: ['卡比獸', '快龍', '阿爾宙斯'] },
    { name: '終極衝擊', power: 150, kind: 'ult', desc: '使出全身力量全力衝撞對手！', pokemon: ['卡比獸', '請假王', '蒼響'] },
    { name: '神速', power: 80, kind: 'ult', desc: '以迅雷不及掩耳速度先制衝擊。', pokemon: ['快龍', '路卡利歐', '阿爾宙斯'] },
    { name: '撞擊', power: 40, kind: 'normal', desc: '用整個身體撞向對手攻擊。', pokemon: ['皮卡丘', '卡比獸', '伊布'] }
  ]
};

export function getPokemonArtChain(dexId, isShiny = false) {
  const idNum = Number(dexId);
  if (isShiny && idNum >= 1) {
    return [
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/shiny/${idNum}.png`,
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${idNum}.png`,
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/home/shiny/${idNum}.png`,
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/shiny/${idNum}.png`,
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${idNum}.png`
    ];
  }
  if (idNum >= 1 && idNum <= 1025) {
    const pad3 = String(idNum).padStart(3, '0');
    return [
      `https://assets.pokemon.com/assets/cms2/img/pokedex/full/${pad3}.png`,
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${idNum}.png`,
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${idNum}.png`,
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/home/${idNum}.png`,
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${idNum}.png`
    ];
  }
  if (idNum >= 10001) {
    return [
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/official-artwork/${idNum}.png`,
      `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${idNum}.png`,
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/other/home/${idNum}.png`,
      `https://cdn.jsdelivr.net/gh/PokeAPI/sprites@master/sprites/pokemon/${idNum}.png`
    ];
  }
  return [];
}

export function renderPokemonImgHtml(dexId, name, cls = 'w-full h-full', isShiny = false) {
  const chain = getPokemonArtChain(dexId, isShiny);
  const ballSvg = `<svg viewBox="0 0 100 100" class="${cls}" aria-label="${name}"><circle cx="50" cy="50" r="44" fill="#e11d48" stroke="#0f172a" stroke-width="6"/><path d="M6 50 H94 A44 44 0 0 1 6 50 Z" fill="#f8fafc"/><line x1="6" y1="50" x2="94" y2="50" stroke="#0f172a" stroke-width="7"/><circle cx="50" cy="50" r="14" fill="#ffffff" stroke="#0f172a" stroke-width="6"/></svg>`;
  if (!chain.length) return ballSvg;
  return `<img src="${chain[0]}" data-urls="${chain.join('|')}" data-fb="0" alt="${name}" loading="lazy" class="${cls} poke-art-img" onerror="window.handlePokeImgError(this)" /><span style="display:none" class="${cls}">${ballSvg}</span>`;
}

export function pickZhName(namesArr, fallback) {
  if (!Array.isArray(namesArr) || !namesArr.length) return fallback;
  const zhHant = namesArr.find((n) => n.language_id === 4);
  if (zhHant && zhHant.name) return zhHant.name;
  const zhHans = namesArr.find((n) => n.language_id === 12);
  if (zhHans && zhHans.name) return zhHans.name;
  const en = namesArr.find((n) => n.language_id === 9);
  return (en && en.name) || fallback;
}

export function classifyPokemonForm(p, parentMap, zhBaseName) {
  const slug = (p.name || '').toLowerCase();
  if (slug.includes('-mega')) {
    const suffix = slug.endsWith('-x') ? ' X' : (slug.endsWith('-y') ? ' Y' : '');
    return { formCategory: 'mega', formBadge: '🧬 超級進化', displayName: `超級${zhBaseName}${suffix} (超級進化${suffix})` };
  }
  if (slug.includes('-gmax')) {
    return { formCategory: 'gmax', formBadge: '⚡ 超極巨化', displayName: `超極巨化${zhBaseName}` };
  }
  if (slug.includes('terapagos') || slug.includes('ogerpon') || slug.includes('-terastal') || slug.includes('-stellar') || slug.includes('-mask')) {
    let sub = '太晶形態';
    if (slug.includes('-stellar')) sub = '星晶形態';
    else if (slug.includes('-wellspring')) sub = '水井面具';
    else if (slug.includes('-hearthflame')) sub = '火灶面具';
    else if (slug.includes('-cornerstone')) sub = '礎石面具';
    return { formCategory: 'tera', formBadge: '💎 太晶化', displayName: `${zhBaseName} (${sub})` };
  }
  if (slug.includes('-totem')) {
    const alolaTag = slug.includes('-alola') ? '阿羅拉' : '';
    return { formCategory: 'special', formBadge: '👑 阿羅拉霸主', displayName: `霸主${alolaTag}${zhBaseName} (阿羅拉霸主)` };
  }
  if (slug.includes('-alola')) return { formCategory: 'regional', formBadge: '🌍 阿羅拉形態', displayName: `阿羅拉${zhBaseName}` };
  if (slug.includes('-galar')) return { formCategory: 'regional', formBadge: '🌍 伽勒爾形態', displayName: `伽勒爾${zhBaseName}` };
  if (slug.includes('-hisui')) return { formCategory: 'regional', formBadge: '🌍 洗翠形態', displayName: `洗翠${zhBaseName}` };
  if (slug.includes('-paldea')) return { formCategory: 'regional', formBadge: '🌍 帕底亞形態', displayName: `帕底亞${zhBaseName}` };
  if (slug.includes('-primal')) return { formCategory: 'mega', formBadge: '🧬 原始回歸', displayName: `原始${zhBaseName}` };
  if (slug.includes('-ash')) return { formCategory: 'special', formBadge: '💧 小智版', displayName: `小智版${zhBaseName}` };
  if (slug.includes('-crowned')) return { formCategory: 'special', formBadge: '⚔️ 劍／盾之王', displayName: slug.includes('zacian') ? `${zhBaseName} (劍之王)` : `${zhBaseName} (盾之王)` };
  if (slug.includes('-eternamax')) return { formCategory: 'gmax', formBadge: '⚡ 無極巨化', displayName: `無極巨化${zhBaseName}` };
  if (slug.includes('-school')) return { formCategory: 'special', formBadge: '🐟 魚群形態', displayName: `${zhBaseName} (魚群形態)` };
  if (slug.includes('-solo')) return { formCategory: 'basic', formBadge: '🐟 單獨形態', displayName: `${zhBaseName} (單獨形態)` };
  if (slug.includes('-zen')) return { formCategory: 'special', formBadge: '🧘 達摩模式', displayName: `${zhBaseName} (達摩模式)` };
  if (slug.includes('-origin')) return { formCategory: 'special', formBadge: '✨ 起源形態', displayName: `${zhBaseName} (起源形態)` };
  if (slug.includes('-therian')) return { formCategory: 'special', formBadge: '✨ 靈獸形態', displayName: `${zhBaseName} (靈獸形態)` };
  if (slug.includes('-blade')) return { formCategory: 'special', formBadge: '⚔️ 刀劍形態', displayName: `${zhBaseName} (刀劍形態)` };
  if (slug.includes('-shield')) return { formCategory: 'special', formBadge: '🛡️ 盾牌形態', displayName: `${zhBaseName} (盾牌形態)` };
  if (slug.includes('-rapid-strike')) return { formCategory: 'special', formBadge: '💧 連擊流', displayName: `${zhBaseName} (連擊流)` };
  if (slug.includes('-single-strike')) return { formCategory: 'special', formBadge: '🌙 一擊流', displayName: `${zhBaseName} (一擊流)` };
  if (slug.includes('-dusk')) return { formCategory: 'special', formBadge: '🌇 黃昏之鬃', displayName: slug.includes('necrozma') ? `${zhBaseName} (黃昏之鬃)` : `${zhBaseName} (黃昏形態)` };
  if (slug.includes('-dawn')) return { formCategory: 'special', formBadge: '🌅 拂曉之翼', displayName: slug.includes('necrozma') ? `${zhBaseName} (拂曉之翼)` : `${zhBaseName} (拂曉形態)` };
  if (slug.includes('-ultra')) return { formCategory: 'special', formBadge: '🌟 究極形態', displayName: `究極${zhBaseName}` };
  if (slug.includes('-complete')) return { formCategory: 'special', formBadge: '✨ 完全體', displayName: `${zhBaseName} (完全體)` };
  if (slug.includes('-hero')) return { formCategory: 'special', formBadge: '🦸 全能形態', displayName: `${zhBaseName} (全能形態)` };
  if (slug.includes('-bloodmoon')) return { formCategory: 'special', formBadge: '🌕 赫月', displayName: `${zhBaseName} (赫月)` };
  if (slug.includes('-baile')) return { formCategory: 'special', formBadge: '💃 熱辣熱辣風格', displayName: `${zhBaseName} (熱辣熱辣風格)` };
  if (slug.includes('-pom-pom')) return { formCategory: 'special', formBadge: '⚡ 啪滋啪滋風格', displayName: `${zhBaseName} (啪滋啪滋風格)` };
  if (slug.includes('-pau')) return { formCategory: 'special', formBadge: '🌸 呼拉呼拉風格', displayName: `${zhBaseName} (呼拉呼拉風格)` };
  if (slug.includes('-sensu')) return { formCategory: 'special', formBadge: '🪭 輕盈輕盈風格', displayName: `${zhBaseName} (輕盈輕盈風格)` };
  if (slug.includes('-attack')) return { formCategory: 'special', formBadge: '⚔️ 攻擊形態', displayName: `${zhBaseName} (攻擊形態)` };
  if (slug.includes('-defense')) return { formCategory: 'special', formBadge: '🛡️ 防禦形態', displayName: `${zhBaseName} (防禦形態)` };
  if (slug.includes('-speed')) return { formCategory: 'special', formBadge: '⚡ 速度形態', displayName: `${zhBaseName} (速度形態)` };

  const spId = p.pokemonspecy && p.pokemonspecy.id;
  const parent1 = parentMap[spId];
  const fallbackDisplay = p.is_default ? zhBaseName : `${zhBaseName} (特別形態)`;
  if (!parent1) {
    return { formCategory: 'basic', formBadge: '🥚 基礎', displayName: fallbackDisplay };
  }
  const parent2 = parentMap[parent1];
  if (!parent2) {
    return { formCategory: 'stage1', formBadge: '⬆️ 一階進化', displayName: fallbackDisplay };
  }
  return { formCategory: 'stage2', formBadge: '⏫ 二階進化', displayName: fallbackDisplay };
}
