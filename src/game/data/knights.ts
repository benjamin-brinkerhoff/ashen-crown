import type { WeaponFamily } from './weapons';

export type KnightId = 'alden' | 'isolde';

export interface KnightDefinition {
  readonly id: KnightId;
  readonly name: string;
  readonly title: string;
  readonly maxHp: number;
  readonly moveSpeed: number;
  readonly sprintSpeed: number;
  readonly primaryWeapon: WeaponFamily;
  readonly secondaryWeapon: WeaponFamily;
  readonly defaultWeaponId: string;
  readonly armorPrimary: string;
  readonly armorTrim: string;
  readonly cloakColor: string;
  readonly visorGlow: string;
  readonly accentColor: string;
  readonly skillName: string;
  readonly skillCooldown: number;
  readonly burstName: string;
  readonly introName: string;
}

export const KNIGHT_ROSTER: KnightDefinition[] = [
  {
    id: 'alden',
    name: 'Ser Alden',
    title: 'Gilded Bastion',
    maxHp: 1100,
    moveSpeed: 7.4,
    sprintSpeed: 10.6,
    primaryWeapon: 'sword',
    secondaryWeapon: 'lance',
    defaultWeaponId: 'gilded_longsword',
    armorPrimary: '#cfd6e2',
    armorTrim: '#d8a64d',
    cloakColor: '#7a1f28',
    visorGlow: '#ffcf6e',
    accentColor: '#f5b951',
    skillName: 'Bastion Dash',
    skillCooldown: 6.0,
    burstName: 'Crown of Dawn',
    introName: 'Solar Breaker',
  },
  {
    id: 'isolde',
    name: 'Lady Isolde',
    title: 'Storm Lancer',
    maxHp: 980,
    moveSpeed: 8.1,
    sprintSpeed: 11.4,
    primaryWeapon: 'lance',
    secondaryWeapon: 'sword',
    defaultWeaponId: 'stormpiercer_lance',
    armorPrimary: '#3f5476',
    armorTrim: '#d5dfee',
    cloakColor: '#1f458a',
    visorGlow: '#7ad8ff',
    accentColor: '#66ccff',
    skillName: 'Tempest Vault',
    skillCooldown: 5.0,
    burstName: 'Skybreaker Lance',
    introName: 'Meteor Dive',
  },
];

export function getKnightById(id: KnightId): KnightDefinition {
  return KNIGHT_ROSTER.find((k) => k.id === id) ?? KNIGHT_ROSTER[0];
}
