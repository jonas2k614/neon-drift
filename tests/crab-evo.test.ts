import { describe, expect, it } from 'vitest';
import { computeJoystickVector } from '../src/engine';
import {
  applyEvolutionCard,
  computeDeaggroDuration,
  computeEnemyDetectRadius,
  computeMantisMeleeBonus,
  computeThornsDamage,
  computeUnlockedSynergies,
  createBaseCrabStats,
  getDominantPath,
  hasInsectWings,
  rollEvolutionChoices,
  xpForNextLevel,
} from '../src/games/crab-evo/evolution';

describe('VirtualJoystick math', () => {
  it('returns zero inside deadzone and clamps magnitude to 1 outside maxRadius', () => {
    const inside = computeJoystickVector(3, 2, 50, 0.15);
    expect(inside.magnitude).toBe(0);
    const far = computeJoystickVector(120, 0, 50, 0.15);
    expect(far.magnitude).toBeCloseTo(1, 5);
    expect(far.x).toBeCloseTo(1, 5);
  });
});

describe('Forest King Phase 1: 9 stats, 3-slot draft, 6 synergies', () => {
  it('converges stealth into detection radius and de-aggro duration', () => {
    expect(computeEnemyDetectRadius(80)).toBeLessThan(computeEnemyDetectRadius(10));
    expect(computeDeaggroDuration(80)).toBeGreaterThan(computeDeaggroDuration(10));
  });

  it('guarantees structured 3-slot draft (path / combat / eco)', () => {
    const stats = createBaseCrabStats();
    const choices = rollEvolutionChoices(stats, () => 0.35);
    expect(choices).toHaveLength(3);
    expect(choices[0].slot).toBe('path');
    expect(choices[1].slot).toBe('combat');
    expect(choices[2].slot).toBe('eco');
  });

  it('unlocks all 6 dual-path synergies when both paths reach Lv.2', () => {
    const allLv2 = computeUnlockedSynergies({
      offense: 2,
      defense: 2,
      agility: 2,
      forest: 2,
    });
    expect(allLv2).toHaveLength(6);
    expect(allLv2).toContain('heavy-beetle');
    expect(allLv2).toContain('mantis-raid');
    expect(allLv2).toContain('ambush-jaws');
    expect(allLv2).toContain('venom-storm');
    expect(allLv2).toContain('thorn-symbiosis');
    expect(allLv2).toContain('phantom-swarm');
  });

  it('unlocks wings at agility Lv.2 or forest Lv.2 and scales combat stats', () => {
    const stats = createBaseCrabStats();
    expect(hasInsectWings(stats)).toBe(false);
    applyEvolutionCard(stats, 'path-offense');
    applyEvolutionCard(stats, 'path-offense');
    applyEvolutionCard(stats, 'path-agility');
    applyEvolutionCard(stats, 'path-agility');
    expect(hasInsectWings(stats)).toBe(true);
    expect(stats.unlockedSynergies).toContain('mantis-raid');
    expect(getDominantPath(stats)).toBe('offense');
    expect(computeMantisMeleeBonus(stats)).toBeGreaterThan(1);
    expect(computeThornsDamage(20, stats, true)).toBeGreaterThan(0);
    expect(xpForNextLevel(6)).toBeGreaterThan(xpForNextLevel(1));
  });
});

describe('Forest King Phase 2: World landmarks & Owl edge arrow', () => {
  it('generates bushes, great trees, and fruit trees and clamps off-screen arrow', async () => {
    const { generateForestWorld, computeEdgeArrow } = await import('../src/games/crab-evo/world');
    const world = generateForestWorld();
    expect(world.bushes.length).toBeGreaterThan(10);
    expect(world.greatTrees.length).toBeGreaterThan(5);
    expect(world.fruits.length).toBeGreaterThan(5);

    const onScreen = computeEdgeArrow(20, 20, 0, 0, 400, 800, 1);
    expect(onScreen.visible).toBe(false);

    const offScreen = computeEdgeArrow(900, 0, 0, 0, 400, 800, 0.75, 34);
    expect(offScreen.visible).toBe(true);
    expect(offScreen.screenX).toBeCloseTo(400 - 34, 1);
  });
});
