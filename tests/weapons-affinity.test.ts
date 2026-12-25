import { describe, expect, it } from 'vitest';
import {
  PLAYABLE_WEAPONS,
  WEAPON_REGISTRY,
  getWeaponById,
  type WeaponFamily,
} from '../src/game/data/weapons';
import {
  addAffinityXp,
  createDefaultAffinities,
  getAffinityDamageMultiplier,
  getAffinityMissChance,
  getAffinityRank,
} from '../src/game/data/affinity';
import { KNIGHT_ROSTER, getKnightById } from '../src/game/data/knights';

describe('weapons registry', () => {
  it('exposes playable sword and lance weapons with complete attack specs', () => {
    expect(WEAPON_REGISTRY.gilded_longsword.family).toBe('sword');
    expect(WEAPON_REGISTRY.stormpiercer_lance.family).toBe('lance');
    expect(PLAYABLE_WEAPONS.map((w) => w.id)).toEqual([
      'gilded_longsword',
      'stormpiercer_lance',
    ]);

    for (const weapon of PLAYABLE_WEAPONS) {
      expect(weapon.lightCombo).toHaveLength(4);
      expect(weapon.heavy.damageMultiplier).toBeGreaterThan(1);
      expect(weapon.airLight.damageMultiplier).toBeGreaterThan(0);
      expect(weapon.plunge.postureDamage).toBeGreaterThan(weapon.lightCombo[0].postureDamage);
    }
  });

  it('falls back safely to default weapon for unknown id', () => {
    expect(getWeaponById('nonexistent_axe').id).toBe('gilded_longsword');
  });
});

describe('weapon affinity math', () => {
  it('maps levels to expected rank tiers', () => {
    expect(getAffinityRank(0)).toBe('Untrained');
    expect(getAffinityRank(24)).toBe('Untrained');
    expect(getAffinityRank(25)).toBe('Familiar');
    expect(getAffinityRank(54)).toBe('Familiar');
    expect(getAffinityRank(55)).toBe('Skilled');
    expect(getAffinityRank(79)).toBe('Skilled');
    expect(getAffinityRank(80)).toBe('Master');
    expect(getAffinityRank(100)).toBe('Master');
  });

  it('scales damage multiplier from 0.62 at 0 to 1.00 at 80 and 1.12 at 100', () => {
    expect(getAffinityDamageMultiplier(0)).toBeCloseTo(0.62, 2);
    expect(getAffinityDamageMultiplier(80)).toBeCloseTo(1.0, 2);
    expect(getAffinityDamageMultiplier(100)).toBeCloseTo(1.12, 2);
  });

  it('scales glance/miss chance from 0.32 at 0 to 0.12 at 35 and 0 at 80+', () => {
    expect(getAffinityMissChance(0)).toBeCloseTo(0.32, 2);
    expect(getAffinityMissChance(35)).toBeCloseTo(0.12, 2);
    expect(getAffinityMissChance(65)).toBeCloseTo(0.03, 2);
    expect(getAffinityMissChance(80)).toBe(0);
    expect(getAffinityMissChance(100)).toBe(0);
  });

  it('grants affinity XP across rank thresholds and clamps at 100', () => {
    const start = { level: 24, xp: 80 };
    const result = addAffinityXp(start, 30);
    expect(result.rankedUp).toBe(true);
    expect(result.prevRank).toBe('Untrained');
    expect(result.newRank).toBe('Familiar');
    expect(result.entry.level).toBe(25);

    const capped = addAffinityXp({ level: 100, xp: 0 }, 500);
    expect(capped.entry.level).toBe(100);
    expect(capped.entry.xp).toBe(0);
  });

  it('initializes primary, secondary, and future weapon affinities correctly', () => {
    const affinities = createDefaultAffinities('sword', 'lance');
    expect(affinities.sword.level).toBe(85);
    expect(affinities.lance.level).toBe(35);
    const futureFamilies: WeaponFamily[] = [
      'greatsword',
      'rapier',
      'halberd',
      'mace',
      'hammer',
      'axe',
      'greataxe',
      'flail',
    ];
    for (const family of futureFamilies) {
      expect(affinities[family].level).toBeGreaterThanOrEqual(10);
      expect(affinities[family].level).toBeLessThanOrEqual(15);
    }
  });
});

describe('knight roster', () => {
  it('defines Ser Alden and Lady Isolde with opposite signature weapons', () => {
    expect(KNIGHT_ROSTER.map((k) => k.id)).toEqual(['alden', 'isolde']);
    expect(getKnightById('alden').primaryWeapon).toBe('sword');
    expect(getKnightById('alden').defaultWeaponId).toBe('gilded_longsword');
    expect(getKnightById('isolde').primaryWeapon).toBe('lance');
    expect(getKnightById('isolde').defaultWeaponId).toBe('stormpiercer_lance');
  });
});
