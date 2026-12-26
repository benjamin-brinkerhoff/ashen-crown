import type { ZoneCollisionWorld } from '../../engine/physics/ZoneCollisionWorld';
import {
  addAffinityXp,
  getAffinityDamageMultiplier,
  getAffinityMissChance,
  type AffinityMap,
} from '../data/affinity';
import {
  getDodgeHealAmount,
  getMaxVials,
  getOffFieldRegenPerSec,
  getParryHealAmount,
  getVialHealAmount,
  type ArtifactId,
} from '../data/healing';
import { KNIGHT_ROSTER, getKnightById, type KnightId } from '../data/knights';
import { getWeaponById, type AttackSpec, type WeaponFamily } from '../data/weapons';
import { VaelorController } from '../enemies/VaelorController';
import type { SaveState } from '../storage/saveStore';
import type { ZoneDefinition } from '../world/ZoneDefinition';
import type {
  CombatInput,
  DuelOutcome,
  DuelStats,
  FlameWaveProjectile,
  KnightRuntimeState,
  PlayerActionState,
  ShockwaveRing,
  SimEvent,
  SimulationSnapshot,
} from './types';

export const GRAVITY = 28.0;
export const JUMP_VELOCITY = 11.4;
export const PLUNGE_SPEED = -24.0;
export const INPUT_BUFFER_WINDOW = 0.26;
export const COYOTE_TIME = 0.10;
export const JUMP_BUFFER_WINDOW = 0.12;
export const PERFECT_DODGE_IFRAMES = 0.22;
export const SLOW_MO_DURATION = 0.65;
export const SLOW_MO_SCALE = 0.22;

export function createEmptyCombatInput(): CombatInput {
  return {
    moveX: 0,
    moveZ: 0,
    sprintHeld: false,
    attackPressed: false,
    heavyPressed: false,
    jumpPressed: false,
    dodgePressed: false,
    skillPressed: false,
    burstPressed: false,
    grapplePressed: false,
    healPressed: false,
    swapKnightId: null,
  };
}

export class CombatSimulation {
  private readonly boss: VaelorController;
  private outcome: DuelOutcome = 'playing';
  private activeKnightId: KnightId = 'alden';
  private equippedArtifact: ArtifactId;
  private vialsRemaining: number;
  private affinities: Record<KnightId, AffinityMap>;
  private party: Record<KnightId, KnightRuntimeState>;

  private px = 0;
  private py = 0;
  private pz = 9.5;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private facing = Math.PI;
  private grounded = true;
  private action: PlayerActionState = 'idle';
  private actionTime = 0;
  private actionDuration = 0;
  private comboStep = 0;
  private comboResetTimer = 0;
  private currentAttackSpec: AttackSpec | null = null;
  private attackHitApplied = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private bufferedAction: 'attack' | 'heavy' | 'dodge' | 'skill' | 'burst' | 'grapple' | 'heal' | null = null;
  private bufferedTimer = 0;
  private dodgeTimer = 0;
  private dodgeCooldown = 0;
  private dodgeDirX = 0;
  private dodgeDirZ = -1;
  private invulnTimer = 0;
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private outroBuffTimer = 0;
  private grappleTarget: { x: number; y: number; z: number; isBoss: boolean } | null = null;
  private drinkApplied = false;
  private airAttacksUsed = 0;
  private portalCooldown = 1.2;
  private nearbyInteractable: SimulationSnapshot['nearbyInteractable'] = null;
  private nearbyPortal: SimulationSnapshot['nearbyPortal'] = null;
  private dodgeCounterTimer = 0;
  private shockwaves: ShockwaveRing[] = [];
  private flameWaves: FlameWaveProjectile[] = [];
  private stats: DuelStats;
  private testRingSeq = 500;

  constructor(
    private world: ZoneCollisionWorld,
    private zone: ZoneDefinition,
    saveState: SaveState,
    private readonly rng: () => number = Math.random,
  ) {
    this.equippedArtifact = saveState.equippedArtifact;
    this.vialsRemaining = getMaxVials(this.equippedArtifact);
    this.affinities = {
      alden: structuredClone(saveState.affinities.alden),
      vesper: structuredClone(saveState.affinities.vesper),
      isolde: structuredClone(saveState.affinities.isolde),
    };
    this.party = this.buildParty(saveState.loadout);
    this.boss = new VaelorController(zone.bossSpawn.x, zone.bossSpawn.z);
    this.stats = this.createFreshStats();
    this.resetDuel();
  }

  private buildParty(loadout: Record<KnightId, string>): Record<KnightId, KnightRuntimeState> {
    const result = {} as Record<KnightId, KnightRuntimeState>;
    for (const k of KNIGHT_ROSTER) {
      result[k.id] = {
        id: k.id,
        hp: k.maxHp,
        maxHp: k.maxHp,
        ko: false,
        weaponId: getWeaponById(loadout[k.id]).id,
        skillCooldown: 0,
        burstGauge: 25,
        concertoGauge: 50,
      };
    }
    return result;
  }

  private createFreshStats(): DuelStats {
    return {
      elapsedSec: 0,
      parries: 0,
      perfectDodges: 0,
      maxCombo: 0,
      comboCount: 0,
      glances: 0,
      hitsLanded: 0,
      plungeHits: 0,
      vialsUsed: 0,
      affinityXpGained: { alden: 0, vesper: 0, isolde: 0 },
    };
  }

