import type { BossAttackId, BossSnapshot, FlameWaveProjectile, ShockwaveRing, SimEvent } from '../combat/types';

interface AttackTiming {
  windup: number;
  activeEnd: number;
  duration: number;
  parryStart: number;
  parryEnd: number;
  range: number;
  damage: number;
  moveSpeed: number;
  telegraphKind: 'none' | 'circle' | 'line' | 'ring';
}

const ATTACK_TIMINGS: Record<BossAttackId, AttackTiming> = {
  sweep_combo: {
    windup: 0.78,
    activeEnd: 1.02,
    duration: 1.55,
    parryStart: 0.34,
    parryEnd: 0.80,
    range: 4.8,
    damage: 145,
    moveSpeed: 3.4,
    telegraphKind: 'circle',
  },
  verdict_slam: {
    windup: 0.92,
    activeEnd: 1.15,
    duration: 1.85,
    parryStart: 0.45,
    parryEnd: 0.92,
    range: 5.0,
    damage: 195,
    moveSpeed: 2.2,
    telegraphKind: 'line',
  },
  charge_lunge: {
    windup: 0.65,
    activeEnd: 1.05,
    duration: 1.55,
    parryStart: 0.32,
    parryEnd: 0.85,
    range: 4.0,
    damage: 170,
    moveSpeed: 13.5,
    telegraphKind: 'line',
  },
  censer_whirl: {
    windup: 0.85,
    activeEnd: 1.65,
    duration: 2.15,
    parryStart: -1,
    parryEnd: -1,
    range: 5.6,
    damage: 130,
    moveSpeed: 2.6,
    telegraphKind: 'circle',
  },
  meteor_leap: {
    windup: 0.95,
    activeEnd: 1.18,
    duration: 2.0,
    parryStart: -1,
    parryEnd: -1,
    range: 5.2,
    damage: 215,
    moveSpeed: 0,
    telegraphKind: 'ring',
  },
  echo_crescent: {
    windup: 0.72,
    activeEnd: 0.95,
    duration: 1.48,
    parryStart: 0.35,
    parryEnd: 0.72,
    range: 3.8,
    damage: 135,
    moveSpeed: 0,
    telegraphKind: 'line',
  },
};

export class VaelorController {
  public x: number;
  public y = 0;
  public z: number;
  public facing = 0;
  public readonly maxHp = 6800;
  public hp = 6800;
  public readonly maxPosture = 320;
  public posture = 0;
  public phase: 1 | 2 = 1;
  public staggered = false;
  public staggerTimer = 0;
  public attackState: BossSnapshot['attackState'] = 'idle';
  public currentAttack: BossAttackId | null = null;
  public attackTime = 0;
  public attackDuration = 0;
  public idleCooldown = 1.25;
  public hitThisSwing = false;
  public shockwaveEmitted = false;
  private attackIndex = 0;
  private phaseShiftTimer = 0;
  private leapStartX = 0;
  private leapStartZ = 0;
  private leapTargetX = 0;
  private leapTargetZ = 0;
  private nextProjectileId = 1;

  constructor(spawnX: number, spawnZ: number) {
    this.x = spawnX;
    this.z = spawnZ;
  }

  get damageTakenMultiplier(): number {
    return this.staggered ? 1.5 : 1.0;
  }

  get parryActive(): boolean {
    if (!this.currentAttack || (this.attackState !== 'windup' && this.attackState !== 'active')) {
      return false;
    }
    const timing = ATTACK_TIMINGS[this.currentAttack];
    return timing.parryEnd > 0 && this.attackTime >= timing.parryStart && this.attackTime <= timing.parryEnd;
  }

  get parryProgress(): number {
    if (!this.currentAttack || !this.parryActive) return 0;
    const timing = ATTACK_TIMINGS[this.currentAttack];
    return Math.max(0, Math.min(1, (this.attackTime - timing.parryStart) / (timing.parryEnd - timing.parryStart)));
  }

