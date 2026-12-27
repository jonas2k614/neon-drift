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

describe('Forest King 4-Path Balance & Game Guide', () => {
  it('keeps all 4 paths within a fair DPS/EHP balance band at 3:00 Boss stage', async () => {
    const { estimateBuildBalance } = await import('../src/games/crab-evo/evolution');
    const paths = ['offense', 'defense', 'agility', 'forest'] as const;
    const results = Object.fromEntries(
      paths.map((p) => {
        const s = createBaseCrabStats();
        // Simulate typical 3:00 build: 3 path cards + 2 combat cards
        applyEvolutionCard(s, `path-${p}`);
        applyEvolutionCard(s, `path-${p}`);
        applyEvolutionCard(s, `path-${p}`);
        applyEvolutionCard(s, 'stat-attack');
        applyEvolutionCard(s, 'stat-attackSpeed');
        return [p, estimateBuildBalance(s)];
      }),
    );

    const dpsValues = paths.map((p) => results[p].dps);
    const maxDps = Math.max(...dpsValues);
    const minDps = Math.min(...dpsValues);

    // No path should be wildly overtuned (> 1.85x another path)
    expect(maxDps / minDps).toBeLessThanOrEqual(1.85);
    // Every path clears the 1350 HP 3:00 Boss in a fair window (10s - 28s)
    for (const p of paths) {
      expect(results[p].dps).toBeGreaterThanOrEqual(55);
      expect(results[p].dps).toBeLessThanOrEqual(185);
    }
    // Defense path must have clearly superior Effective HP
    expect(results.defense.ehp).toBeGreaterThan(results.offense.ehp * 1.45);
  });

  it('renders bilingual Game Guide containing all 6 synergies', async () => {
    const { renderForestKingGuideHtml } = await import('../src/games/crab-evo/guide');
    const zh = renderForestKingGuideHtml('zh-TW');
    const en = renderForestKingGuideHtml('en');
    expect(zh).toContain('重裝甲蟲');
    expect(zh).toContain('幽影蜂群');
    expect(zh).toContain('森海巨顎領主');
    expect(en).toContain('Heavy Beetle');
    expect(en).toContain('Phantom Swarm');
  });
});
