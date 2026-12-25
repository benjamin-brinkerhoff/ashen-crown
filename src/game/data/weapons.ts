export type WeaponFamily =
  | 'sword'
  | 'greatsword'
  | 'rapier'
  | 'lance'
  | 'halberd'
  | 'mace'
  | 'hammer'
  | 'axe'
  | 'greataxe'
  | 'flail';

export const ALL_WEAPON_FAMILIES: readonly WeaponFamily[] = [
  'sword',
  'greatsword',
  'rapier',
  'lance',
  'halberd',
  'mace',
  'hammer',
  'axe',
  'greataxe',
  'flail',
] as const;

export interface AttackSpec {
  readonly id: string;
  readonly name: string;
  readonly duration: number;
  readonly activeStart: number;
  readonly activeEnd: number;
  readonly cancelAt: number;
  readonly damageMultiplier: number;
  readonly postureDamage: number;
  readonly hitstop: number;
  readonly lungeSpeed: number;
  readonly range: number;
  readonly arcRadians: number;
  readonly concertoGain: number;
  readonly burstGain: number;
  readonly affinityXp: number;
}

export interface WeaponDefinition {
  readonly id: string;
  readonly name: string;
  readonly family: WeaponFamily;
  readonly description: string;
  readonly baseAttack: number;
  readonly swingSpeedScalar: number;
  readonly reach: number;
  readonly meshFactoryKey: 'gilded_longsword' | 'stormpiercer_lance';
  readonly animationProfileKey: 'sword' | 'lance';
  readonly trailPrimary: string;
  readonly trailSecondary: string;
  readonly lightCombo: readonly [AttackSpec, AttackSpec, AttackSpec, AttackSpec];
  readonly heavy: AttackSpec;
  readonly airLight: AttackSpec;
  readonly plunge: AttackSpec;
}

