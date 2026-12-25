import type { QualityPreset } from '../../game/storage/saveStore';

export type { QualityPreset };

export interface QualityConfig {
  readonly preset: QualityPreset;
  readonly label: string;
  readonly maxDpr: number;
  readonly shadowMapSize: number;
  readonly bloomEnabled: boolean;
  readonly bloomStrength: number;
  readonly rainCount: number;
  readonly emberCount: number;
  readonly godRays: boolean;
}

export const QUALITY_CONFIGS: Record<QualityPreset, QualityConfig> = {
  ultra: {
    preset: 'ultra',
    label: 'Ultra',
    maxDpr: 2.0,
    shadowMapSize: 2048,
    bloomEnabled: true,
    bloomStrength: 0.42,
    rainCount: 1600,
    emberCount: 240,
    godRays: true,
  },
  high: {
    preset: 'high',
    label: 'High',
    maxDpr: 1.75,
    shadowMapSize: 1024,
    bloomEnabled: true,
    bloomStrength: 0.34,
    rainCount: 950,
    emberCount: 150,
    godRays: true,
  },
  balanced: {
    preset: 'balanced',
    label: 'Balanced',
    maxDpr: 1.25,
    shadowMapSize: 1024,
    bloomEnabled: false,
    bloomStrength: 0.0,
    rainCount: 450,
    emberCount: 75,
    godRays: true,
  },
};

export function getQualityConfig(preset: QualityPreset): QualityConfig {
  return QUALITY_CONFIGS[preset] ?? QUALITY_CONFIGS.high;
}
