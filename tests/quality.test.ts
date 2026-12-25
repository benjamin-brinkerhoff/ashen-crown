import { describe, expect, it } from 'vitest';
import { QUALITY_CONFIGS, getQualityConfig } from '../src/engine/render/quality';

describe('quality presets', () => {
  it('configures ultra, high, and balanced DPR and shadow budgets', () => {
    expect(QUALITY_CONFIGS.ultra.maxDpr).toBe(2.0);
    expect(QUALITY_CONFIGS.ultra.shadowMapSize).toBe(2048);
    expect(QUALITY_CONFIGS.high.maxDpr).toBe(1.75);
    expect(QUALITY_CONFIGS.high.shadowMapSize).toBe(1024);
    expect(QUALITY_CONFIGS.balanced.maxDpr).toBe(1.25);
    expect(QUALITY_CONFIGS.balanced.shadowMapSize).toBe(1024);
  });

  it('falls back to high for unknown preset strings', () => {
    expect(getQualityConfig('unknown' as 'high').preset).toBe('high');
  });
});
