import type { AffinityRank } from '../data/affinity';
import type { ArtifactId } from '../data/healing';
import type { KnightId } from '../data/knights';
import type { WeaponFamily } from '../data/weapons';

export type PlayerActionState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'attack'
  | 'heavy'
  | 'air_attack'
  | 'plunge'
  | 'dodge'
  | 'skill'
  | 'burst'
  | 'intro'
  | 'grapple'
  | 'drink'
  | 'hit'
  | 'ko';

export type BossAttackId =
  | 'sweep_combo'
  | 'verdict_slam'
  | 'charge_lunge'
  | 'censer_whirl'
  | 'meteor_leap'
  | 'echo_crescent';

export type DuelOutcome = 'playing' | 'victory' | 'defeat';

export interface CombatInput {
  moveX: number; // -1..1 camera-relative or world-relative mapped by GameEngine
  moveZ: number; // -1..1
  sprintHeld: boolean;
  attackPressed: boolean;
  heavyPressed: boolean;
  jumpPressed: boolean;
  dodgePressed: boolean;
  skillPressed: boolean;
  burstPressed: boolean;
  grapplePressed: boolean;
  healPressed: boolean;
  swapKnightId: KnightId | null;
}

export interface ShockwaveRing {
  id: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  maxRadius: number;
  speed: number;
  thickness: number;
  maxClearHeight: number;
  damage: number;
  color: string;
  hitPlayer: boolean;
}

export interface FlameWaveProjectile {
  id: number;
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirZ: number;
  speed: number;
  radius: number;
  life: number;
  damage: number;
  hitPlayer: boolean;
}

export interface KnightRuntimeState {
  id: KnightId;
  hp: number;
  maxHp: number;
  ko: boolean;
  weaponId: string;
  skillCooldown: number;
  burstGauge: number; // 0..100
  concertoGauge: number; // 0..100
}

export interface PlayerSnapshot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: number;
  grounded: boolean;
  action: PlayerActionState;
  actionTime: number;
  actionDuration: number;
  comboStep: number;
  invulnerable: boolean;
  outroBuffTimer: number;
  grappleTarget: { x: number; y: number; z: number; isBoss: boolean } | null;
  moveSpeed: number;
  activeWeaponId: string;
  activeWeaponFamily: WeaponFamily;
  activeAttackClip: string | null;
  trailActive: boolean;
  dodgeDirX: number;
  dodgeDirZ: number;
}

export interface BossSnapshot {
  x: number;
  y: number;
  z: number;
  facing: number;
  hp: number;
  maxHp: number;
  posture: number;
  maxPosture: number;
  phase: 1 | 2;
  staggered: boolean;
  staggerTimer: number;
  attackState: 'idle' | 'windup' | 'active' | 'recovery' | 'phase_shift' | 'stagger' | 'dead';
  currentAttack: BossAttackId | null;
  attackTime: number;
  attackDuration: number;
  parryActive: boolean;
  parryProgress: number; // 0..1 converging halo
  telegraphRadius: number;
  telegraphKind: 'none' | 'circle' | 'line' | 'ring';
}

export interface DuelStats {
  elapsedSec: number;
  parries: number;
  perfectDodges: number;
  maxCombo: number;
  comboCount: number;
  glances: number;
  hitsLanded: number;
  plungeHits: number;
  vialsUsed: number;
  affinityXpGained: Record<KnightId, number>;
}

export type SimEvent =
  | { type: 'hit'; damage: number; x: number; y: number; z: number; heavy?: boolean; posture: number }
  | { type: 'glance'; damage: number; x: number; y: number; z: number }
  | { type: 'parry'; x: number; y: number; z: number; healAmount: number }
  | { type: 'perfect_dodge'; x: number; y: number; z: number; healAmount: number }
  | { type: 'stagger'; x: number; y: number; z: number }
  | { type: 'phase2'; x: number; y: number; z: number }
  | { type: 'swap'; from: KnightId; to: KnightId; intro: boolean }
  | { type: 'heal'; amount: number; source: 'vial' | 'artifact'; x: number; y: number; z: number }
  | { type: 'affinity_up'; knightId: KnightId; family: WeaponFamily; rank: AffinityRank; level: number }
  | { type: 'jump'; x: number; y: number; z: number }
  | { type: 'land'; x: number; y: number; z: number; hard: boolean }
  | { type: 'plunge_impact'; x: number; y: number; z: number; damage: number }
  | { type: 'grapple'; fromX: number; fromY: number; fromZ: number; toX: number; toY: number; toZ: number }
  | { type: 'boss_attack'; attack: BossAttackId }
  | { type: 'boss_hit_player'; damage: number; x: number; y: number; z: number }
  | { type: 'shockwave'; ring: ShockwaveRing }
  | { type: 'skill'; knightId: KnightId; x: number; y: number; z: number }
  | { type: 'burst'; knightId: KnightId; x: number; y: number; z: number }
  | { type: 'portal'; portal: { id: string; targetZoneId: string; label: string; spawnPosition: { x: number; y: number; z: number } } }
  | { type: 'player_ko'; knightId: KnightId }
  | { type: 'victory' }
  | { type: 'defeat' };

export interface SimulationSnapshot {
  zoneId: string;
  zoneName: string;
  zoneMode: 'hub' | 'boss';
  nearbyInteractable: { id: string; kind: 'armory' | 'shrine' | 'dummy'; label: string; x: number; y: number; z: number } | null;
  nearbyPortal: { id: string; targetZoneId: string; label: string } | null;
  outcome: DuelOutcome;
  activeKnightId: KnightId;
  equippedArtifact: ArtifactId;
  vialsRemaining: number;
  maxVials: number;
  worldTimeScale: number;
  hitstopTimer: number;
  slowMoTimer: number;
  player: PlayerSnapshot;
  party: Record<KnightId, KnightRuntimeState>;
  boss: BossSnapshot;
  shockwaves: readonly ShockwaveRing[];
  flameWaves: readonly FlameWaveProjectile[];
  stats: DuelStats;
}
