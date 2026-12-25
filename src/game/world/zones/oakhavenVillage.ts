import type {
  WalkableSurface,
  WallBox,
  WallCylinder,
} from '../../../engine/physics/ZoneCollisionWorld';
import type { GrappleAnchor, ZoneDefinition, ZoneInteractable } from '../ZoneDefinition';

export const VILLAGE_RADIUS = 31.5;

export interface CottageSpec {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly rotY: number;
  readonly roofColor: string;
}

export const VILLAGE_COTTAGES: readonly CottageSpec[] = [
  { id: 'cottage_nw', x: -19.5, z: -12.5, width: 7.4, depth: 5.8, height: 4.8, rotY: 0, roofColor: '#3f3533' },
  { id: 'cottage_ne', x: 18.8, z: -12.0, width: 7.8, depth: 6.2, height: 5.2, rotY: 0, roofColor: '#393f4c' },
  { id: 'cottage_e_tavern', x: 20.5, z: 3.5, width: 8.6, depth: 6.8, height: 5.8, rotY: 0, roofColor: '#4c342e' },
  { id: 'cottage_sw', x: -20.5, z: 12.8, width: 7.0, depth: 5.6, height: 4.5, rotY: 0, roofColor: '#3d3944' },
  { id: 'cottage_se', x: 16.5, z: 16.5, width: 7.2, depth: 5.4, height: 4.6, rotY: 0, roofColor: '#433731' },
];

export const VILLAGE_WALL_BOXES: readonly WallBox[] = VILLAGE_COTTAGES.map((c) => ({
  id: `box_${c.id}`,
  x: c.x,
  z: c.z,
  halfW: c.width * 0.5,
  halfD: c.depth * 0.5,
  minY: 0,
  maxY: c.height + 2.5,
}));

export const VILLAGE_WELL_POS = { x: -5.4, z: 2.0 } as const;
export const VILLAGE_FORGE_POS = { x: 11.2, y: 0.45, z: -4.2 } as const;
export const VILLAGE_SHRINE_POS = { x: -4.6, y: 0, z: -8.6 } as const;
export const VILLAGE_DUMMY_POS = { x: 7.5, y: 0, z: 9.2 } as const;
export const VILLAGE_BRIDGE_CENTER = { x: -11.0, z: 0 } as const;

export const VILLAGE_WALLS: readonly WallCylinder[] = [
  { id: 'well_curb', x: VILLAGE_WELL_POS.x, z: VILLAGE_WELL_POS.z, radius: 1.55, minY: 0, maxY: 3.5 },
  { id: 'dummy_post', x: VILLAGE_DUMMY_POS.x, z: VILLAGE_DUMMY_POS.z, radius: 0.55, minY: 0, maxY: 2.4 },
  { id: 'shrine_basin', x: VILLAGE_SHRINE_POS.x, z: VILLAGE_SHRINE_POS.z, radius: 1.25, minY: 0, maxY: 2.2 },
  // Flanking gate pillars
  { id: 'gate_l', x: -4.2, z: -24.5, radius: 1.25, minY: 0, maxY: 11 },
  { id: 'gate_r', x: 4.2, z: -24.5, radius: 1.25, minY: 0, maxY: 11 },
];

export const VILLAGE_GRAPPLE_ANCHORS: readonly GrappleAnchor[] = [
  { id: 'v_arch_l', x: -4.2, y: 4.6, z: -24.5, label: 'Cathedral Gate' },
  { id: 'v_arch_r', x: 4.2, y: 4.6, z: -24.5, label: 'Cathedral Gate' },
  { id: 'v_forge_beam', x: 11.2, y: 3.9, z: -4.2, label: 'Blacksmith Forge' },
  { id: 'v_bridge_post', x: -11.0, y: 3.2, z: 0, label: 'Brook Bridge' },
  { id: 'v_tavern_sign', x: 15.2, y: 4.2, z: 3.5, label: 'Tavern Post' },
];

