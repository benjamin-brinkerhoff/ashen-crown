import { describe, expect, it } from 'vitest';
import { VaelorController } from '../src/game/enemies/VaelorController';

describe('VaelorController boss AI', () => {
  it('transitions to Phase 2 below 55% HP and emits phase2 event', () => {
    const boss = new VaelorController(0, -4.8);
    expect(boss.phase).toBe(1);
    const events = boss.takeDamage(boss.maxHp * 0.5, 40);
    expect(events.some((e) => e.type === 'phase2')).toBe(true);
    expect(boss.phase).toBe(2);
  });

  it('enters 4.5s stagger state when posture breaks and takes 1.5x damage', () => {
    const boss = new VaelorController(0, -4.8);
    const breakEvents = boss.takeDamage(100, boss.maxPosture);
    expect(breakEvents.some((e) => e.type === 'stagger')).toBe(true);
    expect(boss.staggered).toBe(true);
    expect(boss.staggerTimer).toBeCloseTo(4.5, 1);
    expect(boss.damageTakenMultiplier).toBeCloseTo(1.5, 2);
  });

  it('interrupts active attack when parried and applies bonus posture damage', () => {
    const boss = new VaelorController(0, -4.8);
    boss.forceAttack('sweep_combo', 0.45);
    boss.update(0.1, 0, 0, (x, _y, z) => ({ x, z }));
    const postureBefore = boss.posture;
    boss.applyParry(85);
    expect(boss.posture).toBeGreaterThan(postureBefore);
    expect(boss.attackState).toBe('idle');
  });
});
