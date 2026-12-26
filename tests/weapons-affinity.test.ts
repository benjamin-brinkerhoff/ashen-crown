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
  it('exposes 5 standalone medieval weapons with 3-hit combo specs', () => {
    expect(WEAPON_REGISTRY.gilded_longsword.family).toBe('sword');
    expect(WEAPON_REGISTRY.royal_greatsword.family).toBe('greatsword');
    expect(WEAPON_REGISTRY.shadow_daggers.family).toBe('dagger');
    expect(WEAPON_REGISTRY.arcane_staff.family).toBe('staff');
    expect(WEAPON_REGISTRY.battle_axe.family).toBe('axe');
    expect(PLAYABLE_WEAPONS.map((w) => w.id)).toEqual([
      'gilded_longsword',
      'royal_greatsword',
      'shadow_daggers',
      'arcane_staff',
      'battle_axe',
    ]);

    for (const weapon of PLAYABLE_WEAPONS) {
      expect(weapon.lightCombo).toHaveLength(3);
      expect(weapon.gltfRight).toMatch(/\.gltf$/);
      expect(weapon.trailLength).toBeGreaterThan(0.5);
      for (const hit of weapon.lightCombo) {
        expect(hit.animClip.length).toBeGreaterThan(0);
      }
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
      'dagger',
      'crossbow',
      'staff',
    ];
    for (const family of futureFamilies) {
      expect(affinities[family].level).toBeGreaterThanOrEqual(10);
      expect(affinities[family].level).toBeLessThanOrEqual(15);
    }
  });
});

describe('knight roster', () => {
  it('defines Knight (alden), Rogue (vesper), and Mage (isolde) with KayKit GLBs and signature gear', () => {
    expect(KNIGHT_ROSTER.map((k) => k.id)).toEqual(['alden', 'vesper', 'isolde']);
    expect(getKnightById('alden').modelUrl).toBe('./models/Knight.glb');
    expect(getKnightById('alden').defaultWeaponId).toBe('gilded_longsword');
    expect(getKnightById('vesper').modelUrl).toBe('./models/Rogue_Hooded.glb');
    expect(getKnightById('vesper').defaultWeaponId).toBe('shadow_daggers');
    expect(getKnightById('isolde').modelUrl).toBe('./models/Mage.glb');
    expect(getKnightById('isolde').defaultWeaponId).toBe('arcane_staff');
  });
});
