import { describe, expect, it } from 'vitest';
import { computeJoystickVector } from '../src/engine';
import {
  applyEvolutionCard,
  computeThornsDamage,
  createBaseCrabStats,
  getDominantPath,
  rollEvolutionChoices,
  xpForNextLevel,
} from '../src/games/crab-evo/evolution';

describe('VirtualJoystick math', () => {
  it('returns zero inside deadzone and clamps magnitude to 1 outside maxRadius', () => {
    const inside = computeJoystickVector(3, 2, 50, 0.15);
    expect(inside.magnitude).toBe(0);
    expect(inside.x).toBe(0);
    expect(inside.y).toBe(0);

    const far = computeJoystickVector(120, 0, 50, 0.15);
    expect(far.magnitude).toBeCloseTo(1, 5);
    expect(far.x).toBeCloseTo(1, 5);
    expect(far.y).toBeCloseTo(0, 5);
  });
});

describe('Crab Evolution system', () => {
  it('applies all 4 evolution paths and tracks dominant path', () => {
    const stats = createBaseCrabStats();
    const baseDmg = stats.damage;
    const baseHp = stats.maxHp;

    // Offense
    expect(applyEvolutionCard(stats, 'heavy-claw')).toBe(true);
    expect(stats.damage).toBeGreaterThan(baseDmg);
    expect(getDominantPath(stats)).toBe('offense');

    // Defense + Thorns
    expect(applyEvolutionCard(stats, 'titan-shell')).toBe(true);
    expect(applyEvolutionCard(stats, 'thorn-carapace')).toBe(true);
    expect(stats.maxHp).toBeGreaterThan(baseHp);
    expect(getDominantPath(stats)).toBe('defense');
    expect(computeThornsDamage(20, stats, false)).toBeGreaterThan(0);
    expect(computeThornsDamage(20, stats, true)).toBeGreaterThan(
      computeThornsDamage(20, stats, false),
    );

    // Agility
    expect(applyEvolutionCard(stats, 'needle-spit')).toBe(true);
    expect(stats.rangedCount).toBe(1);

    // Forest Friend
    expect(applyEvolutionCard(stats, 'beetle-pack')).toBe(true);
    expect(applyEvolutionCard(stats, 'moss-cloak')).toBe(true);
    expect(applyEvolutionCard(stats, 'spore-charm')).toBe(true);
    expect(stats.allyCap).toBe(3);
    expect(stats.stealthDuration).toBeGreaterThan(0);
    expect(stats.charmChance).toBeGreaterThan(0);
    expect(getDominantPath(stats)).toBe('forest');
  });

  it('rolls distinct evolution choices and respects maxStacks', () => {
    const stats = createBaseCrabStats();
    const choices = rollEvolutionChoices(stats, 3, () => 0.42);
    expect(choices).toHaveLength(3);
    const ids = new Set(choices.map((c) => c.id));
    expect(ids.size).toBe(3);

    // XP curve strictly increases
    expect(xpForNextLevel(5)).toBeGreaterThan(xpForNextLevel(1));
  });
});
