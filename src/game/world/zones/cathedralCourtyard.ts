import type { WalkableSurface, WallCylinder } from '../../../engine/physics/ZoneCollisionWorld';
import type { GrappleAnchor, ZoneDefinition } from '../ZoneDefinition';

export const CATHEDRAL_ARENA_RADIUS = 22.5;
export const ALTAR_DAIS_WIDTH = 14.0;
export const ALTAR_DAIS_Z_MIN = -17.5;
export const ALTAR_DAIS_Z_MAX = -10.5;
export const ALTAR_DAIS_HEIGHT = 1.2;

export const CATHEDRAL_PILLARS: readonly WallCylinder[] = [
  { id: 'pillar_nw', x: -12.5, z: -8.5, radius: 1.05, minY: 0, maxY: 16 },
  { id: 'pillar_ne', x: 12.5, z: -8.5, radius: 1.05, minY: 0, maxY: 16 },
  { id: 'pillar_w', x: -15.2, z: 1.5, radius: 1.05, minY: 0, maxY: 16 },
  { id: 'pillar_e', x: 15.2, z: 1.5, radius: 1.05, minY: 0, maxY: 16 },
  { id: 'pillar_sw', x: -11.5, z: 11.2, radius: 1.05, minY: 0, maxY: 16 },
  { id: 'pillar_se', x: 11.5, z: 11.2, radius: 1.05, minY: 0, maxY: 16 },
];

export const CATHEDRAL_GRAPPLE_ANCHORS: readonly GrappleAnchor[] = CATHEDRAL_PILLARS.map(
  (p) => ({
    id: `anchor_${p.id}`,
    x: p.x,
    y: 4.1,
    z: p.z,
    label: 'Pillar Ring',
  }),
);

export const CATHEDRAL_SURFACES: readonly WalkableSurface[] = [
  {
    surfaceId: 'courtyard_floor',
    heightAt: () => 0,
  },
  {
    surfaceId: 'altar_step_1',
    heightAt: (x, z) => {
      if (Math.abs(x) <= ALTAR_DAIS_WIDTH * 0.56 && z >= -10.5 && z <= -8.9) {
        return 0.4;
      }
      return null;
    },
  },
  {
    surfaceId: 'altar_step_2',
    heightAt: (x, z) => {
      if (Math.abs(x) <= ALTAR_DAIS_WIDTH * 0.53 && z >= -11.2 && z <= -9.7) {
        return 0.8;
      }
      return null;
    },
  },
  {
    surfaceId: 'altar_dais',
    heightAt: (x, z) => {
      if (
        Math.abs(x) <= ALTAR_DAIS_WIDTH * 0.5 &&
        z >= ALTAR_DAIS_Z_MIN &&
        z <= ALTAR_DAIS_Z_MAX
      ) {
        return ALTAR_DAIS_HEIGHT;
      }
      return null;
    },
  },
];

export const CATHEDRAL_COURTYARD_ZONE: ZoneDefinition = {
  id: 'cathedral_courtyard',
  name: 'Ruined Cathedral Courtyard',
  subtitle: 'Sanctum of the Ashen Crown',
  arenaRadius: CATHEDRAL_ARENA_RADIUS,
  playerSpawn: { x: 0, y: 0, z: 9.5 },
  bossSpawn: { x: 0, y: 0, z: -4.8 },
  biome: {
    skyTop: '#08111f',
    skyHorizon: '#1d2b44',
    fogColor: '#121a29',
    fogDensity: 0.017,
    moonColor: '#b7d4ff',
    moonIntensity: 2.35,
    ambientColor: '#364d75',
    ambientIntensity: 0.95,
    emberColor: '#ff8a3a',
    hasRain: true,
  },
  surfaces: CATHEDRAL_SURFACES,
  walls: CATHEDRAL_PILLARS,
  grappleAnchors: CATHEDRAL_GRAPPLE_ANCHORS,
  portals: [],
};
