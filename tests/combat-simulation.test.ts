import { describe, expect, it } from 'vitest';
import {
  CombatSimulation,
  createEmptyCombatInput,
} from '../src/game/combat/CombatSimulation';
import { createDefaultSaveState } from '../src/game/storage/saveStore';
import { ZoneCollisionWorld } from '../src/engine/physics/ZoneCollisionWorld';
import { CATHEDRAL_COURTYARD_ZONE } from '../src/game/world/zones/cathedralCourtyard';

function makeSim(rngValue = 0.99) {
  const world = new ZoneCollisionWorld(
    CATHEDRAL_COURTYARD_ZONE.surfaces,
    CATHEDRAL_COURTYARD_ZONE.walls,
    CATHEDRAL_COURTYARD_ZONE.arenaRadius,
  );
  const save = createDefaultSaveState();
  return new CombatSimulation(world, CATHEDRAL_COURTYARD_ZONE, save, () => rngValue);
}

describe('CombatSimulation core mechanics', () => {
  it('advances 4-hit combo cleanly with input buffering and allows dodge cancel', () => {
    const sim = makeSim();
    sim.positionPlayerNearBoss(2.4);

    // Step 1
    let events = sim.step(1 / 60, { ...createEmptyCombatInput(), attackPressed: true });
    expect(sim.getSnapshot().player.action).toBe('attack');
    expect(sim.getSnapshot().player.comboStep).toBe(1);

    // Buffer attack slightly before cancel window closes (account for active hitstop)
    for (let i = 0; i < 16; i++) {
      events = sim.step(1 / 60, { ...createEmptyCombatInput(), attackPressed: i === 11 });
      void events;
    }
    for (let i = 0; i < 20; i++) {
      sim.step(1 / 60, createEmptyCombatInput());
    }
    expect(sim.getSnapshot().player.comboStep).toBe(2);

    // Dodge cancels attack recovery immediately
    sim.step(1 / 60, { ...createEmptyCombatInput(), dodgePressed: true });
    expect(sim.getSnapshot().player.action).toBe('dodge');
  });

  it('always triggers parry during golden parry window even at 0 affinity (never glances)', () => {
    const sim = makeSim(0.01); // RNG would force a glance on a normal hit!
    sim.setKnightAffinityLevel('alden', 'sword', 0);
    sim.positionPlayerNearBoss(2.6);
    sim.forceBossParryWindow();

    let sawParry = false;
    let sawGlance = false;
    for (let i = 0; i < 20; i++) {
      const events = sim.step(1 / 60, {
        ...createEmptyCombatInput(),
        attackPressed: i === 0,
      });
      if (events.some((e) => e.type === 'parry')) sawParry = true;
      if (events.some((e) => e.type === 'glance')) sawGlance = true;
    }

    expect(sawParry).toBe(true);
    expect(sawGlance).toBe(false);
    // Chalice of Saint Aurelia heals 10% max HP on parry
    expect(sim.getSnapshot().boss.posture).toBeGreaterThan(0);
    expect(sim.getSnapshot().stats.parries).toBe(1);
  });

  it('triggers glance misses on low-affinity non-parry hits and never at 80+ affinity', () => {
    const lowSim = makeSim(0.05);
    lowSim.setKnightAffinityLevel('alden', 'sword', 10);
    lowSim.positionPlayerNearBoss(2.4);
    let sawGlance = false;
    for (let i = 0; i < 24; i++) {
      const events = lowSim.step(1 / 60, {
        ...createEmptyCombatInput(),
        attackPressed: i === 0,
      });
      if (events.some((e) => e.type === 'glance')) sawGlance = true;
    }
    expect(sawGlance).toBe(true);

    const masterSim = makeSim(0.0);
    masterSim.setKnightAffinityLevel('alden', 'sword', 85);
    masterSim.positionPlayerNearBoss(2.4);
    let masterGlance = false;
    let masterHit = false;
    for (let i = 0; i < 24; i++) {
      const events = masterSim.step(1 / 60, {
        ...createEmptyCombatInput(),
        attackPressed: i === 0,
      });
      if (events.some((e) => e.type === 'glance')) masterGlance = true;
      if (events.some((e) => e.type === 'hit')) masterHit = true;
    }
    expect(masterGlance).toBe(false);
    expect(masterHit).toBe(true);
  });

  it('triggers perfect dodge slow-mo and Chalice heal during boss active hitbox', () => {
    const sim = makeSim();
    sim.damageKnight('alden', 300);
    const hpBefore = sim.getSnapshot().party.alden.hp;
    sim.positionPlayerNearBoss(2.5);
    sim.forceBossActiveStrike();

    const events = sim.step(1 / 60, {
      ...createEmptyCombatInput(),
      dodgePressed: true,
    });
    expect(events.some((e) => e.type === 'perfect_dodge')).toBe(true);
    expect(sim.getSnapshot().worldTimeScale).toBeCloseTo(0.22, 2);
    expect(sim.getSnapshot().party.alden.hp).toBeCloseTo(hpBefore + 1100 * 0.05, 0);
  });

  it('lets player jump over low shockwave rings and perform plunge slams', () => {
    const sim = makeSim();
    sim.spawnShockwaveForTest({ radius: 0.4, maxClearHeight: 0.9, speed: 10, damage: 150 });

    // Grounded player takes damage when ring passes player (at z=9.5, boss at z=-4.8 -> place player close)
    sim.positionPlayerNearBoss(2.0);
    const hpBeforeGround = sim.getSnapshot().party.alden.hp;
    for (let i = 0; i < 30; i++) {
      sim.step(1 / 60, createEmptyCombatInput());
    }
    expect(sim.getSnapshot().party.alden.hp).toBeLessThan(hpBeforeGround);

    // Jumping player clears shockwave safely
    const airSim = makeSim();
    airSim.positionPlayerNearBoss(2.2);
    airSim.spawnShockwaveForTest({ radius: 0.4, maxClearHeight: 0.9, speed: 9, damage: 150 });
    const hpBeforeJump = airSim.getSnapshot().party.alden.hp;
    let sawPlunge = false;
    for (let i = 0; i < 35; i++) {
      const events = airSim.step(1 / 60, {
        ...createEmptyCombatInput(),
        jumpPressed: i === 0,
        heavyPressed: i === 18,
      });
      if (events.some((e) => e.type === 'plunge_impact')) sawPlunge = true;
    }
    expect(airSim.getSnapshot().party.alden.hp).toBe(hpBeforeJump);
    expect(sawPlunge).toBe(true);
  });

  it('auto-swaps on active knight KO mid-air and defeats only when both fall', () => {
    const sim = makeSim();
    sim.step(1 / 60, { ...createEmptyCombatInput(), jumpPressed: true });
    expect(sim.getSnapshot().player.y).toBeGreaterThan(0);

    const koEvents = sim.applyDamageToActiveKnight(5000);
    expect(koEvents.some((e) => e.type === 'player_ko')).toBe(true);
    expect(koEvents.some((e) => e.type === 'defeat')).toBe(false);
    expect(sim.getSnapshot().activeKnightId).toBe('isolde');
    expect(sim.getSnapshot().party.alden.ko).toBe(true);
    expect(sim.getSnapshot().player.vy).toBe(0);

    const defeatEvents = sim.applyDamageToActiveKnight(5000);
    expect(defeatEvents.some((e) => e.type === 'defeat')).toBe(true);
    expect(sim.getSnapshot().outcome).toBe('defeat');
  });

  it('supports Crimson Vial healing, Vespera Censer bonus, and Sunbound Signet off-field regen', () => {
    const sim = makeSim();
    sim.setArtifact('vespera_censer');
    sim.resetDuel();
    expect(sim.getSnapshot().vialsRemaining).toBe(4);
    sim.damageKnight('alden', 700);
    const hpBefore = sim.getSnapshot().party.alden.hp;
    let sawHeal = false;
    for (let i = 0; i < 12; i++) {
      const healEvents = sim.step(1 / 60, { ...createEmptyCombatInput(), healPressed: i === 0 });
      if (healEvents.some((e) => e.type === 'heal')) sawHeal = true;
    }
    expect(sawHeal).toBe(true);
    expect(sim.getSnapshot().vialsRemaining).toBe(3);
    expect(sim.getSnapshot().party.alden.hp).toBeCloseTo(hpBefore + 1100 * 0.45 * 1.25, 0);

    // Sunbound Signet off-field regen
    sim.setArtifact('sunbound_signet');
    sim.damageKnight('isolde', 400);
    const isoBefore = sim.getSnapshot().party.isolde.hp;
    for (let i = 0; i < 60; i++) {
      sim.step(1 / 60, createEmptyCombatInput());
    }
    expect(sim.getSnapshot().party.isolde.hp).toBeCloseTo(isoBefore + 980 * 0.03, 0);
  });

  it('emits victory exactly once when boss falls', () => {
    const sim = makeSim();
    sim.positionPlayerNearBoss(2.2);
    sim.forceBossHp(50);
    let victoryCount = 0;
    for (let cycle = 0; cycle < 180; cycle++) {
      const events = sim.step(1 / 60, {
        ...createEmptyCombatInput(),
        attackPressed: cycle % 18 === 0,
      });
      victoryCount += events.filter((e) => e.type === 'victory').length;
      if (sim.getSnapshot().outcome === 'victory') break;
    }
    expect(sim.getSnapshot().outcome).toBe('victory');
    expect(victoryCount).toBe(1);
  });

  it('does not refill Crimson Vials when swapping artifacts mid-duel', () => {
    const sim = makeSim();
    sim.damageKnight('alden', 700);
    for (let i = 0; i < 12; i++) {
      sim.step(1 / 60, { ...createEmptyCombatInput(), healPressed: i === 0 });
    }
    expect(sim.getSnapshot().vialsRemaining).toBe(2);
    sim.setArtifact('vespera_censer');
    expect(sim.getSnapshot().vialsRemaining).toBe(2);
    sim.setArtifact('chalice_aurelia');
    expect(sim.getSnapshot().vialsRemaining).toBe(2);
  });

  it('checks shockwave clearance relative to ring.y on elevated altar dais', () => {
    const sim = makeSim();
    sim.positionPlayerNearBoss(1.8);
    // Elevated shockwave at y = 1.2 (dais height) with player standing grounded on dais at y = 1.2
    sim.spawnShockwaveForTest({
      radius: 0.5,
      y: 1.2,
      maxClearHeight: 0.9,
      speed: 10,
      damage: 150,
    });
    sim.placePlayerAt(0, 1.2, -3.0);
    const hpBefore = sim.getSnapshot().party.alden.hp;
    for (let i = 0; i < 20; i++) {
      sim.step(1 / 60, createEmptyCombatInput());
    }
    expect(sim.getSnapshot().party.alden.hp).toBeLessThan(hpBefore);
  });

  it('limits mid-air light attack to once per jump before landing', () => {
    const sim = makeSim();
    sim.step(1 / 60, { ...createEmptyCombatInput(), jumpPressed: true });
    let airAttacks = 0;
    for (let i = 0; i < 36; i++) {
      sim.step(1 / 60, { ...createEmptyCombatInput(), attackPressed: i === 4 || i === 24 });
      if (i === 5 || i === 25) {
        if (sim.getSnapshot().player.action === 'air_attack' && sim.getSnapshot().player.actionTime < 0.05) {
          airAttacks += 1;
        }
      }
    }
    expect(airAttacks).toBe(1);
  });

  it('respects weapon arcRadians so attacks facing away from the boss miss', () => {
    const sim = makeSim();
    sim.positionPlayerNearBoss(2.2);
    sim.setPlayerFacing(0); // Facing away from boss (boss is at -Z)
    let hitCount = 0;
    for (let i = 0; i < 20; i++) {
      const events = sim.step(1 / 60, { ...createEmptyCombatInput(), attackPressed: i === 0 });
      hitCount += events.filter((e) => e.type === 'hit').length;
    }
    expect(hitCount).toBe(0);
  });
});

