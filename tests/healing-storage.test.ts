import { describe, expect, it } from 'vitest';
import {
  HEALING_ARTIFACTS,
  getArtifactById,
  getDodgeHealAmount,
  getMaxVials,
  getOffFieldRegenPerSec,
  getParryHealAmount,
  getVialHealAmount,
} from '../src/game/data/healing';
import {
  SAVE_KEY,
  createDefaultSaveState,
  loadSaveState,
  persistSaveState,
} from '../src/game/storage/saveStore';

describe('healing vials and artifacts', () => {
  it('defines all three starter healing artifacts', () => {
    expect(HEALING_ARTIFACTS.map((a) => a.id)).toEqual([
      'chalice_aurelia',
      'sunbound_signet',
      'vespera_censer',
    ]);
    expect(getArtifactById('chalice_aurelia').name).toContain('Aurelia');
  });

  it('applies Vespera Censer bonus vial and +25% potency', () => {
    expect(getMaxVials('vespera_censer')).toBe(4);
    expect(getMaxVials('chalice_aurelia')).toBe(3);
    expect(getMaxVials('sunbound_signet')).toBe(3);

    expect(getVialHealAmount(1000, 'chalice_aurelia')).toBeCloseTo(450, 1);
    expect(getVialHealAmount(1000, 'vespera_censer')).toBeCloseTo(562.5, 1);
  });

  it('applies Chalice of Saint Aurelia parry and perfect dodge heals', () => {
    expect(getParryHealAmount(1000, 'chalice_aurelia')).toBeCloseTo(100, 1);
    expect(getDodgeHealAmount(1000, 'chalice_aurelia')).toBeCloseTo(50, 1);
    expect(getParryHealAmount(1000, 'sunbound_signet')).toBe(0);
    expect(getDodgeHealAmount(1000, 'vespera_censer')).toBe(0);
  });

  it('applies Sunbound Amber Signet off-field regen', () => {
    expect(getOffFieldRegenPerSec(1000, 'sunbound_signet')).toBeCloseTo(30, 1);
    expect(getOffFieldRegenPerSec(1000, 'chalice_aurelia')).toBe(0);
  });
});

describe('saveStore resilience', () => {
  it('persists and loads valid v2 3-hero save state', () => {
    const store = new Map<string, string>();
    const state = createDefaultSaveState();
    state.equippedArtifact = 'vespera_censer';
    state.loadout.alden = 'royal_greatsword';
    state.loadout.vesper = 'battle_axe';
    persistSaveState(state, { setItem: (k, v) => store.set(k, v) });

    const loaded = loadSaveState({ getItem: (k) => store.get(k) ?? null });
    expect(SAVE_KEY).toBe('ashen_crown_save_v2');
    expect(loaded.equippedArtifact).toBe('vespera_censer');
    expect(loaded.loadout.alden).toBe('royal_greatsword');
    expect(loaded.loadout.vesper).toBe('battle_axe');
    expect(loaded.loadout.isolde).toBe('arcane_staff');
  });

  it('recovers cleanly from corrupt JSON, unknown IDs, and NaN affinity values', () => {
    expect(loadSaveState({ getItem: () => '{broken json' })).toEqual(createDefaultSaveState());

    const poisoned = JSON.stringify({
      loadout: { alden: 'removed_weapon', vesper: 'battle_axe', isolde: 'arcane_staff' },
      equippedArtifact: 'bogus_relic',
      quality: 'potato',
      muted: 'yes',
      affinities: {
        alden: { sword: { level: Number.NaN, xp: -50 }, greatsword: { level: 180, xp: 999 } },
      },
    });
    const loaded = loadSaveState({ getItem: (k) => (k === SAVE_KEY ? poisoned : null) });
    expect(loaded.loadout.alden).toBe('gilded_longsword');
    expect(loaded.loadout.vesper).toBe('battle_axe');
    expect(loaded.loadout.isolde).toBe('arcane_staff');
    expect(loaded.equippedArtifact).toBe('chalice_aurelia');
    expect(loaded.quality).toBe('high');
    expect(loaded.muted).toBe(false);
    expect(loaded.affinities.alden.sword.level).toBe(85);
    expect(loaded.affinities.alden.sword.xp).toBe(0);
    expect(loaded.affinities.alden.greatsword.level).toBe(100);
    expect(loaded.affinities.alden.greatsword.xp).toBe(0);

    const protoPoison = JSON.stringify({
      loadout: { alden: 'toString', vesper: '__proto__', isolde: 'constructor' },
    });
    const protoLoaded = loadSaveState({ getItem: (k) => (k === SAVE_KEY ? protoPoison : null) });
    expect(protoLoaded.loadout.alden).toBe('gilded_longsword');
    expect(protoLoaded.loadout.vesper).toBe('shadow_daggers');
    expect(protoLoaded.loadout.isolde).toBe('arcane_staff');
  });
});
