/**
 * PokeArena v3.0 — Stage 2 Daily 3-Stage Gym Leader Challenge & Shiny Foil Card Catalog
 * Uses deterministic YYYY-MM-DD seed so every day generates a fresh 3-stage tour offline!
 */

export const GYM_DIFFICULTIES = [
  { id: 'easy',   label: '🌱 親子輕鬆', aiLevel: 'trainer',   hpMult: 0.85, desc: '對手血量 -15%，友善 AI，適合小朋友輕鬆通關！' },
  { id: 'normal', label: '⚔️ 標準挑戰', aiLevel: 'gymLeader', hpMult: 1.00, desc: '標準戰力與道館館主 AI，懂用道具與屬性策略！' },
  { id: 'master', label: '👑 大師巡迴', aiLevel: 'eliteFour', hpMult: 1.15, desc: '對手血量 +15%，四天王級聯防換人與覺醒變身！' }
];

// 18 Curated Official Shiny Collectible Foil Cards (SR + SSR Legendary)
export const SHINY_CARD_POOL = [
  { id: 'shiny_charizard',  rosterId: 'charizard',  dexId: 6,    name: '噴火龍',     title: '漆黑烈焰黑龍', rarity: 'SSR', type: 'fire' },
  { id: 'shiny_rayquaza',   rosterId: 'rayquaza',   dexId: 384,  name: '烈空坐',     title: '漆黑蒼穹神龍', rarity: 'SSR', type: 'dragon' },
  { id: 'shiny_greninja',   rosterId: 'greninja',   dexId: 658,  name: '甲賀忍蛙',   title: '暗夜黑衣忍蛙', rarity: 'SSR', type: 'water' },
  { id: 'shiny_mewtwo',     rosterId: 'mewtwo',     dexId: 150,  name: '超夢',       title: '翡翠念力傳說', rarity: 'SSR', type: 'psychic' },
  { id: 'shiny_zacian',     rosterId: 'zacian',     dexId: 888,  name: '蒼響',       title: '冰藍蒼之聖劍', rarity: 'SSR', type: 'steel' },
  { id: 'shiny_groudon',    rosterId: 'groudon',    dexId: 383,  name: '固拉多',     title: '黃金熔岩大地', rarity: 'SSR', type: 'ground' },
  { id: 'shiny_miraidon',   rosterId: 'miraidon',   dexId: 1008, name: '密勒頓',     title: '銀白未來雷龍', rarity: 'SSR', type: 'electric' },
  { id: 'shiny_metagross',  rosterId: 'metagross',  dexId: 376,  name: '巨金怪',     title: '白銀黃金戰神', rarity: 'SSR', type: 'steel' },
  { id: 'shiny_pikachu',    rosterId: 'pikachu',    dexId: 25,   name: '皮卡丘',     title: '琥珀閃電搭檔', rarity: 'SR',  type: 'electric' },
  { id: 'shiny_lucario',    rosterId: 'lucario',    dexId: 448,  name: '路卡利歐',   title: '金甲波導武者', rarity: 'SR',  type: 'fighting' },
  { id: 'shiny_gardevoir',  rosterId: 'gardevoir',  dexId: 282,  name: '沙奈朵',     title: '蒼藍月光守護', rarity: 'SR',  type: 'psychic' },
  { id: 'shiny_gengar',     rosterId: 'gengar',     dexId: 94,   name: '耿鬼',       title: '幻影白銀幽王', rarity: 'SR',  type: 'ghost' },
  { id: 'shiny_venusaur',   rosterId: 'venusaur',   dexId: 3,    name: '妙蛙花',     title: '黃金花瓣古樹', rarity: 'SR',  type: 'grass' },
  { id: 'shiny_blastoise',  rosterId: 'blastoise',  dexId: 9,    name: '水箭龜',     title: '紫甲重裝海砲', rarity: 'SR',  type: 'water' },
  { id: 'shiny_dragonite',  rosterId: 'dragonite',  dexId: 149,  name: '快龍',       title: '翡翠疾風守護', rarity: 'SR',  type: 'dragon' },
  { id: 'shiny_lapras',     rosterId: 'lapras',     dexId: 131,  name: '拉普拉斯',   title: '紫晶極海歌姬', rarity: 'SR',  type: 'ice' },
  { id: 'shiny_snorlax',    rosterId: 'snorlax',    dexId: 143,  name: '卡比獸',     title: '深藍不動巨盾', rarity: 'SR',  type: 'normal' },
  { id: 'shiny_dragapult',  rosterId: 'dragapult',  dexId: 887,  name: '多龍巴魯托', title: '金翼音速幽龍', rarity: 'SR',  type: 'ghost' }
];