export const WEAPON_REGISTRY: Record<string, WeaponDefinition> = {
  gilded_longsword: {
    id: 'gilded_longsword',
    name: 'Gilded Longsword',
    family: 'sword',
    description: 'Balanced royal blade wreathed in warm dawn-forged steel.',
    baseAttack: 118,
    swingSpeedScalar: 1.0,
    reach: 3.3,
    meshFactoryKey: 'gilded_longsword',
    animationProfileKey: 'sword',
    trailPrimary: '#ffcf6e',
    trailSecondary: '#ff7a2f',
    lightCombo: [
      {
        id: 'sword_l1',
        name: 'Dawn Slash',
        duration: 0.42,
        activeStart: 0.11,
        activeEnd: 0.24,
        cancelAt: 0.25,
        damageMultiplier: 0.92,
        postureDamage: 14,
        hitstop: 0.035,
        lungeSpeed: 5.5,
        range: 3.35,
        arcRadians: Math.PI * 0.95,
        concertoGain: 10,
        burstGain: 8,
        affinityXp: 9,
      },
      {
        id: 'sword_l2',
        name: 'Rising Reverse',
        duration: 0.40,
        activeStart: 0.10,
        activeEnd: 0.23,
        cancelAt: 0.24,
        damageMultiplier: 1.05,
        postureDamage: 16,
        hitstop: 0.035,
        lungeSpeed: 6.2,
        range: 3.4,
        arcRadians: Math.PI * 0.95,
        concertoGain: 11,
        burstGain: 9,
        affinityXp: 9,
      },
      {
        id: 'sword_l3',
        name: 'Cross Crescent',
        duration: 0.48,
        activeStart: 0.13,
        activeEnd: 0.29,
        cancelAt: 0.30,
        damageMultiplier: 1.28,
        postureDamage: 20,
        hitstop: 0.042,
        lungeSpeed: 7.4,
        range: 3.55,
        arcRadians: Math.PI * 1.15,
        concertoGain: 14,
        burstGain: 11,
        affinityXp: 11,
      },
      {
        id: 'sword_l4',
        name: 'Sunlit Cleave',
        duration: 0.62,
        activeStart: 0.18,
        activeEnd: 0.36,
        cancelAt: 0.42,
        damageMultiplier: 1.68,
        postureDamage: 30,
        hitstop: 0.06,
        lungeSpeed: 9.2,
        range: 3.85,
        arcRadians: Math.PI * 1.2,
        concertoGain: 20,
        burstGain: 15,
        affinityXp: 14,
      },
    ],
    heavy: {
      id: 'sword_heavy',
      name: 'Sunlit Judgment',
      duration: 0.72,
      activeStart: 0.26,
      activeEnd: 0.44,
      cancelAt: 0.48,
      damageMultiplier: 2.15,
      postureDamage: 42,
      hitstop: 0.065,
      lungeSpeed: 8.5,
      range: 4.15,
      arcRadians: Math.PI * 1.25,
      concertoGain: 22,
      burstGain: 18,
      affinityXp: 18,
    },
    airLight: {
      id: 'sword_air',
      name: 'Sky Arc',
      duration: 0.36,
      activeStart: 0.08,
      activeEnd: 0.22,
      cancelAt: 0.22,
      damageMultiplier: 1.0,
      postureDamage: 15,
      hitstop: 0.035,
      lungeSpeed: 4.0,
      range: 3.4,
      arcRadians: Math.PI,
      concertoGain: 10,
      burstGain: 9,
      affinityXp: 9,
    },
    plunge: {
      id: 'sword_plunge',
      name: 'Blade Meteor',
      duration: 0.55,
      activeStart: 0.02,
      activeEnd: 0.55,
      cancelAt: 0.38,
      damageMultiplier: 2.05,
      postureDamage: 48,
      hitstop: 0.065,
      lungeSpeed: 0,
      range: 4.6,
      arcRadians: Math.PI * 2,
      concertoGain: 24,
      burstGain: 20,
      affinityXp: 20,
    },
  },
  stormpiercer_lance: {
    id: 'stormpiercer_lance',
    name: 'Stormpiercer Lance',
    family: 'lance',
    description: 'Fluted knightly war lance humming with cobalt gale steel.',
    baseAttack: 112,
    swingSpeedScalar: 1.06,
    reach: 4.35,
    meshFactoryKey: 'stormpiercer_lance',
    animationProfileKey: 'lance',
    trailPrimary: '#7fd8ff',
    trailSecondary: '#4b7bff',
    lightCombo: [
      {
        id: 'lance_l1',
        name: 'Quick Thrust',
        duration: 0.38,
        activeStart: 0.09,
        activeEnd: 0.21,
        cancelAt: 0.22,
        damageMultiplier: 0.9,
        postureDamage: 15,
        hitstop: 0.035,
        lungeSpeed: 7.5,
        range: 4.35,
        arcRadians: Math.PI * 0.62,
        concertoGain: 10,
        burstGain: 8,
        affinityXp: 9,
      },
      {
        id: 'lance_l2',
        name: 'Pole Sweep',
        duration: 0.42,
        activeStart: 0.11,
        activeEnd: 0.25,
        cancelAt: 0.26,
        damageMultiplier: 1.08,
        postureDamage: 18,
        hitstop: 0.038,
        lungeSpeed: 6.0,
        range: 4.2,
        arcRadians: Math.PI * 1.15,
        concertoGain: 12,
        burstGain: 9,
        affinityXp: 9,
      },
      {
        id: 'lance_l3',
        name: 'Tempest Flurry',
        duration: 0.46,
        activeStart: 0.09,
        activeEnd: 0.30,
        cancelAt: 0.31,
        damageMultiplier: 1.34,
        postureDamage: 24,
        hitstop: 0.04,
        lungeSpeed: 8.0,
        range: 4.5,
        arcRadians: Math.PI * 0.72,
        concertoGain: 15,
        burstGain: 12,
        affinityXp: 12,
      },
      {
        id: 'lance_l4',
        name: 'Vaulting Pierce',
        duration: 0.60,
        activeStart: 0.16,
        activeEnd: 0.35,
        cancelAt: 0.41,
        damageMultiplier: 1.72,
        postureDamage: 34,
        hitstop: 0.06,
        lungeSpeed: 11.5,
        range: 4.8,
        arcRadians: Math.PI * 0.75,
        concertoGain: 21,
        burstGain: 16,
        affinityXp: 15,
      },
    ],
    heavy: {
      id: 'lance_heavy',
      name: 'Valkyrie Spiral',
      duration: 0.70,
      activeStart: 0.22,
      activeEnd: 0.45,
      cancelAt: 0.49,
      damageMultiplier: 2.22,
      postureDamage: 46,
      hitstop: 0.065,
      lungeSpeed: 12.2,
      range: 5.05,
      arcRadians: Math.PI * 0.85,
      concertoGain: 23,
      burstGain: 19,
      affinityXp: 18,
    },
    airLight: {
      id: 'lance_air',
      name: 'Sky Jab',
      duration: 0.34,
      activeStart: 0.07,
      activeEnd: 0.20,
      cancelAt: 0.21,
      damageMultiplier: 1.04,
      postureDamage: 16,
      hitstop: 0.035,
      lungeSpeed: 5.5,
      range: 4.4,
      arcRadians: Math.PI * 0.72,
      concertoGain: 11,
      burstGain: 9,
      affinityXp: 9,
    },
    plunge: {
      id: 'lance_plunge',
      name: 'Impale Dive',
      duration: 0.55,
      activeStart: 0.02,
      activeEnd: 0.55,
      cancelAt: 0.38,
      damageMultiplier: 2.15,
      postureDamage: 52,
      hitstop: 0.065,
      lungeSpeed: 0,
      range: 4.8,
      arcRadians: Math.PI * 2,
      concertoGain: 24,
      burstGain: 20,
      affinityXp: 20,
    },
  },
};

export const PLAYABLE_WEAPONS: WeaponDefinition[] = [
  WEAPON_REGISTRY.gilded_longsword,
  WEAPON_REGISTRY.stormpiercer_lance,
];

export function getWeaponById(id: string): WeaponDefinition {
  return WEAPON_REGISTRY[id] ?? WEAPON_REGISTRY.gilded_longsword;
}
