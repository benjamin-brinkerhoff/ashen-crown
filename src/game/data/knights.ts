import type { WeaponFamily } from './weapons';

export type KnightId = 'alden' | 'vesper' | 'isolde';

export interface KnightDefinition {
  readonly id: KnightId;
  readonly name: string;
  readonly role: string;
  readonly title: string;
  readonly modelUrl: string;
  readonly defaultRightMesh: string;
  readonly defaultLeftMesh?: string;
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
  readonly introClip: string;
  readonly skillClip: string;
  readonly burstClip: string;
}

export const KNIGHT_ROSTER: KnightDefinition[] = [
  {
    id: 'alden',
    name: 'Knight',
    role: 'Vanguard',
    title: 'Ser Alden — Gilded Bastion',
    modelUrl: './models/Knight.glb',
    defaultRightMesh: '1H_Sword',
    defaultLeftMesh: 'Badge_Shield',
    maxHp: 1150,
    moveSpeed: 7.4,
    sprintSpeed: 10.8,
    primaryWeapon: 'sword',
    secondaryWeapon: 'greatsword',
    defaultWeaponId: 'gilded_longsword',
    armorPrimary: '#cfd6e2',
    armorTrim: '#d8a64d',
    cloakColor: '#7a1f28',
    visorGlow: '#ffcf6e',
    accentColor: '#f5b951',
    skillName: 'Bastion Spin',
    skillCooldown: 5.5,
    burstName: 'Crown of Dawn',
    introName: 'Solar Breaker',
    introClip: '2H_Melee_Attack_Chop',
    skillClip: '2H_Melee_Attack_Spin',
    burstClip: '2H_Melee_Attack_Spinning',
  },
  {
    id: 'vesper',
    name: 'Rogue',
    role: 'Assassin',
    title: 'Vesper — Hooded Shadow',
    modelUrl: './models/Rogue_Hooded.glb',
    defaultRightMesh: 'Knife',
    defaultLeftMesh: 'Knife_Offhand',
    maxHp: 960,
    moveSpeed: 8.6,
    sprintSpeed: 12.2,
    primaryWeapon: 'dagger',
    secondaryWeapon: 'sword',
    defaultWeaponId: 'shadow_daggers',
    armorPrimary: '#303440',
    armorTrim: '#a682ff',
    cloakColor: '#1f1e29',
    visorGlow: '#c08dff',
    accentColor: '#b97aff',
    skillName: 'Nightfall Stab',
    skillCooldown: 4.5,
    burstName: 'Raven Tempest',
    introName: 'Shadow Ambush',
    introClip: 'Dualwield_Melee_Attack_Stab',
    skillClip: 'Dualwield_Melee_Attack_Chop',
    burstClip: '2H_Melee_Attack_Spinning',
  },
  {
    id: 'isolde',
    name: 'Mage',
    role: 'Arcanist',
    title: 'Lady Isolde — Storm Sage',
    modelUrl: './models/Mage.glb',
    defaultRightMesh: '2H_Staff',
    defaultLeftMesh: 'Spellbook_open',
    maxHp: 920,
    moveSpeed: 7.8,
    sprintSpeed: 11.2,
    primaryWeapon: 'staff',
    secondaryWeapon: 'axe',
    defaultWeaponId: 'arcane_staff',
    armorPrimary: '#3f5476',
    armorTrim: '#d5dfee',
    cloakColor: '#1f458a',
    visorGlow: '#7ad8ff',
    accentColor: '#66ccff',
    skillName: 'Tempest Cast',
    skillCooldown: 5.0,
    burstName: 'Skybreaker Nova',
    introName: 'Arcane Meteor',
    introClip: 'Spellcast_Long',
    skillClip: 'Spellcast_Shoot',
    burstClip: 'Spellcast_Raise',
  },
];

export function getKnightById(id: KnightId): KnightDefinition {
  return KNIGHT_ROSTER.find((k) => k.id === id) ?? KNIGHT_ROSTER[0];
}