const STAGE1_THEMES = [
  { leader: '⚡ 雷鳴道館·馬志士', badge: '⚡ 黃金雷鳴徽章', sceneId: 'stadium',   weather: 'clear', squad: ['pikachu', 'zeraora', 'pichu'],      quote: '用十萬伏特試下你哋父子嘅默契！' },
  { leader: '🔥 烈焰道館·夏伯',   badge: '🔥 熔岩赤炎徽章', sceneId: 'volcano',   weather: 'clear', squad: ['charizard', 'cinderace', 'charmander'], quote: '火山道館嘅熱血唔會輸俾任何人！' },
  { leader: '🌿 古森道館·莉佳',   badge: '🌿 翡翠花葉徽章', sceneId: 'forest',    weather: 'clear', squad: ['venusaur', 'rillaboom', 'bulbasaur'],  quote: '小心草系異常控場同寄生吸血呀！' },
  { leader: '💧 碧海道館·小霞',   badge: '💧 激流碧海徽章', sceneId: 'waterfall', weather: 'clear', squad: ['blastoise', 'greninja', 'squirtle'],   quote: '感受下瀑布道館嘅高壓水炮啦！' },
  { leader: '👻 幽影道館·松葉',   badge: '👻 紫霧幽靈徽章', sceneId: 'cosmos',    weather: 'clear', squad: ['gengar', 'dragapult', 'gardevoir'],    quote: '喺迷霧之中捉唔捉得住幽靈呢？' }
];

const STAGE2_WEATHER_THEMES = [
  { leader: '☀️ 烈日戰術館主·赤紅', badge: '☀️ 太陽烈焰徽章', sceneId: 'volcano',   weather: 'sun',   squad: ['charizard', 'cinderace', 'venusaur'],  quote: '烈日當空火系 +25%！睇你點破局！' },
  { leader: '🌧️ 暴雨戰術館主·大吾', badge: '🌧️ 海嘯激流徽章', sceneId: 'waterfall', weather: 'rain',  squad: ['blastoise', 'greninja', 'lapras'],     quote: '大雨之下我哋水系戰隊勢不可擋！' },
  { leader: '⛈️ 雷暴戰術館主·電次', badge: '⛈️ 疾雷風暴徽章', sceneId: 'stadium',   weather: 'storm', squad: ['zeraora', 'pikachu', 'metagross'],     quote: '雷暴磁場全開！速度就係一切！' },
  { leader: '❄️ 極光冰川館主·柳伯', badge: '❄️ 永凍極光徽章', sceneId: 'glacier',   weather: 'hail',  squad: ['lapras', 'glaceon', 'snorlax'],        quote: '喺極光暴雪入面感受絕對零度！' }
];

const STAGE3_CHAMPIONS = [
  { leader: '👑 星辰冠軍·阿渡',   badge: '👑 龍王星辰徽章', sceneId: 'cosmos', weather: 'clear', squad: ['dragonite', 'metagross', 'rayquaza'], quote: '最終守關！迎接傳說烈空坐嘅畫龍點睛！' },
  { leader: '👑 未來冠軍·丹帝',   badge: '👑 未來雷帝徽章', sceneId: 'cosmos', weather: 'storm', squad: ['charizard', 'greninja', 'miraidon'],  quote: '全場歡呼啦！見識最強未來神獸密勒頓！' },
  { leader: '👑 劍盾冠軍·希羅娜', badge: '👑 蒼之王者徽章', sceneId: 'cosmos', weather: 'clear', squad: ['lucario', 'gardevoir', 'zacian'],     quote: '只要贏埋我同蒼響，今日冠軍就係你哋！' },
  { leader: '👑 熔岩霸主·竹蘭',   badge: '👑 太古大地徽章', sceneId: 'volcano', weather: 'sun',  squad: ['snorlax', 'gengar', 'groudon'],       quote: '大地之神固拉多降臨！展開最終決戰！' },
  { leader: '👑 念力王者·坂木',   badge: '👑 至高超夢徽章', sceneId: 'cosmos', weather: 'clear', squad: ['machamp', 'dragapult', 'mewtwo'],     quote: '最強基因寶可夢超夢，接受你哋嘅挑戰！' }
];

export function getTodayDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

/**
 * Deterministically generate today's 3-Stage Daily Gym Circuit.
 */
export function getDailyGymCircuit(dateKey = getTodayDateKey()) {
  const s1 = hashSeed(dateKey + '_s1');
  const s2 = hashSeed(dateKey + '_s2');
  const s3 = hashSeed(dateKey + '_s3');

  const g1 = STAGE1_THEMES[s1 % STAGE1_THEMES.length];
  const g2 = STAGE2_WEATHER_THEMES[s2 % STAGE2_WEATHER_THEMES.length];
  const g3 = STAGE3_CHAMPIONS[s3 % STAGE3_CHAMPIONS.length];

  return {
    dateKey,
    stages: [
      { stageNum: 1, tier: '第 1 關 · 屬性道館館主', bgmTrack: 'normal',    ...g1 },
      { stageNum: 2, tier: '第 2 關 · 天氣戰術館主', bgmTrack: 'gym',       ...g2 },
      { stageNum: 3, tier: '第 3 關 · 傳說冠軍守關', bgmTrack: 'legendary', ...g3 }
    ]
  };
}

/**
 * Draw 1 Shiny Foil Card prioritizing unowned cards so kids always feel rewarded!
 */
export function drawShinyFoilCard(ownedIds = []) {
  const ownedSet = new Set(ownedIds);
  const unowned = SHINY_CARD_POOL.filter((c) => !ownedSet.has(c.id));
  const pool = unowned.length > 0 ? unowned : SHINY_CARD_POOL;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  return {
    card: picked,
    isNew: !ownedSet.has(picked.id)
  };
}