export const VILLAGE_SURFACES: readonly WalkableSurface[] = [
  {
    surfaceId: 'village_ground',
    heightAt: (x, z) => {
      // Shallow brook channel running N-S around x = -11
      if (Math.abs(x - VILLAGE_BRIDGE_CENTER.x) < 2.9 && Math.abs(z) < 26) {
        return -0.35;
      }
      return 0;
    },
  },
  {
    surfaceId: 'wooden_bridge',
    heightAt: (x, z) => {
      if (Math.abs(x - VILLAGE_BRIDGE_CENTER.x) <= 3.7 && Math.abs(z) <= 2.7) {
        const t = 1 - Math.min(1, Math.abs(x - VILLAGE_BRIDGE_CENTER.x) / 3.7);
        return 0.12 + Math.sin(t * Math.PI * 0.5) * 0.92;
      }
      return null;
    },
  },
  {
    surfaceId: 'forge_deck',
    heightAt: (x, z) => {
      if (Math.abs(x - VILLAGE_FORGE_POS.x) <= 3.6 && Math.abs(z - VILLAGE_FORGE_POS.z) <= 3.1) {
        return VILLAGE_FORGE_POS.y;
      }
      return null;
    },
  },
  {
    surfaceId: 'north_gate_step',
    heightAt: (x, z) => {
      if (Math.abs(x) <= 7.8 && z >= -18.5 && z <= -16.2) {
        return 0.4;
      }
      return null;
    },
  },
  {
    surfaceId: 'north_gate_terrace',
    heightAt: (x, z) => {
      if (Math.abs(x) <= 8.5 && z >= -28.0 && z <= -18.5) {
        return 0.8;
      }
      return null;
    },
  },
];

export const VILLAGE_INTERACTABLES: readonly ZoneInteractable[] = [
  {
    id: 'forge_armory',
    kind: 'armory',
    label: 'Blacksmith Forge — Armory',
    x: VILLAGE_FORGE_POS.x - 1.2,
    y: VILLAGE_FORGE_POS.y,
    z: VILLAGE_FORGE_POS.z,
    radius: 3.4,
  },
  {
    id: 'village_shrine',
    kind: 'shrine',
    label: 'Healing Shrine — Rest & Refill Vials',
    x: VILLAGE_SHRINE_POS.x,
    y: 0,
    z: VILLAGE_SHRINE_POS.z,
    radius: 3.1,
  },
  {
    id: 'training_dummy',
    kind: 'dummy',
    label: 'Training Dummy',
    x: VILLAGE_DUMMY_POS.x,
    y: 0,
    z: VILLAGE_DUMMY_POS.z,
    radius: 2.2,
  },
];

export const OAKHAVEN_VILLAGE_ZONE: ZoneDefinition = {
  id: 'oakhaven_village',
  name: 'Oakhaven Village',
  subtitle: 'Last Lantern Before the Ruined Cathedral',
  zoneMode: 'hub',
  arenaRadius: VILLAGE_RADIUS,
  playerSpawn: { x: 0, y: 0, z: 12.2 },
  bossSpawn: { x: 0, y: 0, z: -999 }, // No boss in hub village
  biome: {
    skyTop: '#162544',
    skyHorizon: '#a86944',
    fogColor: '#3a3442',
    fogDensity: 0.0115,
    moonColor: '#ffd4a3',
    moonIntensity: 2.25,
    ambientColor: '#7688b5',
    ambientIntensity: 0.92,
    emberColor: '#ffd07a',
    hasRain: false,
  },
  surfaces: VILLAGE_SURFACES,
  walls: VILLAGE_WALLS,
  wallBoxes: VILLAGE_WALL_BOXES,
  grappleAnchors: VILLAGE_GRAPPLE_ANCHORS,
  interactables: VILLAGE_INTERACTABLES,
  portals: [
    {
      id: 'north_cathedral_gate',
      targetZoneId: 'cathedral_courtyard',
      label: 'Enter Ruined Cathedral',
      position: { x: 0, y: 0.8, z: -24.5 },
      radius: 3.2,
      spawnPosition: { x: 0, y: 0, z: 14.5 },
    },
  ],
};
