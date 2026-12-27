import { describe, expect, it } from 'vitest';
import { computeJoystickVector } from '../src/engine';
import {
  applyEvolutionCard,
  computeActiveSynergy,
  computeDeaggroDuration,
  computeEnemyDetectRadius,
  computeMantisMeleeBonus,
  computePermanentAllyCap,
  computeThornsDamage,
  createBaseCrabStats,
  estimateBuildBalance,
  getDominantPath,
  getSecondaryPath,
  hasInsectWings,
  hasSynergy,
  rollEvolutionChoices,
  xpForNextLevel,
} from '../src/games/crab-evo/evolution';
import { renderForestKingGuideHtml } from '../src/games/crab-evo/guide';
import { computeEdgeArrow, generateForestWorld } from '../src/games/crab-evo/world';

describe('VirtualJoystick math', () => {
  it('returns zero inside deadzone and clamps magnitude to 1 outside maxRadius', () => {
    const inside = computeJoystickVector(3, 2, 50, 0.15);
    expect(inside.magnitude).toBe(0);
    const far = computeJoystickVector(120, 0, 50, 0.15);
    expect(far.magnitude).toBeCloseTo(1, 5);
    expect(far.x).toBeCloseTo(1, 5);
  });
});

describe('Forest King: 9 stats, 3-slot draft, Single Active Synergy & Secondary Skills', () => {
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

  it('enforces SINGLE active synergy with first-reached tie-breaking even when all 4 paths >= Lv.2', () => {
    const stats = createBaseCrabStats();
    // Offense reaches Lv.2 first (Primary), Defense reaches Lv.2 second (Secondary)
    applyEvolutionCard(stats, 'path-offense');
    applyEvolutionCard(stats, 'path-offense');
    applyEvolutionCard(stats, 'path-defense');
    applyEvolutionCard(stats, 'path-defense');
    expect(getDominantPath(stats)).toBe('offense');
    expect(getSecondaryPath(stats)).toBe('defense');
    expect(stats.activeSynergy).toBe('heavy-beetle');

    // Raising Agility and Forest to Lv.2 (tied) does NOT steal primary/secondary or add extra synergies
    applyEvolutionCard(stats, 'path-agility');
    applyEvolutionCard(stats, 'path-agility');
    applyEvolutionCard(stats, 'path-forest');
    applyEvolutionCard(stats, 'path-forest');
    expect(getDominantPath(stats)).toBe('offense');
    expect(getSecondaryPath(stats)).toBe('defense');
    expect(stats.activeSynergy).toBe('heavy-beetle');
    expect(hasSynergy(stats, 'heavy-beetle')).toBe(true);
    expect(hasSynergy(stats, 'phantom-swarm')).toBe(false);
    // Forest is neither primary nor secondary -> 0 permanent allies
    expect(computePermanentAllyCap(stats)).toBe(0);

    // Strictly overtaking with Agility Lv.3 promotes Agility -> Primary, Offense -> Secondary => Mantis Raid!
    applyEvolutionCard(stats, 'path-agility');
    expect(getDominantPath(stats)).toBe('agility');
    expect(getSecondaryPath(stats)).toBe('offense');
    expect(stats.activeSynergy).toBe('mantis-raid');
    expect(hasSynergy(stats, 'mantis-raid')).toBe(true);
    expect(hasSynergy(stats, 'heavy-beetle')).toBe(false);
    expect(computeMantisMeleeBonus(stats)).toBeGreaterThan(1);
    expect(hasInsectWings(stats)).toBe(true);
  });

  it('scales Forest permanent ally cap by Primary (2..5) vs Secondary (1..2)', () => {
    const s = createBaseCrabStats();
    applyEvolutionCard(s, 'path-offense');
    applyEvolutionCard(s, 'path-offense');
    applyEvolutionCard(s, 'path-forest');
    expect(getSecondaryPath(s)).toBe('forest');
    expect(computePermanentAllyCap(s)).toBe(1);
    applyEvolutionCard(s, 'path-forest');
    expect(computePermanentAllyCap(s)).toBe(2);
    expect(computeActiveSynergy('offense', 'forest', s.pathLevels)).toBe('ambush-jaws');
  });

  it('keeps all 4 paths within a fair DPS/EHP balance band at 3:00 Boss stage', () => {
    const paths = ['offense', 'defense', 'agility', 'forest'] as const;
    const results = Object.fromEntries(
      paths.map((p) => {
        const s = createBaseCrabStats();
        applyEvolutionCard(s, `path-${p}`);
        applyEvolutionCard(s, `path-${p}`);
        applyEvolutionCard(s, `path-${p}`);
        applyEvolutionCard(s, 'stat-attack');
        applyEvolutionCard(s, 'stat-attackSpeed');
        return [p, estimateBuildBalance(s)];
      }),
    );

    const dpsValues = paths.map((p) => results[p].dps);
    expect(Math.max(...dpsValues) / Math.min(...dpsValues)).toBeLessThanOrEqual(1.85);
    for (const p of paths) {
      expect(results[p].dps).toBeGreaterThanOrEqual(55);
      expect(results[p].dps).toBeLessThanOrEqual(185);
    }
    expect(results.defense.ehp).toBeGreaterThan(results.offense.ehp * 1.45);
    expect(computeThornsDamage(20, createBaseCrabStats(), true)).toBeGreaterThan(0);
    expect(xpForNextLevel(6)).toBeGreaterThan(xpForNextLevel(1));
  });
});

describe('Forest King World & Bilingual Game Guide', () => {
  it('generates forest landmarks and clamps off-screen owl arrow', () => {
    const world = generateForestWorld();
    expect(world.bushes.length).toBeGreaterThan(10);
    expect(world.greatTrees.length).toBeGreaterThan(5);
    expect(world.fruits.length).toBeGreaterThan(5);

    expect(computeEdgeArrow(20, 20, 0, 0, 400, 800, 1).visible).toBe(false);
    const offScreen = computeEdgeArrow(900, 0, 0, 0, 400, 800, 0.75, 34);
    expect(offScreen.visible).toBe(true);
    expect(offScreen.screenX).toBeCloseTo(400 - 34, 1);
  });

  it('renders bilingual Game Guide documenting single synergy & all 4 secondary skills', () => {
    const zh = renderForestKingGuideHtml('zh-TW');
    const en = renderForestKingGuideHtml('en');
    expect(zh).toContain('裂甲追擊');
    expect(zh).toContain('自動護甲');
    expect(zh).toContain('滑步毒針');
    expect(zh).toContain('森靈庇護');
    expect(en).toContain('Rending Cleave');
    expect(en).toContain('Shell Barrier');
    expect(en).toContain('Skitter Spines');
    expect(en).toContain('Forest Wisp');
  });
});