  get activeStrikeDamage(): number {
    if (this.attackState !== 'active' || !this.currentAttack) return 0;
    const base = ATTACK_TIMINGS[this.currentAttack].damage;
    return this.phase === 2 ? Math.round(base * 1.15) : base;
  }

  get activeStrikeRange(): number {
    if (!this.currentAttack) return 0;
    return ATTACK_TIMINGS[this.currentAttack].range;
  }

  reset(spawnX: number, spawnZ: number): void {
    this.x = spawnX;
    this.y = 0;
    this.z = spawnZ;
    this.facing = 0;
    this.hp = this.maxHp;
    this.posture = 0;
    this.phase = 1;
    this.staggered = false;
    this.staggerTimer = 0;
    this.attackState = 'idle';
    this.currentAttack = null;
    this.attackTime = 0;
    this.attackDuration = 0;
    this.idleCooldown = 1.25;
    this.hitThisSwing = false;
    this.shockwaveEmitted = false;
    this.attackIndex = 0;
    this.phaseShiftTimer = 0;
  }

  forceAttack(attack: BossAttackId, timeOffset = 0): void {
    const timing = ATTACK_TIMINGS[attack];
    this.currentAttack = attack;
    this.attackState = 'windup';
    this.attackTime = timeOffset;
    this.attackDuration = timing.duration;
    this.hitThisSwing = false;
    this.shockwaveEmitted = false;
    this.staggered = false;
  }

  forceParryWindow(): void {
    this.forceAttack('sweep_combo', 0.52);
  }

  forceActiveStrike(): void {
    const timing = ATTACK_TIMINGS.sweep_combo;
    this.currentAttack = 'sweep_combo';
    this.attackState = 'active';
    this.attackTime = timing.windup + 0.05;
    this.attackDuration = timing.duration;
    this.hitThisSwing = false;
    this.shockwaveEmitted = false;
    this.staggered = false;
  }

  takeDamage(rawDamage: number, postureDamage: number): SimEvent[] {
    const events: SimEvent[] = [];
    if (this.attackState === 'dead') return events;

    const finalDamage = Math.max(0, rawDamage * this.damageTakenMultiplier);
    this.hp = Math.max(0, this.hp - finalDamage);

    if (this.phase === 1 && this.hp > 0 && this.hp <= this.maxHp * 0.55) {
      this.phase = 2;
      this.attackState = 'phase_shift';
      this.phaseShiftTimer = 1.35;
      this.currentAttack = null;
      this.staggered = false;
      this.y = 0;
      events.push({ type: 'phase2', x: this.x, y: this.y, z: this.z });
    }

    if (!this.staggered && this.attackState !== 'phase_shift' && this.hp > 0) {
      this.posture = Math.min(this.maxPosture, this.posture + postureDamage);
      if (this.posture >= this.maxPosture) {
        this.staggered = true;
        this.staggerTimer = 4.5;
        this.attackState = 'stagger';
        this.currentAttack = null;
        this.y = 0;
        events.push({ type: 'stagger', x: this.x, y: this.y, z: this.z });
      }
    }

    if (this.hp <= 0) {
      this.attackState = 'dead';
      this.currentAttack = null;
      this.staggered = false;
      this.y = 0;
      events.push({ type: 'victory' });
    }

    return events;
  }