  resetDuel(): void {
    this.outcome = 'playing';
    this.activeKnightId = 'alden';
    this.vialsRemaining = getMaxVials(this.equippedArtifact);
    for (const k of KNIGHT_ROSTER) {
      const state = this.party[k.id];
      state.hp = k.maxHp;
      state.maxHp = k.maxHp;
      state.ko = false;
      state.skillCooldown = 0;
      state.burstGauge = 30;
      state.concertoGauge = 50;
    }
    this.px = this.zone.playerSpawn.x;
    this.py = this.zone.playerSpawn.y;
    this.pz = this.zone.playerSpawn.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facing = Math.atan2(this.zone.bossSpawn.x - this.px, this.zone.bossSpawn.z - this.pz);
    this.grounded = true;
    this.action = 'idle';
    this.actionTime = 0;
    this.actionDuration = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.currentAttackSpec = null;
    this.attackHitApplied = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.bufferedAction = null;
    this.bufferedTimer = 0;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.invulnTimer = 0;
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.outroBuffTimer = 0;
    this.grappleTarget = null;
    this.drinkApplied = false;
    this.airAttacksUsed = 0;
    this.portalCooldown = 1.2;
    this.nearbyInteractable = null;
    this.nearbyPortal = null;
    this.dodgeCounterTimer = 0;
    this.shockwaves = [];
    this.flameWaves = [];
    this.boss.reset(this.zone.bossSpawn.x, this.zone.bossSpawn.z);
    this.stats = this.createFreshStats();
  }

  transitionToZone(
    world: ZoneCollisionWorld,
    zone: ZoneDefinition,
    spawnPos?: { x: number; y: number; z: number },
  ): void {
    this.world = world;
    this.zone = zone;
    this.outcome = 'playing';
    const sp = spawnPos ?? zone.playerSpawn;
    this.px = sp.x;
    this.py = sp.y;
    this.pz = sp.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.grounded = true;
    this.action = 'idle';
    this.actionTime = 0;
    this.actionDuration = 0;
    this.currentAttackSpec = null;
    this.attackHitApplied = false;
    this.grappleTarget = null;
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.airAttacksUsed = 0;
    this.portalCooldown = 1.5;
    this.shockwaves = [];
    this.flameWaves = [];
    this.nearbyInteractable = null;
    this.nearbyPortal = null;
    if (zone.zoneMode === 'boss') {
      this.boss.reset(zone.bossSpawn.x, zone.bossSpawn.z);
      this.facing = Math.atan2(zone.bossSpawn.x - this.px, zone.bossSpawn.z - this.pz);
      this.stats = this.createFreshStats();
    } else {
      this.boss.reset(zone.bossSpawn.x, zone.bossSpawn.z);
      this.facing = Math.PI; // Face north toward Cathedral Gate
    }
  }

  interactAtCurrentPoint(): SimEvent[] {
    const events: SimEvent[] = [];
    const target = this.nearbyInteractable;
    if (!target) return events;
    if (target.kind === 'shrine') {
      this.vialsRemaining = getMaxVials(this.equippedArtifact);
      let healedTotal = 0;
      for (const k of KNIGHT_ROSTER) {
        const ks = this.party[k.id];
        const delta = ks.maxHp - ks.hp;
        if (delta > 0) healedTotal += delta;
        ks.hp = ks.maxHp;
        ks.ko = false;
      }
      events.push({
        type: 'heal',
        amount: Math.round(healedTotal || this.party[this.activeKnightId].maxHp * 0.2),
        source: 'artifact',
        x: this.px,
        y: this.py + 1.0,
        z: this.pz,
      });
    }
    return events;
  }

  setLoadout(knightId: KnightId, weaponId: string): void {
    this.party[knightId].weaponId = getWeaponById(weaponId).id;
  }

  setArtifact(artifactId: ArtifactId): void {
    this.equippedArtifact = artifactId;
    // Clamp only — never refill vials mid-duel (resetDuel restores vials)
    this.vialsRemaining = Math.min(this.vialsRemaining, getMaxVials(artifactId));
  }

  setKnightAffinityLevel(knightId: KnightId, family: WeaponFamily, level: number): void {
    this.affinities[knightId][family] = { level, xp: 0 };
  }

  getAffinities(): Record<KnightId, AffinityMap> {
    return this.affinities;
  }

  // Test helpers (pure state positioning for deterministic tests)
  positionPlayerNearBoss(distance: number): void {
    this.px = this.boss.x;
    this.pz = this.boss.z + distance;
    this.py = this.boss.y;
    this.vy = 0;
    this.grounded = true;
    this.facing = Math.PI;
  }

  forceBossParryWindow(): void {
    this.boss.forceParryWindow();
  }

  forceBossActiveStrike(): void {
    this.boss.forceActiveStrike();
  }

  placePlayerAt(x: number, y: number, z: number): void {
    this.px = x;
    this.py = y;
    this.pz = z;
    this.vy = 0;
    this.grounded = true;
  }

  setPlayerFacing(facing: number): void {
    this.facing = facing;
  }

  forceBossHp(hp: number): void {
    this.boss.hp = Math.max(1, Math.min(this.boss.maxHp, hp));
  }

  damageKnight(knightId: KnightId, amount: number): void {
    const k = this.party[knightId];
    k.hp = Math.max(0, k.hp - amount);
    if (k.hp === 0) k.ko = true;
  }

  spawnShockwaveForTest(opts: { radius: number; y?: number; maxClearHeight: number; speed: number; damage: number }): void {
    this.shockwaves.push({
      id: this.testRingSeq++,
      x: this.boss.x,
      y: opts.y ?? this.boss.y,
      z: this.boss.z,
      radius: opts.radius,
      maxRadius: 20,
      speed: opts.speed,
      thickness: 1.0,
      maxClearHeight: opts.maxClearHeight,
      damage: opts.damage,
      color: '#ff4938',
      hitPlayer: false,
    });
  }

