import { describe, expect, it } from 'vitest';
import { ZoneCollisionWorld } from '../src/engine/physics/ZoneCollisionWorld';
import {
  CombatSimulation,
  createEmptyCombatInput,
} from '../src/game/combat/CombatSimulation';
import { createDefaultSaveState } from '../src/game/storage/saveStore';
import { CATHEDRAL_COURTYARD_ZONE } from '../src/game/world/zones/cathedralCourtyard';
import { OAKHAVEN_VILLAGE_ZONE } from '../src/game/world/zones/oakhavenVillage';

function makeVillageSim(rng = 0.99) {
  const world = new ZoneCollisionWorld(
    OAKHAVEN_VILLAGE_ZONE.surfaces,
    OAKHAVEN_VILLAGE_ZONE.walls,
    OAKHAVEN_VILLAGE_ZONE.arenaRadius,
    OAKHAVEN_VILLAGE_ZONE.wallBoxes,
  );
  return new CombatSimulation(world, OAKHAVEN_VILLAGE_ZONE, createDefaultSaveState(), () => rng);
}

describe('Oakhaven Village zone definition', () => {
  it('is a hub zone connected bidirectionally to Cathedral Courtyard', () => {
    expect(OAKHAVEN_VILLAGE_ZONE.zoneMode).toBe('hub');
    expect(CATHEDRAL_COURTYARD_ZONE.zoneMode).toBe('boss');

    const toCathedral = OAKHAVEN_VILLAGE_ZONE.portals.find(
      (p) => p.targetZoneId === 'cathedral_courtyard',
    );
    const toVillage = CATHEDRAL_COURTYARD_ZONE.portals.find(
      (p) => p.targetZoneId === 'oakhaven_village',
    );
    expect(toCathedral).toBeDefined();
    expect(toVillage).toBeDefined();
    expect(OAKHAVEN_VILLAGE_ZONE.biome.hasRain).toBe(false);
  });

  it('supports multi-level footbridge, forge deck, and north gate terrace', () => {
    const world = new ZoneCollisionWorld(
      OAKHAVEN_VILLAGE_ZONE.surfaces,
      OAKHAVEN_VILLAGE_ZONE.walls,
      OAKHAVEN_VILLAGE_ZONE.arenaRadius,
      OAKHAVEN_VILLAGE_ZONE.wallBoxes,
    );

    // Village square ground
    expect(world.sampleGround(0, 0, 0).y).toBeCloseTo(0, 2);
    // Stream bed under footbridge when standing low
    expect(world.sampleGround(-11, -0.3, 0, 0.25).y).toBeCloseTo(-0.35, 2);
    // Top of raised wooden footbridge
    expect(world.sampleGround(-11, 1.1, 0, 0.65).y).toBeGreaterThan(0.6);
    // North Cathedral Gate terrace
    expect(world.sampleGround(0, 1.4, -22).y).toBeCloseTo(0.8, 2);
  });

  it('pushes entities cleanly outside rectangular cottage wall colliders', () => {
    const world = new ZoneCollisionWorld(
      OAKHAVEN_VILLAGE_ZONE.surfaces,
      OAKHAVEN_VILLAGE_ZONE.walls,
      OAKHAVEN_VILLAGE_ZONE.arenaRadius,
      OAKHAVEN_VILLAGE_ZONE.wallBoxes,
    );
    const house = OAKHAVEN_VILLAGE_ZONE.wallBoxes![0];
    const pushed = world.clampToArena(house.x, 0, house.z, 0.65);
    const outsideX = Math.abs(pushed.x - house.x) >= house.halfW + 0.65 - 0.01;
    const outsideZ = Math.abs(pushed.z - house.z) >= house.halfD + 0.65 - 0.01;
    expect(outsideX || outsideZ).toBe(true);
  });
});

describe('CombatSimulation in hub village mode', () => {
  it('keeps player safe from boss attacks and detects training dummy hits & affinity XP', () => {
    const sim = makeVillageSim();
    expect(sim.getSnapshot().zoneMode).toBe('hub');

    const dummy = OAKHAVEN_VILLAGE_ZONE.interactables!.find((i) => i.kind === 'dummy')!;
    sim.placePlayerAt(dummy.x, 0, dummy.z + 2.2);
    sim.setPlayerFacing(Math.PI);

    let sawHit = false;
    for (let i = 0; i < 20; i++) {
      const ev = sim.step(1 / 60, { ...createEmptyCombatInput(), attackPressed: i === 0 });
      if (ev.some((e) => e.type === 'hit')) sawHit = true;
    }
    expect(sawHit).toBe(true);
    expect(sim.getSnapshot().stats.affinityXpGained.alden).toBeGreaterThan(0);
    expect(sim.getSnapshot().party.alden.hp).toBe(sim.getSnapshot().party.alden.maxHp);
  });

  it('detects nearby interactables and emits portal event when entering Cathedral Gate', () => {
    const sim = makeVillageSim();
    const shrine = OAKHAVEN_VILLAGE_ZONE.interactables!.find((i) => i.kind === 'shrine')!;
    sim.placePlayerAt(shrine.x, 0, shrine.z + 1.5);
    sim.damageKnight('alden', 400);
    sim.step(1 / 60, createEmptyCombatInput());
    expect(sim.getSnapshot().nearbyInteractable?.kind).toBe('shrine');

    const restEvents = sim.interactAtCurrentPoint();
    expect(restEvents.some((e) => e.type === 'heal')).toBe(true);
    expect(sim.getSnapshot().party.alden.hp).toBe(sim.getSnapshot().party.alden.maxHp);

    // Move into north portal (after portal cooldown clears)
    for (let i = 0; i < 100; i++) sim.step(1 / 60, createEmptyCombatInput());
    const portal = OAKHAVEN_VILLAGE_ZONE.portals[0];
    sim.placePlayerAt(portal.position.x, portal.position.y, portal.position.z);
    const portalEvents = sim.step(1 / 60, createEmptyCombatInput());
    expect(portalEvents.some((e) => e.type === 'portal')).toBe(true);
  });
});
