/**
 * PokeArena v4.0 — Stage 2: Held Items (持有道具), Bond (親密度) & Kid-Friendly Matchup Indicator
 *
 * 8 Classic Held Items (each Pokémon can equip 1):
 *   1. focus_sash     🎗️ 氣勢披帶  — Full-HP fatal hit survives at 1 HP once
 *   2. leftovers      🍎 吃剩的東西 — Restores 8% max HP at end of every turn
 *   3. life_orb       🔮 生命寶珠  — Attack damage +30%, recoil 10% max HP after attacking
 *   4. choice_scarf   🧣 講究圍巾  — Speed +50%; consecutive same-move use grants +18% dmg
 *   5. rocky_helmet   🪖 凸凸頭盔  — Contact / physical attack reflects 15% attacker max HP
 *   6. weakness_policy ⚡ 弱點保險 — Surviving a super-effective hit grants +40% perm ATK once
 *   7. energy_booster 🔋 能量增幅器 — Starts match / tag-in with +40 SP once
 *   8. lum_berry      🌿 奇蹟果    — Auto-cures any status condition once
 *
 * Bond (親密度) Lv.1 – Lv.5:
 *   - XP gained from battling (+4), winning (+10), petting (+12), feeding berries (+25)
 *   - Lv.3+ anime comeback triggers (can be disabled with Fair Competitive Mode):
 *       * Hold on at 1 HP ("咬緊牙關撐住 1 HP！")
 *       * Shake off status ("靠住對訓練家嘅信賴解開異常！")
 *       * Friendship Crit ("友情會心一擊！")
 */

export const HELD_ITEMS = [
  {
    id: 'focus_sash',
    name: '氣勢披帶',
    icon: '🎗️',
    short: '滿血留1HP',
    desc: '滿血狀態受到致命傷害時，憑意志力保留 1 HP 一次！',
    color: '#f43f5e',
    bg: 'rgba(244,63,94,0.22)'
  },
  {
    id: 'leftovers',
    name: '吃剩的東西',
    icon: '🍎',
    short: '每回+8%HP',
    desc: '每回合結束時自動回復最大血量嘅 8% HP！',
    color: '#34d399',
    bg: 'rgba(52,211,153,0.22)'
  },
  {
    id: 'life_orb',
    name: '生命寶珠',
    icon: '🔮',
    short: '傷+30%自扣10%',
    desc: '所有招式傷害提升 30%，出招後會自扣 10% HP！',
    color: '#c084fc',
    bg: 'rgba(192,132,252,0.22)'
  },
  {
    id: 'choice_scarf',
    name: '講究圍巾',
    icon: '🧣',
    short: '速+50%連招加傷',
    desc: '速度 +50% 搶先手！連續使出同一招再額外 +18% 傷害！',
    color: '#38bdf8',
    bg: 'rgba(56,189,248,0.22)'
  },
  {
    id: 'rocky_helmet',
    name: '凸凸頭盔',
    icon: '🪖',
    short: '受擊反傷15%',
    desc: '受到近戰／物理攻擊時，反傷對手最大血量嘅 15%！',
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.22)'
  },
  {
    id: 'weakness_policy',
    name: '弱點保險',
    icon: '⚡',
    short: '被剋反加攻40%',
    desc: '受到屬性剋制招式但未倒下時，攻擊力永久 +40%（每場 1 次）！',
    color: '#fde047',
    bg: 'rgba(250,204,21,0.22)'
  },
  {
    id: 'energy_booster',
    name: '能量增幅器',
    icon: '🔋',
    short: '開局+40SP',
    desc: '每場開局或首次上場即時額外 +40 SP 氣力，搶先放大絕！',
    color: '#22d3ee',
    bg: 'rgba(34,211,238,0.22)'
  },
  {
    id: 'lum_berry',
    name: '奇蹟果',
    icon: '🌿',
    short: '自動解異常',
    desc: '中咗灼傷、麻痺、劇毒、冰凍或睡眠時自動食果解開（1 次）！',
    color: '#86efac',
    bg: 'rgba(134,239,172,0.22)'
  }
];

export const HELD_ITEM_MAP = Object.fromEntries(HELD_ITEMS.map((item) => [item.id, item]));

export function getHeldItem(itemId) {
  return itemId ? (HELD_ITEM_MAP[itemId] || null) : null;
}

export function getEquippedItemId(saveData, pkmnKey) {
  if (!saveData || !saveData.heldItems) return '';
  return saveData.heldItems[String(pkmnKey)] || '';
}

