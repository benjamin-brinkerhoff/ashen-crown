import { describe, expect, it, vi } from 'vitest';
import { ZoneCollisionWorld } from '../src/engine/physics/ZoneCollisionWorld';
import { ZoneManager } from '../src/game/world/ZoneManager';
import { CATHEDRAL_COURTYARD_ZONE } from '../src/game/world/zones/cathedralCourtyard';

describe('ZoneCollisionWorld', () => {
  it('samples ground height on floor and raised multi-step altar dais', () => {
    const world = new ZoneCollisionWorld(
      CATHEDRAL_COURTYARD_ZONE.surfaces,
      CATHEDRAL_COURTYARD_ZONE.walls,
      CATHEDRAL_COURTYARD_ZONE.arenaRadius,
    );

    expect(world.sampleGround(0, 0, 0).y).toBeCloseTo(0, 3);
    expect(world.sampleGround(0, 1.5, -13.5).y).toBeCloseTo(1.2, 2);
  });

  it('never snaps player upward onto an overhead bridge or balcony', () => {
    const world = new ZoneCollisionWorld(
      [
        {
          surfaceId: 'floor',
          heightAt: () => 0,
        },
        {
          surfaceId: 'bridge',
          heightAt: (x, z) => (Math.abs(x) <= 4 && Math.abs(z) <= 4 ? 4.0 : null),
        },
      ],
      [],
      30,
    );

    // Standing below the bridge at y=0 -> stays on floor
    expect(world.sampleGround(0, 0, 0, 0.65)).toEqual({ y: 0, surfaceId: 'floor' });
    // Standing slightly above/on the bridge at y=4.1 -> stands on bridge
    expect(world.sampleGround(0, 4.1, 0, 0.65)).toEqual({ y: 4.0, surfaceId: 'bridge' });
    // Falling from above onto the bridge at y=4.05 -> lands on bridge
    expect(world.sampleGround(0, 4.05, 0, 0.65)).toEqual({ y: 4.0, surfaceId: 'bridge' });
  });

  it('clamps entities outside stone pillars and inside arena boundary', () => {
    const world = new ZoneCollisionWorld(
      CATHEDRAL_COURTYARD_ZONE.surfaces,
      CATHEDRAL_COURTYARD_ZONE.walls,
      CATHEDRAL_COURTYARD_ZONE.arenaRadius,
    );

    const pillar = CATHEDRAL_COURTYARD_ZONE.walls[0];
    const pushedOut = world.clampToArena(pillar.x + 0.1, 0, pillar.z, 0.65);
    const distFromPillar = Math.hypot(pushedOut.x - pillar.x, pushedOut.z - pillar.z);
    expect(distFromPillar).toBeGreaterThanOrEqual(pillar.radius + 0.65 - 0.01);

    const edge = world.clampToArena(100, 0, 0, 0.65);
    expect(Math.hypot(edge.x, edge.z)).toBeLessThanOrEqual(
      CATHEDRAL_COURTYARD_ZONE.arenaRadius - 0.65 + 0.01,
    );
  });

  it('detects pillar occlusion on raycastLine', () => {
    const world = new ZoneCollisionWorld([], [{ id: 'p', x: 0, z: 0, radius: 1.2, minY: 0, maxY: 10 }], 25);
    expect(world.raycastLine({ x: -5, y: 1.5, z: 0 }, { x: 5, y: 1.5, z: 0 })).toBe(true);
    expect(world.raycastLine({ x: -5, y: 1.5, z: 4 }, { x: 5, y: 1.5, z: 4 })).toBe(false);
  });
});

describe('ZoneManager', () => {
  it('disposes previous zone before loading next and rejects unknown ids', () => {
    const manager = new ZoneManager();
    const disposeA = vi.fn();
    manager.register({ ...CATHEDRAL_COURTYARD_ZONE, id: 'zone_a', onDispose: disposeA });
    manager.register({ ...CATHEDRAL_COURTYARD_ZONE, id: 'zone_b' });

    manager.load('zone_a');
    expect(manager.getActive()?.id).toBe('zone_a');
    manager.load('zone_b');
    expect(disposeA).toHaveBeenCalledTimes(1);
    expect(manager.getActive()?.id).toBe('zone_b');
    expect(() => manager.load('missing')).toThrow(/missing/);
  });
});
