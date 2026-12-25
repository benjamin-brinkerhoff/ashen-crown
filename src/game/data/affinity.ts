import { ALL_WEAPON_FAMILIES, type WeaponFamily } from './weapons';

export type AffinityRank = 'Untrained' | 'Familiar' | 'Skilled' | 'Master';

export interface AffinityEntry {
  level: number;
  xp: number;
}

export type AffinityMap = Record<WeaponFamily, AffinityEntry>;

export const MAX_AFFINITY_LEVEL = 100;
export const XP_PER_LEVEL = 100;

export function clampAffinityLevel(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(MAX_AFFINITY_LEVEL, Math.floor(level)));
}

export function getAffinityRank(level: number): AffinityRank {
  const safe = clampAffinityLevel(level);
  if (safe >= 80) return 'Master';
  if (safe >= 55) return 'Skilled';
  if (safe >= 25) return 'Familiar';
  return 'Untrained';
}

/**
 * 0 -> 0.62x, 80 -> 1.00x, 100 -> 1.12x
 */
export function getAffinityDamageMultiplier(level: number): number {
  const safe = clampAffinityLevel(level);
  if (safe <= 80) {
    return 0.62 + (safe / 80) * 0.38;
  }
  return 1.0 + ((safe - 80) / 20) * 0.12;
}

/**
 * 0 -> 32%, 35 -> 12%, 65 -> 3%, 80+ -> 0%
 */
export function getAffinityMissChance(level: number): number {
  const safe = clampAffinityLevel(level);
  if (safe >= 80) return 0;
  if (safe <= 35) {
    return 0.32 - (safe / 35) * 0.2;
  }
  if (safe <= 65) {
    return 0.12 - ((safe - 35) / 30) * 0.09;
  }
  return 0.03 * (1 - (safe - 65) / 15);
}

export function addAffinityXp(
  current: AffinityEntry,
  xpGain: number,
): { entry: AffinityEntry; rankedUp: boolean; prevRank: AffinityRank; newRank: AffinityRank } {
  const prevLevel = clampAffinityLevel(current.level);
  const prevRank = getAffinityRank(prevLevel);
  if (prevLevel >= MAX_AFFINITY_LEVEL) {
    return {
      entry: { level: MAX_AFFINITY_LEVEL, xp: 0 },
      rankedUp: false,
      prevRank,
      newRank: prevRank,
    };
  }

  const safeGain = Number.isFinite(xpGain) ? Math.max(0, xpGain) : 0;
  // Slightly slower growth past level 70 so mastery feels earned.
  const scaledGain = prevLevel >= 70 ? safeGain * 0.65 : safeGain;
  let totalXp = (Number.isFinite(current.xp) ? Math.max(0, current.xp) : 0) + scaledGain;
  let level = prevLevel;

  while (totalXp >= XP_PER_LEVEL && level < MAX_AFFINITY_LEVEL) {
    totalXp -= XP_PER_LEVEL;
    level += 1;
  }

  if (level >= MAX_AFFINITY_LEVEL) {
    level = MAX_AFFINITY_LEVEL;
    totalXp = 0;
  }

  const newRank = getAffinityRank(level);
  return {
    entry: { level, xp: Math.round(totalXp * 10) / 10 },
    rankedUp: newRank !== prevRank,
    prevRank,
    newRank,
  };
}

export function createDefaultAffinities(
  primary: WeaponFamily,
  secondary: WeaponFamily,
): AffinityMap {
  const map = {} as AffinityMap;
  for (const family of ALL_WEAPON_FAMILIES) {
    if (family === primary) {
      map[family] = { level: 85, xp: 0 };
    } else if (family === secondary) {
      map[family] = { level: 35, xp: 0 };
    } else {
      map[family] = { level: 12, xp: 0 };
    }
  }
  return map;
}