  applyParry(postureChunk: number): SimEvent[] {
    const events: SimEvent[] = [];
    this.currentAttack = null;
    this.attackState = 'idle';
    this.idleCooldown = 0.85;
    this.hitThisSwing = true;
    this.shockwaveEmitted = true;
    this.posture = Math.min(this.maxPosture, this.posture + postureChunk);
    if (this.posture >= this.maxPosture && this.hp > 0) {
      this.staggered = true;
      this.staggerTimer = 4.5;
      this.attackState = 'stagger';
      events.push({ type: 'stagger', x: this.x, y: this.y, z: this.z });
    }
    return events;
  }

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    clampFn: (x: number, y: number, z: number) => { x: number; z: number },
  ): { events: SimEvent[]; shockwaves: ShockwaveRing[]; flameWaves: FlameWaveProjectile[] } {
    const events: SimEvent[] = [];
    const shockwaves: ShockwaveRing[] = [];
    const flameWaves: FlameWaveProjectile[] = [];
    if (this.attackState === 'dead') {
      return { events, shockwaves, flameWaves };
    }

    const dx = playerX - this.x;
    const dz = playerZ - this.z;
    const dist = Math.hypot(dx, dz);
    const angleToPlayer = Math.atan2(dx, dz);

    if (this.attackState === 'stagger') {
      this.staggerTimer -= dt;
      if (this.staggerTimer <= 0) {
        this.staggered = false;
        this.posture = 0;
        this.attackState = 'idle';
        this.idleCooldown = 0.65;
      }
      return { events, shockwaves, flameWaves };
    }

    if (this.attackState === 'phase_shift') {
      this.phaseShiftTimer -= dt;
      if (this.phaseShiftTimer <= 0) {
        this.attackState = 'idle';
        this.idleCooldown = 0.45;
        shockwaves.push({
          id: this.nextProjectileId++,
          x: this.x,
          y: this.y,
          z: this.z,
          radius: 1.0,
          maxRadius: 21,
          speed: 12.5,
          thickness: 1.05,
          maxClearHeight: 0.9,
          damage: 140,
          color: '#ff7a2e',
          hitPlayer: false,
        });
      }
      return { events, shockwaves, flameWaves };
    }

    if (this.attackState === 'idle' || !this.currentAttack) {
      // Smoothly turn and stalk toward player
      this.facing = lerpAngle(this.facing, angleToPlayer, Math.min(1, dt * 4.5));
      if (dist > 4.2) {
        const speed = this.phase === 2 ? 5.2 : 3.9;
        this.x += (dx / Math.max(0.001, dist)) * speed * dt;
        this.z += (dz / Math.max(0.001, dist)) * speed * dt;
        const clamped = clampFn(this.x, this.y, this.z);
        this.x = clamped.x;
        this.z = clamped.z;
      }

      // Gently decay posture if player backs off
      this.posture = Math.max(0, this.posture - dt * 5);

      this.idleCooldown -= dt;
      if (this.idleCooldown <= 0) {
        const attack = this.pickNextAttack(dist);
        this.forceAttack(attack, 0);
        this.leapStartX = this.x;
        this.leapStartZ = this.z;
        this.leapTargetX = playerX;
        this.leapTargetZ = playerZ;
        events.push({ type: 'boss_attack', attack });
      }
      return { events, shockwaves, flameWaves };
    }

    const timing = ATTACK_TIMINGS[this.currentAttack];
    const tempo = this.phase === 2 ? 1.15 : 1.0;
    this.attackTime += dt * tempo;

    if (this.currentAttack === 'meteor_leap') {
      const leapProgress = Math.min(1, this.attackTime / timing.windup);
      if (this.attackTime <= timing.windup) {
        this.x = this.leapStartX + (this.leapTargetX - this.leapStartX) * leapProgress;
        this.z = this.leapStartZ + (this.leapTargetZ - this.leapStartZ) * leapProgress;
        this.y = Math.sin(leapProgress * Math.PI) * 6.8;
      } else {
        this.y = 0;
      }
    } else if (this.attackState === 'windup') {
      this.facing = lerpAngle(this.facing, angleToPlayer, Math.min(1, dt * 6));
    }

    if (this.attackTime < timing.windup) {
      this.attackState = 'windup';
    } else if (this.attackTime < timing.activeEnd) {
      this.attackState = 'active';
      if (timing.moveSpeed > 0 && this.currentAttack !== 'meteor_leap') {
        this.x += Math.sin(this.facing) * timing.moveSpeed * dt;
        this.z += Math.cos(this.facing) * timing.moveSpeed * dt;
      }

      if (!this.shockwaveEmitted) {
        if (this.currentAttack === 'verdict_slam') {
          this.shockwaveEmitted = true;
          shockwaves.push({
            id: this.nextProjectileId++,
            x: this.x + Math.sin(this.facing) * 2.1,
            y: this.y,
            z: this.z + Math.cos(this.facing) * 2.1,
            radius: 0.7,
            maxRadius: 18,
            speed: 10.8,
            thickness: 0.95,
            maxClearHeight: 0.9,
            damage: 140,
            color: '#ff4938',
            hitPlayer: false,
          });
        } else if (this.currentAttack === 'meteor_leap') {
          this.shockwaveEmitted = true;
          shockwaves.push(
            {
              id: this.nextProjectileId++,
              x: this.x,
              y: 0,
              z: this.z,
              radius: 0.8,
              maxRadius: 20,
              speed: 11.2,
              thickness: 1.0,
              maxClearHeight: 0.9,
              damage: 155,
              color: '#ff6f28',
              hitPlayer: false,
            },
            {
              id: this.nextProjectileId++,
              x: this.x,
              y: 0,
              z: this.z,
              radius: 0.2,
              maxRadius: 17,
              speed: 7.4,
              thickness: 0.9,
              maxClearHeight: 0.9,
              damage: 125,
              color: '#ff3434',
              hitPlayer: false,
            },
          );
        } else if (this.currentAttack === 'echo_crescent') {
          this.shockwaveEmitted = true;
          for (const spread of [-0.22, 0.22]) {
            const ang = this.facing + spread;
            flameWaves.push({
              id: this.nextProjectileId++,
              x: this.x + Math.sin(ang) * 1.5,
              y: this.y + 1.0,
              z: this.z + Math.cos(ang) * 1.5,
              dirX: Math.sin(ang),
              dirZ: Math.cos(ang),
              speed: 14.5,
              radius: 1.4,
              life: 2.2,
              damage: 125,
              hitPlayer: false,
            });
          }
        }
      }
    } else if (this.attackTime < timing.duration) {
      this.attackState = 'recovery';
    } else {
      this.currentAttack = null;
      this.attackState = 'idle';
      this.idleCooldown = this.phase === 2 ? 0.65 : 1.05;
      this.y = 0;
    }

    const clamped = clampFn(this.x, this.y, this.z);
    this.x = clamped.x;
    this.z = clamped.z;
    return { events, shockwaves, flameWaves };
  }

  private pickNextAttack(dist: number): BossAttackId {
    const seq: BossAttackId[] =
      this.phase === 1
        ? ['sweep_combo', 'verdict_slam', 'charge_lunge', 'censer_whirl']
        : ['sweep_combo', 'meteor_leap', 'echo_crescent', 'charge_lunge', 'censer_whirl', 'verdict_slam'];
    if (dist > 9.5) {
      return this.phase === 2 ? 'meteor_leap' : 'charge_lunge';
    }
    const chosen = seq[this.attackIndex % seq.length];
    this.attackIndex += 1;
    return chosen;
  }

  getSnapshot(): BossSnapshot {
    const timing = this.currentAttack ? ATTACK_TIMINGS[this.currentAttack] : null;
    return {
      x: this.x,
      y: this.y,
      z: this.z,
      facing: this.facing,
      hp: this.hp,
      maxHp: this.maxHp,
      posture: this.posture,
      maxPosture: this.maxPosture,
      phase: this.phase,
      staggered: this.staggered,
      staggerTimer: this.staggerTimer,
      attackState: this.attackState,
      currentAttack: this.currentAttack,
      attackTime: this.attackTime,
      attackDuration: this.attackDuration,
      parryActive: this.parryActive,
      parryProgress: this.parryProgress,
      telegraphRadius: timing ? timing.range : 0,
      telegraphKind: timing ? timing.telegraphKind : 'none',
    };
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + diff * t;
}
