import type {
  Vec3,
  WalkableSurface,
  WallBox,
  WallCylinder,
} from '../../engine/physics/ZoneCollisionWorld';

export interface GrappleAnchor {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly label?: string;
}

export interface ZonePortal {
  readonly id: string;
  readonly targetZoneId: string;
  readonly label: string;
  readonly position: Vec3;
  readonly radius: number;
  readonly spawnPosition: Vec3;
}

export interface ZoneInteractable {
  readonly id: string;
  readonly kind: 'armory' | 'shrine' | 'dummy';
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
}

export interface BiomeProfile {
  readonly skyTop: string;
  readonly skyHorizon: string;
  readonly fogColor: string;
  readonly fogDensity: number;
  readonly moonColor: string;
  readonly moonIntensity: number;
  readonly ambientColor: string;
  readonly ambientIntensity: number;
  readonly emberColor: string;
  readonly hasRain: boolean;
}

export interface ZoneDefinition {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly zoneMode: 'hub' | 'boss';
  readonly arenaRadius: number;
  readonly playerSpawn: Vec3;
  readonly bossSpawn: Vec3;
  readonly biome: BiomeProfile;
  readonly surfaces: readonly WalkableSurface[];
  readonly walls: readonly WallCylinder[];
  readonly wallBoxes?: readonly WallBox[];
  readonly grappleAnchors: readonly GrappleAnchor[];
  readonly portals: readonly ZonePortal[];
  readonly interactables?: readonly ZoneInteractable[];
  readonly onDispose?: () => void;
}
