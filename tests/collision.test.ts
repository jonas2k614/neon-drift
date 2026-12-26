import { describe, expect, it } from 'vitest';
import {
  checkPickupCollision,
  computeFeverGain,
  computeNearMissPoints,
  evaluateObstacleInteraction,
  pointToRectDistance,
} from '../src/game/collision';
import { evaluateSkinUnlocks } from '../src/game/skins';
import type { Obstacle, Pickup, PlayerState, SaveData } from '../src/game/types';

function makePlayer(x = 100, y = 100): PlayerState {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 12,
    nearMissRadius: 42,
    hasShield: false,
    invincibleTimer: 0,
    tilt: 0,
  };
}

function makeBar(x: number, y: number, width = 100, height = 20): Obstacle {
  return {
    id: 1,
    kind: 'bar',
    x,
    y,
    width,
    height,
    radius: 10,
    vx: 0,
    vy: 200,
    angle: 0,
    spin: 0,
    color: '#ff2b6b',
    nearMissed: false,
    smashed: false,
  };
}

describe('collision and scoring math', () => {
  it('computes zero distance when point is inside rectangle', () => {
    expect(pointToRectDistance(100, 100, 100, 100, 80, 20)).toBe(0);
  });

  it('detects direct hit vs near-miss vs safe distance', () => {
    const player = makePlayer(100, 100);
    // Bar top edge at y = 90 -> distance = 10 <= player.radius (12) => hit
    expect(evaluateObstacleInteraction(player, makeBar(100, 118, 100, 20))).toBe('hit');

    // Bar edge at distance 25 (> 12 and <= 42) => near-miss
    const grazeBar = makeBar(100, 135, 100, 20);
    expect(evaluateObstacleInteraction(player, grazeBar)).toBe('near-miss');

    // Once nearMissed is true, should not double-trigger
    grazeBar.nearMissed = true;
    expect(evaluateObstacleInteraction(player, grazeBar)).toBe('none');

    // Far away => none
    expect(evaluateObstacleInteraction(player, makeBar(100, 220, 100, 20))).toBe('none');
  });

  it('ignores smashed obstacles', () => {
    const player = makePlayer(100, 100);
    const smashed = makeBar(100, 100);
    smashed.smashed = true;
    expect(evaluateObstacleInteraction(player, smashed)).toBe('none');
  });

  it('detects pickup collection accurately', () => {
    const player = makePlayer(100, 100);
    const pickup: Pickup = {
      id: 1,
      kind: 'shield',
      x: 120,
      y: 100,
      radius: 15,
      vy: 150,
      pulse: 0,
      collected: false,
    };
    expect(checkPickupCollision(player, pickup)).toBe(true);
    pickup.collected = true;
    expect(checkPickupCollision(player, pickup)).toBe(false);
  });

  it('scales near-miss score with combo and fever multiplier', () => {
    const normal1 = computeNearMissPoints(1, false);
    const normal4 = computeNearMissPoints(4, false);
    const fever4 = computeNearMissPoints(4, true);
    expect(normal4).toBeGreaterThan(normal1);
    expect(fever4).toBe(normal4 * 2);
  });

  it('caps fever gauge gain per near-miss', () => {
    expect(computeFeverGain(1)).toBeGreaterThanOrEqual(16);
    expect(computeFeverGain(50)).toBeLessThanOrEqual(28);
  });
});

describe('skin unlocks', () => {
  it('unlocks skins when thresholds are met without duplicates', () => {
    const save: SaveData = {
      bestScore: 1800,
      bestCombo: 9,
      totalNearMisses: 30,
      totalRuns: 5,
      selectedSkinId: 'cyan-pulse',
      unlockedSkinIds: ['cyan-pulse'],
      settings: {
        controlMode: 'relative',
        muted: false,
        locale: 'zh-TW',
        debugEnabled: false,
      },
    };

    const newly = evaluateSkinUnlocks(save);
    expect(newly).toContain('magenta-flare');
    expect(newly).toContain('solar-gold');
    expect(newly).toContain('emerald-viper');
    expect(newly).not.toContain('prismatic-void');

    // Second evaluation should return empty array
    expect(evaluateSkinUnlocks(save)).toEqual([]);
  });
});
