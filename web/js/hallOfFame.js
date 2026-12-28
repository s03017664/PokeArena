/**
 * PokeArena v2.0 — Stage 4 Parent-Kid Gym Badges, Stats Wall & 18-Type Matchup Helper
 */

import { ALL_18_TYPES, TYPE_SUPER, TYPE_RESIST, getTypeMeta } from './data.js';

export const GYM_BADGES = [
  { id: 'first_match',   icon: '🥉', name: '初試啼聲徽章',   cond: '完成第 1 場親子對戰',       check: (s) => (s.totalMatches || 0) >= 1 },
  { id: 'three_matches', icon: '🔥', name: '熱血連戰徽章',   cond: '累積完成 3 場對戰',         check: (s) => (s.totalMatches || 0) >= 3 },
  { id: 'win_streak_2',  icon: '⚡', name: '閃電連勝徽章',   cond: '任一方達成 2 連勝',         check: (s) => Math.max(s.bestStreak?.[1] || 0, s.bestStreak?.[2] || 0) >= 2 },
  { id: 'gym_leader',    icon: '🏆', name: '親子道館館主',   cond: '累積贏得 5 場對戰',         check: (s) => ((s[1] || 0) + (s[2] || 0)) >= 5 },
  { id: 'champion_10',   icon: '👑', name: '聯盟冠軍大師',   cond: '累積贏得 10 場對戰',        check: (s) => ((s[1] || 0) + (s[2] || 0)) >= 10 },
  { id: 'bond_evo',      icon: '🧬', name: '進化羈絆徽章',   cond: '發動 1 次對戰進化或覺醒變身', check: (s) => (s.bondTriggers || 0) >= 1 },
  { id: 'ai_challenger', icon: '🤖', name: 'AI 破關徽章',    cond: '於單人模式擊敗電腦 AI',      check: (s) => (s.aiWins || 0) >= 1 },
  { id: 'legend_clash',  icon: '🐉', name: '傳說決戰徽章',   cond: '用傳說爆發型神獸贏得 1 場',  check: (s) => (s.legendaryWins || 0) >= 1 }
];

export function evaluateUnlockedBadges(scores, existingBadges = []) {
  const unlockedSet = new Set(Array.isArray(existingBadges) ? existingBadges : []);
  const newlyUnlocked = [];

  GYM_BADGES.forEach((b) => {
    if (!unlockedSet.has(b.id) && b.check(scores)) {
      unlockedSet.add(b.id);
      newlyUnlocked.push(b);
    }
  });

  return {
    allBadges: Array.from(unlockedSet),
    newlyUnlocked
  };
}

export function getAcePokemon(aceCountsMap) {
  if (!aceCountsMap || typeof aceCountsMap !== 'object') return null;
  let best = null;
  Object.values(aceCountsMap).forEach((rec) => {
    if (!best || (rec.uses || 0) > (best.uses || 0)) {
      best = rec;
    }
  });
  return best;
}

export function getTypeChartAnalysis(typeKey) {
  const meta = getTypeMeta(typeKey);
  const strongAgainst = (TYPE_SUPER[typeKey] || []).map(getTypeMeta);
  const resistedBy = (TYPE_RESIST[typeKey] || []).map(getTypeMeta);
  const weakAgainst = ALL_18_TYPES.filter((t) => (TYPE_SUPER[t.key] || []).includes(typeKey));
  const resistsFrom = ALL_18_TYPES.filter((t) => (TYPE_RESIST[t.key] || []).includes(typeKey));

  return {
    meta,
    strongAgainst,
    weakAgainst,
    resistedBy,
    resistsFrom
  };
}