export function setEquippedItemId(saveData, pkmnKey, itemId) {
  if (!saveData.heldItems) saveData.heldItems = {};
  if (!itemId) {
    delete saveData.heldItems[String(pkmnKey)];
  } else {
    saveData.heldItems[String(pkmnKey)] = itemId;
  }
}

/**
 * Initialize / reset per-battle item runtime state on a fighter.
 */
export function initFighterHeldItem(fighter, saveData, pkmn) {
  const key = String(pkmn?.dexId || fighter.initialId || fighter.id);
  const itemId = fighter.heldItemId !== undefined && fighter.heldItemId !== null
    ? fighter.heldItemId
    : getEquippedItemId(saveData, key);
  fighter.heldItemId = itemId || '';
  fighter.heldItemConsumed = false;
  fighter.lastMoveIndex = null;
  fighter.scarfStreak = 0;
  fighter.bondEndureUsed = false;

  // Apply Energy Booster on match start (+40 SP once)
  if (fighter.heldItemId === 'energy_booster' && !fighter.heldItemConsumed) {
    fighter.sp = Math.min(100, (fighter.sp || 50) + 40);
    fighter.heldItemConsumed = true;
    return {
      triggered: true,
      item: HELD_ITEM_MAP.energy_booster,
      badge: '🔋 能量增幅器 +40 SP！',
      voice: `${pkmn?.name || '精靈'}嘅能量增幅器發動，開局加 40 氣力！`
    };
  }
  return null;
}

/**
 * Check if Lum Berry cures a newly applied or existing status condition.
 */
export function tryTriggerLumBerry(fighter, pkmnName) {
  if (fighter.heldItemId !== 'lum_berry' || fighter.heldItemConsumed) return null;
  if (!fighter.status && !(fighter.leechSeedTurns > 0)) return null;
  fighter.status = null;
  fighter.leechSeedTurns = 0;
  fighter.heldItemConsumed = true;
  return {
    item: HELD_ITEM_MAP.lum_berry,
    badge: '🌿 奇蹟果解異常！',
    log: `🌿 ${pkmnName}食咗「奇蹟果」，即時解除所有異常狀態！`,
    voice: `${pkmnName}食咗奇蹟果，異常狀態即時解除！`
  };
}

/**
 * Compute Speed with Choice Scarf (+50%) for turn-order / blind duel priority.
 */
export function getEffectiveSpeed(fighter, pkmn) {
  const baseSpeed = pkmn?.stats?.spe || pkmn?.speed || 80;
  return fighter?.heldItemId === 'choice_scarf' ? Math.round(baseSpeed * 1.5) : baseSpeed;
}

/**
 * Determine whether a move triggers contact / Rocky Helmet reflection.
 */
export function isContactMove(move) {
  if (!move) return false;
  if (move.damageClass === 'physical') return true;
  if (move.damageClass === 'special') return false;
  // Heuristic for built-in moves without explicit damageClass
  const name = move.name || '';
  return /拳|踢|咬|斬|爪|撞|撲|衝|突|角|牙|尾|劈|摔|打|抓|連擊|突襲|近身|鐵頭/.test(name) ||
    move.fx?.kind === 'multihit' || move.fx?.kind === 'counter';
}

// ==================== BOND (親密度 Lv.1 – Lv.5) SYSTEM ====================

export const BOND_LEVELS = [
  { level: 1, minXp: 0, title: '初遇拍檔', hearts: '♡', endureChance: 0, cureChance: 0, critBonus: 0 },
  { level: 2, minXp: 25, title: '默契漸生', hearts: '💕', endureChance: 0, cureChance: 0, critBonus: 0 },
  { level: 3, minXp: 65, title: '信賴戰友', hearts: '💖', endureChance: 0.14, cureChance: 0.18, critBonus: 0.08 },
  { level: 4, minXp: 120, title: '熱血羈絆', hearts: '💗', endureChance: 0.22, cureChance: 0.26, critBonus: 0.13 },
  { level: 5, minXp: 200, title: '靈魂共鳴 MAX', hearts: '👑💖', endureChance: 0.30, cureChance: 0.35, critBonus: 0.18 }
];