  applyDamageToActiveKnight(amount: number): SimEvent[] {
    const events: SimEvent[] = [];
    if (this.outcome !== 'playing' || amount <= 0) return events;
    const active = this.party[this.activeKnightId];
    active.hp = Math.max(0, active.hp - amount);
    this.stats.comboCount = 0;
    events.push({ type: 'boss_hit_player', damage: amount, x: this.px, y: this.py, z: this.pz });

    if (active.hp <= 0) {
      active.ko = true;
      events.push({ type: 'player_ko', knightId: active.id });
      const survivorId = this.findSurvivingKnight(active.id);
      if (survivorId) {
        // Clean mid-air / mid-attack auto-swap recovery
        this.activeKnightId = survivorId;
        this.action = 'idle';
        this.actionTime = 0;
        this.actionDuration = 0;
        this.currentAttackSpec = null;
        this.hitstopTimer = 0;
        this.bufferedAction = null;
        this.jumpBufferTimer = 0;
        this.grappleTarget = null;
        this.attackHitApplied = false;
        this.drinkApplied = false;
        this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
        this.airAttacksUsed = 0;
        this.vy = 0;
        this.invulnTimer = 0.8;
        events.push({ type: 'swap', from: active.id, to: survivorId, intro: false });
      } else {
        this.action = 'ko';
        this.outcome = 'defeat';
        events.push({ type: 'defeat' });
      }
    } else if (this.action !== 'burst' && this.action !== 'skill' && this.action !== 'plunge') {
      this.action = 'hit';
      this.actionTime = 0;
      this.actionDuration = 0.28;
    }
    return events;
  }

  private findSurvivingKnight(exclude: KnightId): KnightId | null {
    for (const k of KNIGHT_ROSTER) {
      if (k.id !== exclude && !this.party[k.id].ko && this.party[k.id].hp > 0) {
        return k.id;
      }
    }
    return null;
  }

  step(dtRaw: number, input: CombatInput): SimEvent[] {
    const dt = Math.min(0.05, Math.max(0, dtRaw));
    const events: SimEvent[] = [];
    if (this.outcome !== 'playing') return events;

    this.stats.elapsedSec += dt;

    // Cooldowns & off-field artifact regen tick in real-time
    for (const k of KNIGHT_ROSTER) {
      const state = this.party[k.id];
      state.skillCooldown = Math.max(0, state.skillCooldown - dt);
      if (k.id !== this.activeKnightId && !state.ko && state.hp > 0 && state.hp < state.maxHp) {
        const regen = getOffFieldRegenPerSec(state.maxHp, this.equippedArtifact) * dt;
        if (regen > 0) {
          state.hp = Math.min(state.maxHp, state.hp + regen);
        }
      }
    }

    this.outroBuffTimer = Math.max(0, this.outroBuffTimer - dt);
    this.dodgeCounterTimer = Math.max(0, this.dodgeCounterTimer - dt);
    this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
    if (this.comboResetTimer === 0) this.comboStep = 0;
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.portalCooldown = Math.max(0, this.portalCooldown - dt);

    // Queue inputs into buffers so button presses feel super responsive
    if (input.jumpPressed) this.jumpBufferTimer = JUMP_BUFFER_WINDOW;
    if (input.attackPressed) this.queueAction('attack');
    else if (input.heavyPressed) this.queueAction('heavy');
    else if (input.dodgePressed) this.queueAction('dodge');
    else if (input.skillPressed) this.queueAction('skill');
    else if (input.burstPressed) this.queueAction('burst');
    else if (input.grapplePressed) this.queueAction('grapple');
    else if (input.healPressed) this.queueAction('heal');

    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return events;
    }

