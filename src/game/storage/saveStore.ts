import {
  clampAffinityLevel,
  createDefaultAffinities,
  type AffinityMap,
} from '../data/affinity';
import { isValidArtifactId, type ArtifactId } from '../data/healing';
import { KNIGHT_ROSTER, type KnightId } from '../data/knights';
import { ALL_WEAPON_FAMILIES, WEAPON_REGISTRY } from '../data/weapons';

export type QualityPreset = 'ultra' | 'high' | 'balanced';

export const SAVE_KEY = 'ashen_crown_save_v2';

export interface SaveState {
  version: 2;
  loadout: Record<KnightId, string>;
  equippedArtifact: ArtifactId;
  affinities: Record<KnightId, AffinityMap>;
  quality: QualityPreset;
  muted: boolean;
  showTouchControls: boolean | 'auto';
}

const VALID_QUALITIES = new Set<QualityPreset>(['ultra', 'high', 'balanced']);

export function createDefaultSaveState(): SaveState {
  const loadout = {} as Record<KnightId, string>;
  const affinities = {} as Record<KnightId, AffinityMap>;
  for (const k of KNIGHT_ROSTER) {
    loadout[k.id] = k.defaultWeaponId;
    affinities[k.id] = createDefaultAffinities(k.primaryWeapon, k.secondaryWeapon);
  }
  return {
    version: 2,
    loadout,
    equippedArtifact: 'chalice_aurelia',
    affinities,
    quality: 'high',
    muted: false,
    showTouchControls: 'auto',
  };
}

function sanitizeAffinities(rawKnight: unknown, fallback: AffinityMap): AffinityMap {
  const result = {} as AffinityMap;
  const source =
    rawKnight && typeof rawKnight === 'object' ? (rawKnight as Record<string, unknown>) : {};
  for (const family of ALL_WEAPON_FAMILIES) {
    const rawEntry = source[family];
    if (rawEntry && typeof rawEntry === 'object') {
      const e = rawEntry as { level?: unknown; xp?: unknown };
      const levelRaw =
        typeof e.level === 'number' && Number.isFinite(e.level)
          ? clampAffinityLevel(e.level)
          : fallback[family].level;
      const xpRaw =
        typeof e.xp === 'number' && Number.isFinite(e.xp) && e.xp >= 0
          ? Math.min(99.9, e.xp)
          : 0;
      result[family] = { level: levelRaw, xp: levelRaw >= 100 ? 0 : xpRaw };
    } else {
      result[family] = { ...fallback[family] };
    }
  }
  return result;
}

export function loadSaveState(
  storage: Pick<Storage, 'getItem'> | undefined = typeof localStorage !== 'undefined'
    ? localStorage
    : undefined,
): SaveState {
  const defaults = createDefaultSaveState();
  if (!storage) return defaults;
  let raw: string | null = null;
  try {
    raw = storage.getItem(SAVE_KEY);
  } catch {
    return defaults;
  }
  if (!raw) return defaults;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return defaults;
  }
  if (!parsed || typeof parsed !== 'object') return defaults;

  const data = parsed as Partial<Record<string, unknown>>;
  const rawLoadout =
    data.loadout && typeof data.loadout === 'object'
      ? (data.loadout as Record<string, unknown>)
      : {};
  const loadout = {} as Record<KnightId, string>;
  for (const k of KNIGHT_ROSTER) {
    const candidate = rawLoadout[k.id];
    loadout[k.id] =
      typeof candidate === 'string' && Object.hasOwn(WEAPON_REGISTRY, candidate)
        ? candidate
        : defaults.loadout[k.id];
  }

  const equippedArtifact: ArtifactId = isValidArtifactId(data.equippedArtifact)
    ? data.equippedArtifact
    : defaults.equippedArtifact;

  const rawAffinities =
    data.affinities && typeof data.affinities === 'object'
      ? (data.affinities as Record<string, unknown>)
      : {};

  const affinities = {} as Record<KnightId, AffinityMap>;
  for (const k of KNIGHT_ROSTER) {
    affinities[k.id] = sanitizeAffinities(rawAffinities[k.id], defaults.affinities[k.id]);
  }

  const quality: QualityPreset =
    typeof data.quality === 'string' && VALID_QUALITIES.has(data.quality as QualityPreset)
      ? (data.quality as QualityPreset)
      : defaults.quality;

  const muted = typeof data.muted === 'boolean' ? data.muted : defaults.muted;
  const showTouchControls =
    data.showTouchControls === true ||
    data.showTouchControls === false ||
    data.showTouchControls === 'auto'
      ? data.showTouchControls
      : defaults.showTouchControls;

  return {
    version: 2,
    loadout,
    equippedArtifact,
    affinities,
    quality,
    muted,
    showTouchControls,
  };
}

export function persistSaveState(
  state: SaveState,
  storage: Pick<Storage, 'setItem'> | undefined = typeof localStorage !== 'undefined'
    ? localStorage
    : undefined,
): void {
  if (!storage) return;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing write failures.
  }
}