export function getBondRecord(saveData, dexId) {
  const key = String(dexId || 0);
  const raw = saveData?.bonds?.[key];
  const xp = typeof raw === 'number' ? raw : (raw?.xp || 0);
  let info = BOND_LEVELS[0];
  for (const lv of BOND_LEVELS) {
    if (xp >= lv.minXp) info = lv;
  }
  const nextLv = BOND_LEVELS.find((l) => l.level === info.level + 1) || null;
  const pct = nextLv
    ? Math.min(100, Math.round(((xp - info.minXp) / (nextLv.minXp - info.minXp)) * 100))
    : 100;
  return {
    dexId: key,
    xp,
    level: info.level,
    title: info.title,
    hearts: info.hearts,
    nextXp: nextLv ? nextLv.minXp : info.minXp,
    pct,
    endureChance: info.endureChance,
    cureChance: info.cureChance,
    critBonus: info.critBonus
  };
}

export function addBondXp(saveData, dexId, delta) {
  if (!saveData.bonds) saveData.bonds = {};
  const key = String(dexId || 0);
  const before = getBondRecord(saveData, key);
  const nextXp = Math.min(999, before.xp + Math.max(1, delta));
  saveData.bonds[key] = { xp: nextXp, lastInteract: Date.now() };
  const after = getBondRecord(saveData, key);
  return {
    before,
    after,
    leveledUp: after.level > before.level
  };
}

export function getBondBerries(saveData) {
  return typeof saveData?.bondBerries === 'number' ? saveData.bondBerries : 5;
}

export function adjustBondBerries(saveData, delta) {
  const cur = getBondBerries(saveData);
  saveData.bondBerries = Math.max(0, cur + delta);
  return saveData.bondBerries;
}

/**
 * Evaluate Lv.3+ Bond anime comeback easter eggs (skipped if fairMode === true).
 */
export function rollBondEndure(saveData, fighter, pkmn, fairMode) {
  if (fairMode || fighter.bondEndureUsed) return null;
  const bond = getBondRecord(saveData, pkmn?.dexId);
  if (bond.level < 3 || bond.endureChance <= 0) return null;
  if (Math.random() < bond.endureChance) {
    fighter.bondEndureUsed = true;
    return {
      level: bond.level,
      badge: `💖 親密Lv.${bond.level} 咬緊牙關！`,
      log: `💖 奇蹟發生！${pkmn.name}為咗唔想令訓練家傷心，咬緊牙關撐住留低 1 HP！`,
      voice: `好熱血呀！${pkmn.name}憑住同訓練家嘅羈絆，咬緊牙關留低 1 滴血撐住咗！`
    };
  }
  return null;
}

export function rollBondStatusCure(saveData, fighter, pkmn, fairMode) {
  if (fairMode || !fighter.status) return null;
  const bond = getBondRecord(saveData, pkmn?.dexId);
  if (bond.level < 3 || bond.cureChance <= 0) return null;
  if (Math.random() < bond.cureChance) {
    fighter.status = null;
    return {
      level: bond.level,
      badge: `💖 毅力自解異常！`,
      log: `💖 羈絆力量！${pkmn.name}靠住對訓練家嘅信賴，自己克服咗異常狀態！`,
      voice: `${pkmn.name}憑住毅力自己解開咗異常狀態！`
    };
  }
  return null;
}

export function rollBondCritBonus(saveData, pkmn, fairMode) {
  if (fairMode) return 0;
  const bond = getBondRecord(saveData, pkmn?.dexId);
  return bond.level >= 3 ? bond.critBonus : 0;
}

// ==================== KID-FRIENDLY TYPE EFFECTIVENESS INDICATOR ====================

/**
 * Returns kid-friendly indicator pill metadata for move buttons.
 *   >= 1.5  → 🔥 2× 絕佳 (green/amber highlight)
 *   === 0   → ❌ 無效     (dark red/gray)
 *   <= 0.75 → ⚠️ 0.5× 微弱 (slate/orange)
 *   else    → null (normal 1×)
 */
export function getKidMatchupIndicator(mult) {
  if (mult <= 0.05) {
    return {
      text: '❌ 無效',
      cls: 'eff-pill-immune',
      short: '無效'
    };
  }
  if (mult >= 1.55) {
    return {
      text: '🔥 4× 絕佳',
      cls: 'eff-pill-super',
      short: '4× 絕佳'
    };
  }
  if (mult >= 1.2) {
    return {
      text: '🔥 2× 絕佳',
      cls: 'eff-pill-super',
      short: '2× 絕佳'
    };
  }
  if (mult <= 0.65) {
    return {
      text: '⚠️ 0.25× 微弱',
      cls: 'eff-pill-weak',
      short: '0.25× 微弱'
    };
  }
  if (mult <= 0.85) {
    return {
      text: '⚠️ 0.5× 微弱',
      cls: 'eff-pill-weak',
      short: '0.5× 微弱'
    };
  }
  return null;
}
