export type ArtifactId = 'chalice_aurelia' | 'sunbound_signet' | 'vespera_censer';

export interface HealingArtifactDefinition {
  readonly id: ArtifactId;
  readonly name: string;
  readonly shortName: string;
  readonly description: string;
  readonly accentColor: string;
}

export const HEALING_ARTIFACTS: HealingArtifactDefinition[] = [
  {
    id: 'chalice_aurelia',
    name: 'Chalice of Saint Aurelia',
    shortName: 'Aurelia Chalice',
    description: 'Parries restore 10% max HP; Perfect Dodges restore 5% max HP.',
    accentColor: '#6ee7a8',
  },
  {
    id: 'sunbound_signet',
    name: 'Sunbound Amber Signet',
    shortName: 'Amber Signet',
    description: 'Off-field knight regenerates 3% max HP per second while tagged out.',
    accentColor: '#f5be5b',
  },
  {
    id: 'vespera_censer',
    name: "Vespera's Silver Censer",
    shortName: 'Silver Censer',
    description: '+1 max Crimson Vial charge and +25% vial healing potency.',
    accentColor: '#9ddbff',
  },
];

export function getArtifactById(id: ArtifactId): HealingArtifactDefinition {
  return HEALING_ARTIFACTS.find((a) => a.id === id) ?? HEALING_ARTIFACTS[0];
}

export function isValidArtifactId(value: unknown): value is ArtifactId {
  return HEALING_ARTIFACTS.some((a) => a.id === value);
}

export function getMaxVials(artifactId: ArtifactId): number {
  return artifactId === 'vespera_censer' ? 4 : 3;
}

export function getVialHealAmount(maxHp: number, artifactId: ArtifactId): number {
  const baseRatio = 0.45;
  const multiplier = artifactId === 'vespera_censer' ? 1.25 : 1.0;
  return maxHp * baseRatio * multiplier;
}

export function getParryHealAmount(maxHp: number, artifactId: ArtifactId): number {
  return artifactId === 'chalice_aurelia' ? maxHp * 0.1 : 0;
}

export function getDodgeHealAmount(maxHp: number, artifactId: ArtifactId): number {
  return artifactId === 'chalice_aurelia' ? maxHp * 0.05 : 0;
}

export function getOffFieldRegenPerSec(maxHp: number, artifactId: ArtifactId): number {
  return artifactId === 'sunbound_signet' ? maxHp * 0.03 : 0;
}