    if (this.bufferedTimer > 0) {
      this.bufferedTimer -= dt;
      if (this.bufferedTimer <= 0) this.bufferedAction = null;
    }
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);

    // Quick swap cancels almost anything immediately
    if (input.swapKnightId && input.swapKnightId !== this.activeKnightId) {
      const target = this.party[input.swapKnightId];
      if (!target.ko && target.hp > 0) {
        const fromId = this.activeKnightId;
        const fromState = this.party[fromId];
        const concertoBurst = fromState.concertoGauge >= 100;
        if (concertoBurst) {
          fromState.concertoGauge = 0;
          this.outroBuffTimer = 6.0;
        }
        // Always perform a snappy WuWa tag-in Intro attack + flash ring at current position!
        this.activeKnightId = target.id;
        this.currentAttackSpec = null;
        this.attackHitApplied = false;
        this.actionTime = 0;
        this.action = 'intro';
        this.actionDuration = 0.50;
        this.invulnTimer = 0.42;
        if (this.zone.zoneMode === 'boss') this.faceBoss();
        events.push({ type: 'swap', from: fromId, to: target.id, intro: true });
      }
    }

    const activeKnight = this.party[this.activeKnightId];
    const knightDef = getKnightById(this.activeKnightId);
    const weapon = getWeaponById(activeKnight.weaponId);

    // Coyote time tracking
    if (this.grounded) this.coyoteTimer = COYOTE_TIME;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    // Immediate dodge / jump / action transitions
    const canCancel = this.canCancelCurrentAction();

    if (this.bufferedAction === 'dodge' && this.dodgeCooldown <= 0 && (this.action !== 'dodge' || this.actionTime > 0.22)) {
      this.consumeBufferedAction();
      this.startDodge(input, events);
    } else if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && (canCancel || this.action === 'idle' || this.action === 'run')) {
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.grounded = false;
      this.vy = JUMP_VELOCITY;
      this.action = 'jump';
      this.actionTime = 0;
      this.actionDuration = 0.35;
      this.currentAttackSpec = null;
      events.push({ type: 'jump', x: this.px, y: this.py, z: this.pz });
    } else if (this.bufferedAction && (this.action === 'idle' || this.action === 'run' || this.action === 'jump' || this.action === 'fall' || canCancel)) {
      const act = this.bufferedAction;
      if (act === 'attack') {
        if (!this.grounded && this.airAttacksUsed >= 1) {
          this.consumeBufferedAction();
        } else {
          this.consumeBufferedAction();
          this.faceBossIfClose(11);
          if (!this.grounded) {
            this.airAttacksUsed += 1;
            this.action = 'air_attack';
            this.currentAttackSpec = weapon.airLight;
            this.actionDuration = weapon.airLight.duration;
            this.vy = Math.max(this.vy, 2.2);
          } else {
          this.action = 'attack';
          const stepIndex = this.comboStep % weapon.lightCombo.length;
          this.currentAttackSpec = weapon.lightCombo[stepIndex];
          this.comboStep = stepIndex + 1;
          this.comboResetTimer = 1.15;
          this.actionDuration = this.currentAttackSpec.duration / weapon.swingSpeedScalar;
        }
          this.actionTime = 0;
          this.attackHitApplied = false;
        }
      } else if (act === 'heavy') {
        this.consumeBufferedAction();
        this.faceBossIfClose(12);
        if (!this.grounded) {
          this.action = 'plunge';
          this.currentAttackSpec = weapon.plunge;
          this.actionDuration = 2.0;
          this.vy = PLUNGE_SPEED;
          this.attackHitApplied = false;
        } else {
          this.action = 'heavy';
          this.currentAttackSpec = weapon.heavy;
          this.actionDuration = weapon.heavy.duration / weapon.swingSpeedScalar;
          this.attackHitApplied = false;
        }
        this.actionTime = 0;
      } else if (act === 'skill' && activeKnight.skillCooldown <= 0) {
        this.consumeBufferedAction();
        activeKnight.skillCooldown = knightDef.skillCooldown;
        this.action = 'skill';
        this.actionTime = 0;
        this.actionDuration = 0.56;
        this.invulnTimer = 0.32;
        this.currentAttackSpec = null;
        this.attackHitApplied = false;
        if (this.zone.zoneMode === 'boss') this.faceBoss();
        events.push({ type: 'skill', knightId: activeKnight.id, x: this.px, y: this.py, z: this.pz });
      } else if (act === 'burst' && activeKnight.burstGauge >= 100) {
        this.consumeBufferedAction();
        activeKnight.burstGauge = 0;
        this.action = 'burst';
        this.actionTime = 0;
        this.actionDuration = 1.15;
        this.invulnTimer = 1.25;
        this.currentAttackSpec = null;
        this.attackHitApplied = false;
        if (this.zone.zoneMode === 'boss') this.faceBoss();
        events.push({ type: 'burst', knightId: activeKnight.id, x: this.px, y: this.py, z: this.pz });
      } else if (act === 'grapple') {
        this.consumeBufferedAction();
        this.startGrapple(events);
      } else if (act === 'heal' && this.vialsRemaining > 0 && activeKnight.hp < activeKnight.maxHp) {
        this.consumeBufferedAction();
        this.action = 'drink';
        this.actionTime = 0;
        this.actionDuration = 0.42;
        this.drinkApplied = false;
        this.currentAttackSpec = null;
      }
    }

    // Step player action physics
    this.updatePlayerState(dt, input, knightDef, weapon, events);

    // Resolve player offensive hits (attacks, heavy, skill, burst, intro)
    this.resolvePlayerAttacks(activeKnight, weapon, events);

    // Step boss AI only in boss zones (peaceful hub keeps player safe)
    const worldDt = dt * this.getWorldTimeScale();
    if (this.zone.zoneMode === 'boss') {
      const bossOut = this.boss.update(worldDt, this.px, this.pz, (x, y, z) =>
        this.world.clampToArena(x, y, z, 1.35),
      );
      if (this.boss.currentAttack !== 'meteor_leap') {
        const bg = this.world.sampleGround(this.boss.x, this.boss.y, this.boss.z, 1.4);
        this.boss.y = bg.y;
      }
      events.push(...bossOut.events);
      this.shockwaves.push(...bossOut.shockwaves);
      this.flameWaves.push(...bossOut.flameWaves);
    }

    // Track nearest hub interactable (Forge Armory / Shrine / Dummy)
    this.nearbyInteractable = null;
    if (this.zone.interactables) {
      let bestDist = Infinity;
      for (const item of this.zone.interactables) {
        const d = Math.hypot(this.px - item.x, this.pz - item.z);
        if (d <= item.radius && d < bestDist) {
          bestDist = d;
          this.nearbyInteractable = {
            id: item.id,
            kind: item.kind,
            label: item.label,
            x: item.x,
            y: item.y,
            z: item.z,
          };
        }
      }
    }

    // Check zone portals
    this.nearbyPortal = null;
    for (const portal of this.zone.portals) {
      const d = Math.hypot(this.px - portal.position.x, this.pz - portal.position.z);
      if (d <= portal.radius + 2.2) {
        this.nearbyPortal = { id: portal.id, targetZoneId: portal.targetZoneId, label: portal.label };
      }
      if (d <= portal.radius && this.portalCooldown <= 0) {
        this.portalCooldown = 1.5;
        events.push({
          type: 'portal',
          portal: {
            id: portal.id,
            targetZoneId: portal.targetZoneId,
            label: portal.label,
            spawnPosition: { ...portal.spawnPosition },
          },
        });
        break;
      }
    }

    // Boss melee strike hit check
    if (this.zone.zoneMode === 'boss' && this.boss.attackState === 'active' && !this.boss.hitThisSwing) {
      const distToBoss = Math.hypot(this.px - this.boss.x, this.pz - this.boss.z);
      if (distToBoss <= this.boss.activeStrikeRange && this.py < 2.2) {
        if (this.invulnTimer <= 0) {
          this.boss.hitThisSwing = true;
          events.push(...this.applyDamageToActiveKnight(this.boss.activeStrikeDamage));
        }
      }
    }

    // Update shockwaves (jumpable floor rings!)
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const ring = this.shockwaves[i];
      ring.radius += ring.speed * worldDt;
      const dist = Math.hypot(this.px - ring.x, this.pz - ring.z);
      const insideBand = Math.abs(dist - ring.radius) <= ring.thickness * 0.7;
      if (!ring.hitPlayer && insideBand) {
        if (this.py >= ring.y + ring.maxClearHeight) {
          // Cleared cleanly by jumping!
        } else if (this.invulnTimer <= 0) {
          ring.hitPlayer = true;
          events.push(...this.applyDamageToActiveKnight(ring.damage));
        }
      }
      if (ring.radius >= ring.maxRadius) {
        this.shockwaves.splice(i, 1);
      }
    }

    // Update ranged flame wave projectiles
    for (let i = this.flameWaves.length - 1; i >= 0; i--) {
      const wave = this.flameWaves[i];
      wave.x += wave.dirX * wave.speed * worldDt;
      wave.z += wave.dirZ * wave.speed * worldDt;
      wave.life -= worldDt;
      const dist = Math.hypot(this.px - wave.x, this.pz - wave.z);
      if (!wave.hitPlayer && dist <= wave.radius && this.py < 1.8 && this.invulnTimer <= 0) {
        wave.hitPlayer = true;
        events.push(...this.applyDamageToActiveKnight(wave.damage));
      }
      if (wave.life <= 0) {
        this.flameWaves.splice(i, 1);
      }
    }

    // Victory affinity reward
    if (this.zone.zoneMode === 'boss' && this.boss.hp <= 0 && this.outcome === 'playing') {
      this.outcome = 'victory';
      events.push(...this.grantAffinityXp(activeKnight.id, weapon.family, 95));
      events.push({ type: 'victory' });
    }

    return events;
  }

  private queueAction(act: NonNullable<typeof this.bufferedAction>): void {
    this.bufferedAction = act;
    this.bufferedTimer = INPUT_BUFFER_WINDOW;
  }

  private consumeBufferedAction(): void {
    this.bufferedAction = null;
    this.bufferedTimer = 0;
  }

  private canCancelCurrentAction(): boolean {
    if (this.action === 'attack' || this.action === 'heavy' || this.action === 'air_attack') {
      return this.currentAttackSpec !== null && this.actionTime >= this.currentAttackSpec.cancelAt;
    }
    if (this.action === 'dodge') return this.actionTime >= 0.24;
    if (this.action === 'hit') return this.actionTime >= 0.16;
    return false;
  }

  private startDodge(input: CombatInput, events: SimEvent[]): void {
    const mag = Math.hypot(input.moveX, input.moveZ);
    if (mag > 0.1) {
      this.dodgeDirX = input.moveX / mag;
      this.dodgeDirZ = input.moveZ / mag;
    } else {
      this.dodgeDirX = Math.sin(this.facing);
      this.dodgeDirZ = Math.cos(this.facing);
    }
    this.facing = Math.atan2(this.dodgeDirX, this.dodgeDirZ);
    this.action = 'dodge';
    this.actionTime = 0;
    this.actionDuration = 0.34;
    this.dodgeTimer = 0.26;
    this.dodgeCooldown = 0.36;
    this.invulnTimer = PERFECT_DODGE_IFRAMES;
    this.currentAttackSpec = null;

    // Check Perfect Dodge against active boss hitbox, nearby shockwave, or flame wave
    const distToBoss = Math.hypot(this.px - this.boss.x, this.pz - this.boss.z);
    const bossThreat =
      this.boss.attackState === 'active' &&
      !this.boss.hitThisSwing &&
      distToBoss <= this.boss.activeStrikeRange + 1.0 &&
      this.py < 2.2;
    const ringThreat = this.shockwaves.some((r) => {
      const d = Math.hypot(this.px - r.x, this.pz - r.z);
      return !r.hitPlayer && Math.abs(d - r.radius) <= r.thickness + 1.2 && this.py < r.maxClearHeight + 0.3;
    });
    const waveThreat = this.flameWaves.some(
      (w) => !w.hitPlayer && Math.hypot(this.px - w.x, this.pz - w.z) <= w.radius + 1.2,
    );

    if (bossThreat || ringThreat || waveThreat) {
      this.slowMoTimer = SLOW_MO_DURATION;
      this.dodgeCounterTimer = 1.4;
      this.stats.perfectDodges += 1;
      const active = this.party[this.activeKnightId];
      active.concertoGauge = Math.min(100, active.concertoGauge + 28);
      active.burstGauge = Math.min(100, active.burstGauge + 18);
      const healAmount = getDodgeHealAmount(active.maxHp, this.equippedArtifact);
      if (healAmount > 0) {
        active.hp = Math.min(active.maxHp, active.hp + healAmount);
      }
      events.push({ type: 'perfect_dodge', x: this.px, y: this.py + 1.0, z: this.pz, healAmount });
    }
  }

  private startGrapple(events: SimEvent[]): void {
    const bossDist = Math.hypot(this.boss.x - this.px, this.boss.z - this.pz);
    let chosen: { x: number; y: number; z: number; isBoss: boolean } | null = null;
    if (this.zone.zoneMode === 'boss' && bossDist > 5.5 && bossDist < 22) {
      chosen = { x: this.boss.x, y: this.boss.y + 1.6, z: this.boss.z, isBoss: true };
    } else {
      let bestDist = Infinity;
      for (const anchor of this.zone.grappleAnchors) {
        const d = Math.hypot(anchor.x - this.px, anchor.z - this.pz);
        if (d > 4.0 && d < bestDist) {
          bestDist = d;
          chosen = { x: anchor.x, y: anchor.y * 0.55, z: anchor.z, isBoss: false };
        }
      }
    }
    if (!chosen) return;
    this.grappleTarget = chosen;
    this.action = 'grapple';
    this.actionTime = 0;
    this.actionDuration = 0.34;
    this.grounded = false;
    this.invulnTimer = 0.25;
    this.facing = Math.atan2(chosen.x - this.px, chosen.z - this.pz);
    events.push({
      type: 'grapple',
      fromX: this.px,
      fromY: this.py + 1.2,
      fromZ: this.pz,
      toX: chosen.x,
      toY: chosen.y,
      toZ: chosen.z,
    });
  }

  private updatePlayerState(
    dt: number,
    input: CombatInput,
    knightDef: ReturnType<typeof getKnightById>,
    weapon: ReturnType<typeof getWeaponById>,
    events: SimEvent[],
  ): void {
    this.actionTime += dt;
    const moveMag = Math.min(1, Math.hypot(input.moveX, input.moveZ));
    const moveDirX = moveMag > 0.05 ? input.moveX / Math.hypot(input.moveX, input.moveZ) : 0;
    const moveDirZ = moveMag > 0.05 ? input.moveZ / Math.hypot(input.moveX, input.moveZ) : 0;

    if (this.action === 'drink' && !this.drinkApplied && this.actionTime >= 0.14) {
      this.drinkApplied = true;
      if (this.vialsRemaining > 0) {
        this.vialsRemaining -= 1;
        this.stats.vialsUsed += 1;
        const active = this.party[this.activeKnightId];
        const heal = getVialHealAmount(active.maxHp, this.equippedArtifact);
        active.hp = Math.min(active.maxHp, active.hp + heal);
        events.push({ type: 'heal', amount: heal, source: 'vial', x: this.px, y: this.py + 1.0, z: this.pz });
      }
    }

    if (this.action === 'dodge') {
      const speed = 17.5 * (1 - Math.min(0.65, this.actionTime / Math.max(0.01, this.actionDuration)));
      this.vx = this.dodgeDirX * speed;
      this.vz = this.dodgeDirZ * speed;
    } else if (this.action === 'grapple' && this.grappleTarget) {
      const dx = this.grappleTarget.x - this.px;
      const dy = this.grappleTarget.y - this.py;
      const dz = this.grappleTarget.z - this.pz;
      const d = Math.hypot(dx, dy, dz);
      const stopDist = this.grappleTarget.isBoss ? 2.6 : 1.6;
      if (d > stopDist) {
        const pull = 28;
        this.vx = (dx / d) * pull;
        this.vy = (dy / d) * pull;
        this.vz = (dz / d) * pull;
      } else {
        this.action = 'fall';
        this.grappleTarget = null;
        this.vy = 2.5;
      }
    } else if (this.action === 'plunge') {
      this.vx = moveDirX * 2.5;
      this.vz = moveDirZ * 2.5;
      this.vy = PLUNGE_SPEED;
    } else if (this.action === 'attack' || this.action === 'heavy' || this.action === 'air_attack') {
      const spec = this.currentAttackSpec;
      let lunge = 0;
      if (spec && this.actionTime >= spec.activeStart - 0.06 && this.actionTime <= spec.activeEnd) {
        const span = Math.max(0.01, spec.activeEnd - (spec.activeStart - 0.06));
        const t = Math.min(1, Math.max(0, (this.actionTime - (spec.activeStart - 0.06)) / span));
        lunge = spec.lungeSpeed * Math.sin(t * Math.PI);
      }
      this.vx = Math.sin(this.facing) * lunge;
      this.vz = Math.cos(this.facing) * lunge;
    } else if (this.action === 'skill' || this.action === 'intro') {
      const speed = this.actionTime < 0.25 ? 16 : 0;
      this.vx = Math.sin(this.facing) * speed;
      this.vz = Math.cos(this.facing) * speed;
    } else if (this.action === 'burst' || this.action === 'drink' || this.action === 'hit') {
      this.vx = 0;
      this.vz = 0;
    } else {
      const targetSpeed = input.sprintHeld ? knightDef.sprintSpeed : knightDef.moveSpeed;
      this.vx = moveDirX * targetSpeed;
      this.vz = moveDirZ * targetSpeed;
      if (moveMag > 0.08) {
        const targetFacing = Math.atan2(moveDirX, moveDirZ);
        const angleDiff = ((targetFacing - this.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        this.facing += angleDiff * Math.min(1, dt * 13.5);
        if (this.grounded) this.action = 'run';
      } else if (this.grounded) {
        this.action = 'idle';
      }
    }

    this.px += this.vx * dt;
    this.pz += this.vz * dt;

    // Vertical gravity (skip while grappling)
    if (this.action !== 'grapple') {
      this.vy -= GRAVITY * dt;
    }
    this.py += this.vy * dt;

    const clamped = this.world.clampToArena(this.px, this.py, this.pz, 0.65);
    this.px = clamped.x;
    this.pz = clamped.z;

    const ground = this.world.sampleGround(this.px, this.py, this.pz, this.grounded ? 0.65 : 0.2);
    if (this.py <= ground.y) {
      const wasAirborne = !this.grounded;
      const wasPlunging = this.action === 'plunge';
      this.py = ground.y;
      if (wasAirborne) {
        events.push({ type: 'land', x: this.px, y: this.py, z: this.pz, hard: wasPlunging || this.vy < -14 });
        if (wasPlunging) {
          const active = this.party[this.activeKnightId];
          this.resolvePlungeImpact(active, weapon, events);
          this.action = 'idle';
          this.actionTime = 0;
          this.currentAttackSpec = null;
        }
      }
      this.vy = 0;
      this.grounded = true;
      this.airAttacksUsed = 0;
      if (this.action === 'jump' || this.action === 'fall') {
        this.action = moveMag > 0.08 ? 'run' : 'idle';
      }
    } else {
      this.grounded = false;
      if ((this.action === 'idle' || this.action === 'run' || this.action === 'jump') && this.vy < -0.5) {
        this.action = 'fall';
      }
    }

    // End timed actions
    if (
      this.action !== 'idle' &&
      this.action !== 'run' &&
      this.action !== 'jump' &&
      this.action !== 'fall' &&
      this.action !== 'plunge' &&
      this.actionTime >= this.actionDuration
    ) {
      this.action = this.grounded ? (moveMag > 0.08 ? 'run' : 'idle') : 'fall';
      this.actionTime = 0;
      this.currentAttackSpec = null;
      this.grappleTarget = null;
    }
  }

  private resolvePlungeImpact(
    activeKnight: KnightRuntimeState,
    weapon: ReturnType<typeof getWeaponById>,
    events: SimEvent[],
  ): void {
    const spec = weapon.plunge;
    const dist = Math.hypot(this.boss.x - this.px, this.boss.z - this.pz);
    let dealt = 0;
    if (dist <= spec.range + 1.4 && this.boss.attackState !== 'dead') {
      const aff = this.affinities[activeKnight.id][weapon.family];
      const dmgMult = getAffinityDamageMultiplier(aff.level) * (this.outroBuffTimer > 0 ? 1.2 : 1.0);
      dealt = Math.round(weapon.baseAttack * spec.damageMultiplier * dmgMult);
      this.stats.plungeHits += 1;
      this.hitstopTimer = spec.hitstop;
      activeKnight.concertoGauge = Math.min(100, activeKnight.concertoGauge + spec.concertoGain);
      activeKnight.burstGauge = Math.min(100, activeKnight.burstGauge + spec.burstGain);
      this.registerComboHit();
      events.push(...this.boss.takeDamage(dealt, spec.postureDamage));
      events.push(...this.grantAffinityXp(activeKnight.id, weapon.family, spec.affinityXp));
    }
    events.push({ type: 'plunge_impact', x: this.px, y: this.py, z: this.pz, damage: dealt });
  }

  private resolvePlayerAttacks(
    activeKnight: KnightRuntimeState,
    weapon: ReturnType<typeof getWeaponById>,
    events: SimEvent[],
  ): void {
    if (this.attackHitApplied || this.boss.attackState === 'dead') return;

    let active = false;
    let range = weapon.reach;
    let baseMult = 1.0;
    let posture = 18;
    let hitstop = 0.035;
    let concertoGain = 12;
    let burstGain = 10;
    let xpGain = 10;
    let isHeavy = false;

    if (
      (this.action === 'attack' || this.action === 'heavy' || this.action === 'air_attack') &&
      this.currentAttackSpec
    ) {
      if (this.actionTime >= this.currentAttackSpec.activeStart && this.actionTime <= this.currentAttackSpec.activeEnd) {
        active = true;
        range = this.currentAttackSpec.range;
        baseMult = this.currentAttackSpec.damageMultiplier;
        posture = this.currentAttackSpec.postureDamage;
        hitstop = this.currentAttackSpec.hitstop;
        concertoGain = this.currentAttackSpec.concertoGain;
        burstGain = this.currentAttackSpec.burstGain;
        xpGain = this.currentAttackSpec.affinityXp;
        isHeavy = this.action === 'heavy';
      }
    } else if (this.action === 'skill' && this.actionTime >= 0.14 && this.actionTime <= 0.36) {
      active = true;
      range = 5.4;
      baseMult = 2.6;
      posture = 50;
      hitstop = 0.06;
      concertoGain = 26;
      burstGain = 24;
      xpGain = 20;
      isHeavy = true;
    } else if (this.action === 'intro' && this.actionTime >= 0.14 && this.actionTime <= 0.38) {
      active = true;
      range = 5.8;
      baseMult = 2.35;
      posture = 55;
      hitstop = 0.07;
      concertoGain = 18;
      burstGain = 18;
      xpGain = 18;
      isHeavy = true;
    } else if (this.action === 'burst' && this.actionTime >= 0.45 && this.actionTime <= 0.72) {
      active = true;
      range = 9.5;
      baseMult = 5.2;
      posture = 95;
      hitstop = 0.14;
      concertoGain = 35;
      burstGain = 0;
      xpGain = 35;
      isHeavy = true;
    }

    if (!active) return;

    if (this.zone.zoneMode === 'hub') {
      const dummy = this.zone.interactables?.find((i) => i.kind === 'dummy');
      if (!dummy) return;
      const ddx = dummy.x - this.px;
      const ddz = dummy.z - this.pz;
      if (Math.hypot(ddx, ddz) > range + 1.1) return;
      if (this.action !== 'burst' && this.action !== 'intro' && this.currentAttackSpec) {
        const ang = Math.atan2(ddx, ddz);
        const diff = Math.abs(((ang - this.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (diff > this.currentAttackSpec.arcRadians * 0.6) return;
      }
      this.attackHitApplied = true;
      const aff = this.affinities[activeKnight.id][weapon.family];
      const missChance = this.action === 'burst' ? 0 : getAffinityMissChance(aff.level);
      if (missChance > 0 && this.rng() < missChance) {
        const chip = Math.round(weapon.baseAttack * baseMult * 0.18);
        this.stats.glances += 1;
        this.hitstopTimer = 0.02;
        events.push({ type: 'glance', damage: chip, x: dummy.x, y: dummy.y + 1.5, z: dummy.z });
        events.push(...this.grantAffinityXp(activeKnight.id, weapon.family, Math.round(xpGain * 0.4)));
        return;
      }
      const dmg = Math.round(weapon.baseAttack * baseMult * getAffinityDamageMultiplier(aff.level));
      this.hitstopTimer = hitstop;
      activeKnight.concertoGauge = Math.min(100, activeKnight.concertoGauge + concertoGain);
      activeKnight.burstGauge = Math.min(100, activeKnight.burstGauge + burstGain);
      this.registerComboHit();
      events.push({ type: 'hit', damage: dmg, x: dummy.x, y: dummy.y + 1.45, z: dummy.z, heavy: isHeavy, posture });
      events.push(...this.grantAffinityXp(activeKnight.id, weapon.family, xpGain));
      return;
    }

    const dx = this.boss.x - this.px;
    const dz = this.boss.z - this.pz;
    const dist = Math.hypot(dx, dz);
    if (dist > range + 1.05) return;
    if (Math.abs(this.py - this.boss.y) > 4.2) return;
    if (this.action !== 'burst' && this.action !== 'intro' && dist > 0.35 && this.currentAttackSpec) {
      const angleToBoss = Math.atan2(dx, dz);
      const angleDiff = Math.abs(((angleToBoss - this.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (angleDiff > this.currentAttackSpec.arcRadians * 0.55) return;
    }

    this.attackHitApplied = true;

    // Review Focus #1: parry-timed swing inside golden parry ring ALWAYS parries (never glances!)
    if (this.boss.parryActive && this.action !== 'burst') {
      this.hitstopTimer = 0.12;
      this.stats.parries += 1;
      activeKnight.concertoGauge = Math.min(100, activeKnight.concertoGauge + 32);
      activeKnight.burstGauge = Math.min(100, activeKnight.burstGauge + 22);
      const healAmount = getParryHealAmount(activeKnight.maxHp, this.equippedArtifact);
      if (healAmount > 0) {
        activeKnight.hp = Math.min(activeKnight.maxHp, activeKnight.hp + healAmount);
      }
      this.registerComboHit();
      events.push(...this.boss.applyParry(85));
      events.push({ type: 'parry', x: (this.px + this.boss.x) * 0.5, y: this.py + 1.5, z: (this.pz + this.boss.z) * 0.5, healAmount });
      events.push(...this.grantAffinityXp(activeKnight.id, weapon.family, 28));
      return;
    }

    const aff = this.affinities[activeKnight.id][weapon.family];
    const missChance = this.action === 'burst' ? 0 : getAffinityMissChance(aff.level);
    if (missChance > 0 && this.rng() < missChance) {
      const chip = Math.round(weapon.baseAttack * baseMult * 0.18);
      this.stats.glances += 1;
      this.hitstopTimer = 0.02;
      events.push(...this.boss.takeDamage(chip, Math.round(posture * 0.2)));
      events.push({ type: 'glance', damage: chip, x: this.boss.x, y: this.boss.y + 1.7, z: this.boss.z });
      // Even a glanced swing teaches a little affinity!
      events.push(...this.grantAffinityXp(activeKnight.id, weapon.family, Math.round(xpGain * 0.4)));
      return;
    }

    const counterBonus = this.dodgeCounterTimer > 0 ? 1.25 : 1.0;
    const outroBonus = this.outroBuffTimer > 0 ? 1.2 : 1.0;
    const dmgMult = getAffinityDamageMultiplier(aff.level) * counterBonus * outroBonus;
    const damage = Math.round(weapon.baseAttack * baseMult * dmgMult);
    this.hitstopTimer = hitstop;
    this.dodgeCounterTimer = 0;
    activeKnight.concertoGauge = Math.min(100, activeKnight.concertoGauge + concertoGain);
    activeKnight.burstGauge = Math.min(100, activeKnight.burstGauge + burstGain);
    this.registerComboHit();
    events.push(...this.boss.takeDamage(damage, posture));
    events.push({
      type: 'hit',
      damage,
      x: this.boss.x,
      y: this.boss.y + 1.8,
      z: this.boss.z,
      heavy: isHeavy,
      posture,
    });
    events.push(...this.grantAffinityXp(activeKnight.id, weapon.family, xpGain));
  }

  private registerComboHit(): void {
    this.stats.hitsLanded += 1;
    this.stats.comboCount += 1;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.stats.comboCount);
  }

  private grantAffinityXp(knightId: KnightId, family: WeaponFamily, xp: number): SimEvent[] {
    const res = addAffinityXp(this.affinities[knightId][family], xp);
    this.affinities[knightId][family] = res.entry;
    this.stats.affinityXpGained[knightId] += xp;
    if (res.rankedUp) {
      return [{ type: 'affinity_up', knightId, family, rank: res.newRank, level: res.entry.level }];
    }
    return [];
  }

  private faceBoss(): void {
    this.facing = Math.atan2(this.boss.x - this.px, this.boss.z - this.pz);
  }

  private faceBossIfClose(maxDist: number): void {
    if (this.zone.zoneMode !== 'boss') return;
    const dx = this.boss.x - this.px;
    const dz = this.boss.z - this.pz;
    const d = Math.hypot(dx, dz);
    if (d <= maxDist) {
      const angleToBoss = Math.atan2(dx, dz);
      const diff = Math.abs(((angleToBoss - this.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if (diff <= Math.PI * 0.6) {
        this.facing = angleToBoss;
      }
    }
  }

  private getWorldTimeScale(): number {
    return this.slowMoTimer > 0 ? SLOW_MO_SCALE : 1.0;
  }

  getSnapshot(): SimulationSnapshot {
    const active = this.party[this.activeKnightId];
    const weapon = getWeaponById(active.weaponId);
    return {
      zoneId: this.zone.id,
      zoneName: this.zone.name,
      zoneMode: this.zone.zoneMode,
      nearbyInteractable: this.nearbyInteractable,
      nearbyPortal: this.nearbyPortal,
      outcome: this.outcome,
      activeKnightId: this.activeKnightId,
      equippedArtifact: this.equippedArtifact,
      vialsRemaining: this.vialsRemaining,
      maxVials: getMaxVials(this.equippedArtifact),
      worldTimeScale: this.getWorldTimeScale(),
      hitstopTimer: this.hitstopTimer,
      slowMoTimer: this.slowMoTimer,
      player: {
        x: this.px,
        y: this.py,
        z: this.pz,
        vx: this.vx,
        vy: this.vy,
        vz: this.vz,
        facing: this.facing,
        grounded: this.grounded,
        action: this.action,
        actionTime: this.actionTime,
        actionDuration: this.actionDuration,
        comboStep: this.comboStep,
        invulnerable: this.invulnTimer > 0,
        outroBuffTimer: this.outroBuffTimer,
        grappleTarget: this.grappleTarget,
        moveSpeed: Math.hypot(this.vx, this.vz),
        activeWeaponId: weapon.id,
        activeWeaponFamily: weapon.family,
        activeAttackClip: this.currentAttackSpec?.animClip ?? null,
        trailActive:
          (this.currentAttackSpec !== null &&
            this.actionTime >= Math.max(0, this.currentAttackSpec.activeStart - 0.03) &&
            this.actionTime <= this.currentAttackSpec.activeEnd + 0.08) ||
          ((this.action === 'skill' || this.action === 'intro') &&
            this.actionTime >= 0.06 &&
            this.actionTime <= 0.42) ||
          (this.action === 'burst' && this.actionTime >= 0.14 && this.actionTime <= 0.9),
        dodgeDirX: this.dodgeDirX,
        dodgeDirZ: this.dodgeDirZ,
      },
      party: {
        alden: { ...this.party.alden },
        vesper: { ...this.party.vesper },
        isolde: { ...this.party.isolde },
      },
      boss: this.boss.getSnapshot(),
      shockwaves: this.shockwaves,
      flameWaves: this.flameWaves,
      stats: {
        ...this.stats,
        affinityXpGained: { ...this.stats.affinityXpGained },
      },
    };
  }
}
