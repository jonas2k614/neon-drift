import type { Obstacle, Pickup, PlayerState } from './types';

export type InteractionResult = 'hit' | 'near-miss' | 'none';

/**
 * Shortest distance from a point (px, py) to an axis-aligned rectangle
 * centered at (rx, ry) with width rw and height rh.
 */
export function pointToRectDistance(
  px: number,
  py: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): number {
  const halfW = rw * 0.5;
  const halfH = rh * 0.5;
  const dx = Math.max(Math.abs(px - rx) - halfW, 0);
  const dy = Math.max(Math.abs(py - ry) - halfH, 0);
  return Math.hypot(dx, dy);
}

/**
 * Shortest distance from a point to a circle's surface (0 if inside).
 */
export function pointToCircleDistance(
  px: number,
  py: number,
  cx: number,
  cy: number,
  radius: number,
): number {
  return Math.max(0, Math.hypot(px - cx, py - cy) - radius);
}

/**
 * Distance from the player center to an obstacle's surface.
 */
export function distanceToObstacle(player: PlayerState, obstacle: Obstacle): number {
  if (obstacle.kind === 'bar' || obstacle.kind === 'sweeper') {
    return pointToRectDistance(
      player.x,
      player.y,
      obstacle.x,
      obstacle.y,
      obstacle.width,
      obstacle.height,
    );
  }
  return pointToCircleDistance(player.x, player.y, obstacle.x, obstacle.y, obstacle.radius);
}

/**
 * Evaluates collision or near-miss between the player and an obstacle.
 */
export function evaluateObstacleInteraction(
  player: PlayerState,
  obstacle: Obstacle,
): InteractionResult {
  if (obstacle.smashed) return 'none';
  const dist = distanceToObstacle(player, obstacle);
  if (dist <= player.radius) {
    return 'hit';
  }
  if (!obstacle.nearMissed && dist <= player.nearMissRadius) {
    return 'near-miss';
  }
  return 'none';
}

/**
 * Checks if player collects a pickup item.
 */
export function checkPickupCollision(player: PlayerState, pickup: Pickup): boolean {
  if (pickup.collected) return false;
  const dist = Math.hypot(player.x - pickup.x, player.y - pickup.y);
  return dist <= player.radius + pickup.radius + 6;
}

/**
 * Calculates bonus score for a near-miss graze based on current combo and fever state.
 */
export function computeNearMissPoints(combo: number, isFever: boolean): number {
  const base = 75;
  const multiplier = Math.min(1 + combo * 0.25, 4);
  const feverBonus = isFever ? 2 : 1;
  return Math.round(base * multiplier * feverBonus);
}

/**
 * Calculates fever gauge gain for a near-miss graze.
 */
export function computeFeverGain(combo: number): number {
  return Math.min(28, 16 + Math.min(combo, 6) * 2);
}
